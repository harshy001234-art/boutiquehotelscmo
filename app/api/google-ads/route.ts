import { NextRequest, NextResponse } from "next/server";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { pubDb } from "@/lib/sqlDb";
import { getOwn } from "@/lib/staysServer";
import { studioEventFeed } from "@/lib/eventsServer";
import { operations, validPlan, type AdsAccount, type SearchPlan } from "@/lib/searchCampaign";

export const runtime = "nodejs";
const client = process.env.GOOGLE_ADS_CLIENT_ID;
const secret = process.env.GOOGLE_ADS_CLIENT_SECRET;
const origin = (process.env.NEXT_PUBLIC_SITE_URL || "https://boutiquehotelscmo.com").replace(/\/$/,"");
const callback = origin + "/api/google-ads";
const scope = "https://www.googleapis.com/auth/adwords";
const cookie = "__Host-hotel-ads";
const configured = !!(client && secret && origin.startsWith("https://"));
const hash = (value:string) => createHash("sha256").update(value).digest("hex");
const key = () => Buffer.from(hash("ads-session:"+secret),"hex");
type Session = { uid:string; expires:number; state?:string; token?:string; approval?:string };
function save(res:NextResponse, session:Session) {
  const iv = randomBytes(12);
  const aes = createCipheriv("aes-256-gcm",key(),iv);
  const data = Buffer.concat([iv,aes.update(JSON.stringify(session)),aes.final(),aes.getAuthTag()]);
  res.cookies.set(cookie,data.toString("base64url"),{ httpOnly:true, secure:true, sameSite:"lax", path:"/", expires:new Date(session.expires) });
  return res;
}
function read(req:NextRequest) {
  try {
    const data = Buffer.from(req.cookies.get(cookie)?.value || "","base64url");
    const aes = createDecipheriv("aes-256-gcm",key(),data.subarray(0,12));
    aes.setAuthTag(data.subarray(-16));
    const s:Session = JSON.parse(Buffer.concat([aes.update(data.subarray(12,-16)),aes.final()]).toString());
    if (s.expires > Date.now()) return s;
  } catch { /* expired or unavailable */ }
}
const json = (data:object,status=200) => NextResponse.json(data,{ status, headers:{"Cache-Control":"no-store"} });
const fail = (error:string) => json({error},400);
export async function GET(req:NextRequest) {
  const back = (result:string) => NextResponse.redirect(origin+"/events?ads="+result,{headers:{"Referrer-Policy":"no-referrer","Cache-Control":"no-store"}});
  const s = read(req);
  const code = req.nextUrl.searchParams.get("code");
  if (!configured || !code || !s?.state || s.state !== req.nextUrl.searchParams.get("state")) return back("failed");
  try {
    const r = await fetch("https://oauth2.googleapis.com/token",{ method:"POST", signal:AbortSignal.timeout(15000),
      body:new URLSearchParams({code,client_id:client!,client_secret:secret!,redirect_uri:callback,grant_type:"authorization_code"}) });
    const token = await r.json();
    if (r.ok && token.access_token && token.scope?.split(" ").includes(scope))
      return save(back("connected"),{uid:s.uid,token:token.access_token,expires:Date.now()+Math.min(3500,token.expires_in)*1000});
  } catch { /* show reconnect */ }
  return back("failed");
}

class AdsError extends Error {}
async function google(token:string,path:string,body?:object) {
  const r = await fetch("https://googleads.googleapis.com/v24/customers"+path,{
    method:body?"POST":"GET", cache:"no-store", signal:AbortSignal.timeout(25000),
    headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
    body:body?JSON.stringify(body):undefined,
  });
  const data = await r.json();
  if (!r.ok) {
    if (r.status >= 500) throw new Error();
    const issue = data.error?.details?.find((d:{errors?:unknown})=>d.errors)?.errors?.[0];
    throw new AdsError(r.status===401 ? "Reconnect Google Ads to continue." :
      issue?.message || "Check your Google Ads permissions, billing and account settings.");
  }
  return data;
}

async function customer(token:string,id:string):Promise<AdsAccount> {
  const data = await google(token,"/"+id+"/googleAds:search",{query:
    "SELECT customer.id, customer.descriptive_name, customer.currency_code, customer.time_zone, customer.manager, customer.status, customer.test_account FROM customer LIMIT 1"});
  const c = data.results?.[0]?.customer;
  if (!c || c.manager || c.status!=="ENABLED" || c.testAccount) throw new AdsError("Choose an active, non-manager Google Ads account.");
  return c;
}

