import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { parse } from "node-html-parser";
import { adminAuth } from "@/lib/firebaseAdmin";
import { pubDb } from "@/lib/sqlDb";
import { getOwn } from "@/lib/staysServer";
import { studioEventFeed } from "@/lib/eventsServer";
import { safeFetch } from "@/lib/autoPage";
import { sendFromHotel } from "@/lib/inbox/server";
import { stages, type Pitch } from "@/lib/partnerships";

export const runtime = "nodejs";
const json = (value:object,status=200) => NextResponse.json(value,{status,headers:{"Cache-Control":"no-store"}});
const fail = (error:string,status=400) => json({error},status);
const address = /^[a-z0-9_+.%'-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const digest = (arr:string[])=>createHash("sha256").update(JSON.stringify(arr)).digest("hex").slice(0,32);

// Only inspect organizer metadata on the event provider's own listing.
async function contact(url?:string) {
  if (!url || !/^https:\/\/(www\.)?(ticketmaster\.(com|ca|co\.uk|com\.au)|seatgeek\.com|espn\.com)\//i.test(url)) return {};
  try {
    const page = await safeFetch(url,4500,1500000);
    if (new URL(page.url).hostname !== new URL(url).hostname) return {};
    const root = parse(page.buf.toString("utf8"));
    for (const script of root.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const doc = JSON.parse(script.text);
        for (const item of [doc["@graph"] || doc].flat()) {
          if (!/Event$/i.test(String(item?.["@type"]))) continue;
          for (const org of [item.organizer].flat()) {
            if (!org || typeof org.name !== "string" || org["@type"] === "Person") continue;
            const email = String(org.email || org.contactPoint?.email || "").replace(/^mailto:/i,"");
            return {organizer:org.name.slice(0,120),email:address.test(email)?email:""};
          }
        }
      } catch { /* non-event markup */ }
    }
  } catch { /* Keep the manual contact option available. */ }
  return {};
}

export async function POST(req:Request) {
  try {
    const b = await req.json();
    const auth = adminAuth();
    const user = await auth?.verifyIdToken(b.idToken || "").catch(()=>null);
    if (!user?.email_verified) return fail("Sign in with a verified email.",401);
    const db = await pubDb();
    if (!db) return fail("Partnerships are unavailable right now.",503);
    const uid = user.uid;
    const account = db.collection("hotels").doc(uid);
    const drafts = account.collection("partnerships");
    const [{listing},stats] = await Promise.all([getOwn(uid),account.collection("stats").doc("demand").get()]);
    if (!listing.published || !listing.slug || !listing.name) return json({publish:true});
    const hotel = {name:listing.name,town:listing.town || "",slug:listing.slug,amenities:listing.amenities || []};
    const feed = await studioEventFeed(listing,stats.data()?.setupEvents);
    const events = feed.events.map(e=>{
      const key = digest([uid,hotel.slug,e.date,e.venue,e.name]);
      return {...e,key,url:"https://boutiquehotelscmo.com/stays/visit/"+key};
    });
    if (b.action==="list") {
      const [saved,clicks] = await Promise.all([drafts.get(), account.collection("clicks").where("from","==","partner").get()]);
      const map = new Map(saved.docs.map(d=>[d.id,d.data()]));
      const counts = new Map<string,number>();
      for (const d of clicks.docs) {
        const id = d.data().event;
        counts.set(id,(counts.get(id)||0)+1);
      }
      return json({hotel,events:events.map(e=>({...e,clicks:counts.get(e.key)||0,pitch:map.get(e.key)?.pitch ||
        {email:e.contactEmail||"",organizer:e.organizer||"",subject:"",body:"",stage:"New"}}))});
    }
    const event = events.find(e=>e.key===b.key);
    if (!event) return fail("Refresh the page. This event is no longer available.");
    if (b.action==="contact") return json(await contact(event.ticketUrl));
    const p:Pitch = b.pitch;
    if (!["save","send"].includes(b.action) || !p || !stages.includes(p.stage) ||
      ![p.email,p.subject,p.organizer,p.body].every(v=>typeof v==="string") ||
      /[\r\n]/.test(p.subject+p.email+p.organizer) || p.subject.length>300 || p.organizer.length>120 ||
      p.body.length>5000 || p.email.length>254 || (p.email && !address.test(p.email)) ||
      !p.subject.trim() || !p.body.includes(event.url)) return fail("Check the email, subject and attendee link.");
    const sending = b.action==="send";
    if (sending && (!p.email || b.approved!==true)) return fail("Confirm the recipient and message.");
    const ref = drafts.doc(event.key);
    const visit = db.collection("partnerVisits").doc(event.key);
    const pitch = {email:p.email,organizer:p.organizer,subject:p.subject,body:p.body,stage:p.stage==="New"?"Draft":p.stage};
    const quota = account.collection("partnerLimits").doc(new Date().toISOString().slice(0,10));
    const result = await db.runTransaction(async tx=>{
      const previous = (await tx.get(ref)).data();
      if (previous?.sending && Date.now()-previous.updatedAt<300000) return "A send is in progress. Check Sent mail before updating this proposal.";
      if (previous?.attempted && ["New","Draft"].includes(pitch.stage)) return "Check Sent mail and record the outcome before continuing.";
      if (sending) {
        if (previous?.attempted || !["New","Draft"].includes(previous?.pitch?.stage || "New")) return "This proposal has already been processed.";
        const sent = (await tx.get(quota)).data()?.emails || [];
        if (sent.includes(p.email.toLowerCase())) return "You’ve already contacted this address today.";
        if (sent.length>=10) return "Daily limit reached. Save a draft for tomorrow.";
        tx.set(quota,{emails:[...sent,p.email.toLowerCase()]});
      }
      tx.set(visit,{uid,slug:hotel.slug,name:event.name,venue:event.venue,date:event.date,miles:event.miles,country:event.country});
      tx.set(ref,{pitch:sending?{...pitch,stage:"Check sent mail"}:pitch,attempted:!!previous?.attempted || sending,sending,updatedAt:Date.now()});
      return "";
    });
    if (result) return fail(result);
    if (sending) {
      let sent = false;
      try { sent = await sendFromHotel(uid,p.email,p.subject,p.body); }
      catch {
        await ref.set({sending:false},{merge:true});
        return json({pitch:{...pitch,stage:"Check sent mail"},warning:"Delivery is uncertain. Check Sent mail before following up."});
      }
      pitch.stage = sent ? "Sent" : "Draft";
      if (!sent) {
        await db.runTransaction(async tx=>{
          const emails:string[] = (await tx.get(quota)).data()?.emails || [];
          tx.set(quota,{emails:emails.filter(email=>email!==p.email.toLowerCase())});
          tx.set(ref,{pitch,sending:false,attempted:false},{merge:true});
        });
        return json({pitch,warning:"Draft saved. Connect a sending inbox or open the draft in your mail app."});
      }
      await ref.set({pitch,sending:false,attempted:true},{merge:true});
    }
    return json({pitch});
  } catch { return fail("Couldn’t confirm the request. If you sent a proposal, check Sent mail before retrying.",500); }
}
