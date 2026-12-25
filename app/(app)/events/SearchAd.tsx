"use client";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { CURRENCIES, currencyFor } from "@/lib/rooms";
import type { Listing } from "@/lib/stays";
import type { NearEvent } from "@/lib/useDemand";
import styles from "./searchAd.module.css";
import { landingPage, markets, type AdsAccount, type SearchPlan } from "@/lib/searchCampaign";

export function SearchAd({ event, onClose }: { event: NearEvent; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { getToken } = useAuth();
  const [hotel, setHotel] = useState<Listing>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    let active = true;
    async function load() {
      const response = await fetch("/api/stays", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "get", idToken: await getToken() }),
      });
      if (!response.ok) throw new Error();
      const { listing } = await response.json();
      if (!listing) throw new Error();
      if (active) setHotel(listing);
    }
    load().catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [getToken]);
  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="ad-title" onCancel={onClose} data-lenis-prevent="">
    <header>
      <button type="button" aria-label="Close ad editor" onClick={onClose}>×</button>
      <small>Google Search · Campaign draft</small>
      <h2 id="ad-title">{event.name}</h2>
      <p>{[event.venue, event.city, event.date].filter(Boolean).join(" · ")}</p>
    </header>
    {failed ? <p role="alert">Couldn’t load your hotel. Close this window and try again.</p>
      : !hotel ? <p role="status">Loading your hotel…</p>
      : !hotel.published || !hotel.slug ? <p><a href="/hotel-page">Publish your hotel page</a> so travellers have a live page to visit.</p>
      : <Editor hotel={hotel} event={event} />}
  </dialog>;
}

function keyword(text: string) {
  return text.replace(/[^\p{L}\p{M}\p{N} ]/gu, " ").trim().toLowerCase().split(/\s+/).slice(0,10).join(" ").slice(0,80).trim();
}