export async function POST(req:NextRequest) {
  try {
    const b = await req.json();
    const auth = adminAuth();
    const user = await auth?.verifyIdToken(b.idToken || "").catch(()=>null);
    if (!user?.email_verified) return json({error:"Sign in with a verified email."},401);
    const uid = user.uid;
    if (!configured || req.headers.get("origin")!==origin) return json({configured:false});
    const s = read(req);
    if (b.action==="connect") {
      const state = randomBytes(32).toString("hex");
      const url = "https://accounts.google.com/o/oauth2/v2/auth?"+new URLSearchParams({
        client_id:client!,response_type:"code",redirect_uri:callback,scope,state,prompt:"select_account",access_type:"online",
      });
      return save(json({url}),{uid,state,expires:Date.now()+600000});
    }
    if (!s?.token || s.uid!==uid) return b.action==="status" ? json({configured:true}) : fail("Reconnect Google Ads.");
    if (b.action==="disconnect") return save(json({configured:true}),{uid,expires:1});
    const token = s.token;
    const ids:string[] = (await google(token,":listAccessibleCustomers")).resourceNames?.map((n:string)=>n.split("/")[1]) || [];
    if (b.action==="status") {
      const results = await Promise.allSettled(ids.slice(0,30).map(id=>customer(token,id)));
      return json({configured:true,accounts:results.flatMap(r=>r.status==="fulfilled"?[r.value]:[])});
    }
    const p:SearchPlan = b.plan;
    if (!["validate","launch"].includes(b.action) || !ids.includes(p?.account)) return fail("Select a connected account.");
    const account = await customer(token,p.account);
    if (!validPlan(p,account)) return fail("Check your budget, currency, keywords and dates in the account time zone.");
    const {listing} = await getOwn(uid);
    if (!listing.published || !listing.slug || listing.slug!==p.hotel) return fail("Publish your hotel page first.");
    const db = adminDb()!;
    const stats = await (await pubDb())?.collection("hotels").doc(uid).collection("stats").doc("demand").get();
    const feed = await studioEventFeed(listing,stats?.data()?.setupEvents);
    if (!feed.events.some(e=>e.slug===p.event && e.date===p.date)) return fail("This event is no longer available. Refresh the calendar.");
    const id = hash(JSON.stringify([uid,p.hotel,p.event,p.date,p.account]));
    const fingerprint = hash(JSON.stringify(p));
    const ref = db.collection("searchAdLaunches").doc(id);
    const name = "Hotel stays · "+p.hotel.slice(0,45)+" · "+p.date+" · "+id.slice(0,12);
    const mutate = (validateOnly:boolean) => google(token,"/"+p.account+"/googleAds:mutate",{
      mutateOperations:operations(p,name),partialFailure:false,validateOnly,
    });
    if (b.action==="validate") {
      if ((await ref.get()).exists) return fail("A launch is already recorded for this event. Check Google Ads for "+name);
      await mutate(true);
      return save(json({validated:true}),{...s,approval:fingerprint});
    }
    if (b.approved!==true || s.approval!==fingerprint) return fail("Review the latest budget and validate the campaign again.");
    const reserved = await db.runTransaction(async tx=>{
      if ((await tx.get(ref)).exists) return false;
      tx.set(ref,{uid,name,account:p.account,event:p.event,fingerprint,createdAt:Date.now(),status:"pending"});
      return true;
    });
    if (!reserved) return fail("Check Google Ads for "+name+" before trying again.");
    try {
      const result = await mutate(false);
      const resource = result.mutateOperationResponses?.find((r:{campaignResult?:unknown})=>r.campaignResult)?.campaignResult?.resourceName;
      if (!resource) throw new Error();
      await ref.set({resource,status:"created"},{merge:true});
      return save(json({campaign:name}),{uid,token,expires:s.expires});
    } catch (e) {
      if (e instanceof AdsError) { await ref.delete(); throw e; }
      return fail("Launch status unknown. Check Google Ads for "+name+". Duplicate launches are blocked.");
    }
  } catch (e) {
    return fail(e instanceof AdsError ? e.message : "Couldn’t confirm the request. Check Google Ads before retrying.");
  }
}