function download(rows: Record<string, string>[]) {
  const columns = [...new Set(rows.flatMap(row => Object.keys(row)))];
  const cells = [columns, ...rows.map(row => columns.map(key => row[key] || ""))];
  const csv = cells.map(row => row.map(value => '"' + value.replaceAll('"', '""') + '"').join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "hotel-search-paused.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function Editor({ hotel, event }: { hotel: Listing; event: NearEvent }) {
  const today = new Date();
  const start = new Date(today.getTime() - today.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const [from, setFrom] = useState(start);
  const [until, setUntil] = useState(event.date);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(currencyFor(hotel.country));
  const [approved, setApproved] = useState(false);
  const [exported, setExported] = useState(false);
  const venue = keyword(event.venue || "");
  const city = keyword(event.city || hotel.town || "");
  const [terms, setTerms] = useState(() => [...new Set([
    keyword("hotels for " + event.name), venue && keyword("hotels near " + venue),
    city && keyword("hotels in " + city + " for " + event.name),
  ].filter(Boolean))].join("\n"));
  const keywords = [...new Set(terms.split("\n").map(t => t.trim()).filter(Boolean))];
  const stay = "Stay in " + hotel.town;
  const [copy, setCopy] = useState([
    hotel.name.length <= 30 ? hotel.name : "Your Hotel Stay",
    hotel.town && stay.length <= 30 ? stay : "Plan Your Visit",
    hotel.bookingUrl ? "Book Direct With the Hotel" : "Ask About Your Stay",
    "Planning a trip for " + event.name + "? Explore our hotel and see room photos.",
    "See our location and contact the hotel about your dates before you travel.",
  ].map((s,i) => i === 3 && s.length > 90 ? "Coming to town for an event? Explore our hotel and see room photos." : s));
  const days = (Date.parse(until)-Date.parse(from))/86400000 + 1;
  const validDates = from >= start && until <= event.date && days > 0;
  const destination = landingPage(hotel.slug,event.slug);
  const {user,getToken} = useAuth();
  const [accounts,setAccounts] = useState<AdsAccount[]>();
  const [account,setAccount] = useState("");
  const [market,setMarket] = useState("");
  const [configured,setConfigured] = useState<boolean>();
  const [busy,setBusy] = useState("");
  const [error,setError] = useState("");
  const [review,setReview] = useState("");
  const [launched,setLaunched] = useState("");
  const selected = accounts?.find(a => a.id === account);
  const plan:SearchPlan = {account,market,amount,currency,from,until,keywords,copy,event:event.slug,hotel:hotel.slug,date:event.date};
  const signature = JSON.stringify(plan);
  const draftKey = "ads-draft-"+user?.uid+"-"+event.slug;
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || !user) return;
    restored.current = true;
    try {
      if (sessionStorage.getItem("ads-failed-"+user.uid)) {
        sessionStorage.removeItem("ads-failed-"+user.uid);
        setError("Google Ads wasn’t connected. Try again or export your draft below.");
      }
      const raw = sessionStorage.getItem(draftKey);
      if (!raw) return;
      sessionStorage.removeItem(draftKey);
      const draft:SearchPlan = JSON.parse(raw);
      if (draft.hotel !== hotel.slug || draft.date !== event.date) return;
      setFrom(draft.from); setUntil(draft.until); setAmount(draft.amount); setCurrency(draft.currency);
      setCopy(draft.copy); setTerms(draft.keywords.join("\n")); setMarket(draft.market);
    } catch { /* Keep generated defaults if browser storage is unavailable. */ }
  },[draftKey,user,hotel.slug,event.date]);
  const request = async (action:string, payload:object={}) => {
    const r = await fetch("/api/google-ads",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({action,idToken:await getToken(),...payload})});
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || "Google Ads is unavailable.");
    return data;
  };
  const initialRequest = useRef(request);
  useEffect(() => {
    let active = true;
    initialRequest.current("status").then(data=>{
      if (active) { setConfigured(data.configured); setAccounts(data.accounts); }
    }).catch(()=>{ if(active) { setConfigured(true); setError("Couldn’t load Google Ads. Reconnect to try again."); } });
    return () => { active=false; };
  },[]);
  async function act(action:"connect"|"disconnect"|"validate"|"launch") {
    if (busy) return;
    setBusy(action); setError(""); setExported(false);
    try {
      const data = await request(action,{plan,approved:action==="launch" && review===signature});
      if (data.configured===false) { setConfigured(false); return; }
      if (action==="connect") {
        sessionStorage.setItem(draftKey,signature);
        sessionStorage.setItem("ads-event-"+user?.uid,event.slug);
        window.location.assign(data.url);
      } else if (action==="disconnect") {
        setAccounts(undefined); setAccount(""); setReview("");
      } else if (action==="validate" && data.validated) setReview(signature);
      else if (data.campaign) { setLaunched(data.campaign); setReview(""); }
    } catch (e) {
      setReview("");
      setError(e instanceof Error ? e.message : "Check Google Ads before retrying.");
    } finally { setBusy(""); }
  }
  const labels = ["Headline 1","Headline 2","Headline 3","Description 1","Description 2"];
  const invalid = (s: string) => !s.trim() || /^[=+@-]/.test(s.trim()) || /[\x00-\x1f]/.test(s);
  const termsOk = keywords.length > 0 && keywords.every(t => !invalid(t) && t.length <= 80 && t.split(/\s+/).length <= 10 && !/["\[\]]/.test(t));
  const copyOk = copy.every((v,i) => !invalid(v) && v.length <= (i<3 ? 30 : 90)) && new Set(copy.map(v => v.trim().toLowerCase())).size === 5;
  const valid = validDates && termsOk && copyOk && Number(amount)>0 && Number.isFinite(Number(amount)*days);
  function exportAd() {
    if (!valid || !approved) return;
    const campaign = { Campaign: "Stay " + keyword(hotel.name) + " " + keyword(event.name) + " " + event.date + " " + crypto.randomUUID().slice(0,8) };
    const group = { ...campaign, "Ad group": "Event stays" };
    download([
      { ...campaign, "Campaign type":"Search", Networks:"Google Search", "Campaign status":"Paused", Budget:amount,
        "Start date":from, "End date":until, "Bid strategy type":"Maximize clicks", Language:"en" },
      { ...group, "Ad group status":"Enabled" },
      ...keywords.map(Keyword => ({ ...group, Keyword, "Criterion type":"Phrase" })),
      { ...group, "Ad type":"Responsive search ad", "Final URL":destination,
        ...Object.fromEntries(labels.map((key,i) => [key,copy[i].trim()])) },
    ]);
    setExported(true);
    setApproved(false);
  }
  if (launched) return <div className={styles.launch} role="status"><strong>Campaign created in Google Ads</strong>
    <p>{launched}</p><p>Google reviews your ad before it can run. Manage spending or pause the campaign in your account.</p>
    <a href="https://ads.google.com/" target="_blank" rel="noopener">Open Google Ads ↗</a></div>;
  return <form onChange={() => { setApproved(false); setExported(false); setReview(""); setError(""); }} onSubmit={e => { e.preventDefault(); exportAd(); }}>
    <fieldset disabled={!!busy} className={styles.editor}>
    <section className={styles.launch}>
      <strong>Launch with Google Ads</strong>
      {configured===undefined ? <small>Checking connection…</small> : !configured ?
        <small>Direct launch is unavailable. You can still export a paused campaign below.</small> : !accounts ?
        <button type="button" className="btn btn-o" onClick={()=>act("connect")}>Connect Google Ads</button> : <>
          {!accounts.length ? <p>No active accounts found. Connect an account with direct access to Google Ads.</p> :
          <label>Billing account<select value={account} onChange={e=>{
            setAccount(e.target.value);
            const next = accounts.find(a=>a.id===e.target.value);
            if (next && next.currencyCode!==currency) { setCurrency(next.currencyCode); setAmount(""); }
          }}><option value="">Choose an account</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.descriptiveName} · {a.id} · {a.currencyCode}</option>)}</select></label>}
          <button className={styles.disconnect} type="button" onClick={()=>act("disconnect")}>Disconnect Google Ads</button>
        </>}
      {selected && <label>Show ads to people in<select value={market} onChange={e=>setMarket(e.target.value)}>
        <option value="">Choose a country</option>{Object.entries(markets).map(([id,name])=><option value={id} key={id}>{name}</option>)}
      </select></label>}
    </section>
    <div className={styles.grid}>
      <label>Average daily budget<input type="number" required min="0.01" step="0.01" placeholder="e.g. 20" value={amount} onChange={e => setAmount(e.target.value)} /></label>
      <label>Account currency<select disabled={!!selected} value={currency} onChange={e => setCurrency(e.target.value)}>{[...new Set([...CURRENCIES.map(([code])=>code),currency])].map(code => <option key={code}>{code}</option>)}</select></label>
      <label>Start date<input type="date" required min={start} max={event.date} value={from} onChange={e => setFrom(e.target.value)} /></label>
      <label>End date<input type="date" required min={from} max={event.date} value={until} onChange={e => setUntil(e.target.value)} /></label>
    </div>
    {!validDates ? <p role="alert">Choose dates from today through the event date.</p> : Number(amount)>0 && <p role="status">{days} days · Planned spend {new Intl.NumberFormat("en",{style:"currency",currency}).format(Number(amount)*days)}. Actual spend may vary.</p>}
    <label>Phrase match keywords<textarea rows={3} value={terms} onChange={e => setTerms(e.target.value)} /></label>
    <small>One search phrase per line, without quotes or brackets. Up to 10 words and 80 characters each.</small>
    {!termsOk && <p role="alert">Enter at least one valid search phrase and check each line.</p>}
    <div className={styles.preview}>
      <small>Ad preview · {hotel.name}</small>
      <a href={destination} target="_blank" rel="noopener">{copy.slice(0,3).join(" | ")}</a>
      <p>{copy.slice(3).join(" ")}</p>
    </div>
    <details><summary>Edit headlines and descriptions</summary>
      {labels.map((label,i) => <label key={label}>{label} · {copy[i].length}/{i<3?30:90}
        <input value={copy[i]} maxLength={i<3?30:90} onChange={e => setCopy(copy.map((v,j) => j===i ? e.target.value : v))} /></label>)}
    </details>
    {!copyOk && <p role="alert">Use distinct, nonempty headlines and descriptions starting with a word or number.</p>}
    {selected && configured && <section className={styles.launch}>
      <small>Google Search only · English · Maximize clicks · {selected.timeZone}</small>
      {review===signature ? <>
        <strong>Approve paid campaign</strong>
        <p>Account {selected.id} · {markets[market as keyof typeof markets]} · {from} to {until}</p>
        <p>Google will bill your account. The average daily budget is {currency} {amount}. Daily spend can exceed this amount. Manage or pause ads in Google Ads.</p>
        <button className="btn" type="button" onClick={()=>act("launch")}>Approve &amp; launch · {currency} {amount}/day</button>
      </> : <button className="btn" type="button" disabled={!market || !valid || keywords.length>50} onClick={()=>act("validate")}>Validate &amp; review campaign</button>}
      {keywords.length>50 && <small>Use up to 50 keywords for direct launch.</small>}
    </section>}
    {busy && <p role="status">{busy==="launch"?"Submitting your campaign…":"Contacting Google Ads…"}</p>}
    {error && <p role="alert">{error}</p>}
    <details><summary>Export a paused campaign instead</summary>
    <small>Import into Google Ads Editor. Check your target locations, dates, bids and budget before enabling it.</small>
    <label className={styles.check}><input type="checkbox" checked={approved} onChange={e => { e.stopPropagation(); setApproved(e.target.checked); }} />I reviewed the ad and budget. My Google Ads account uses {currency}.</label>
    <button className="btn" disabled={!approved || !valid}>Download paused campaign (.csv)</button>
    {exported && <p role="status">Draft exported. In Google Ads Editor, select Account → Import → From file. Review the changes before posting. No ads have been launched.</p>}
    </details>
    </fieldset>
  </form>;
}
