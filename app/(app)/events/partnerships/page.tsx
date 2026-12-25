"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { distShort } from "@/lib/stays";
import { eventDay, proposal, stages, type Contact, type Opportunity, type PartnerListing, type Pitch, type Stage } from "@/lib/partnerships";
import s from "./partners.module.css";

async function request(getToken:()=>Promise<string|null>,action:string,options:object={}) {
  const r = await fetch("/api/partnerships",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action,idToken:await getToken(),...options})});
  const data = await r.json();
  if (!r.ok || (action!=="list" && data.publish)) throw new Error(data.error || "Publish your hotel page first.");
  return data;
}
function priority(e:Opportunity) {
  const days = (Date.parse(e.date)-Date.now())/86400000;
  return (days>=14 && days<=90 ? 4 : days<5 ? -4 : 0) + (e.contactEmail ? 3 : e.organizer ? 1 : 0) +
    (/conference|festival|convention|marathon|tournament|expo|summit|championship/i.test(e.name)?4:0) - (e.miles??20)/5;
}
export default function Partnerships() {
  const {user,getToken} = useAuth();
  const [data,setData] = useState<{hotel:PartnerListing;events:Opportunity[];publish?:boolean}>();
  const [failed,setFailed] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const [stage,setStage] = useState("All");
  const [query,setQuery] = useState("");
  const [limit,setLimit] = useState(20);
  const [chosen,setChosen] = useState<Opportunity>();
  useEffect(()=>{
    if (!user) return;
    let active = true;
    request(getToken,"list").then(d=>{if(active) setData(d);}).catch(()=>{if(active)setFailed(true);});
    return ()=>{ active=false; };
  },[user,getToken,attempt]);
  const events = data?.events || [];
  const rows = events.filter(e=>(stage==="All" || e.pitch.stage===stage) &&
    [e.name,e.venue,e.pitch.organizer,e.pitch.email,e.suggestion?.email].join(" ").toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>priority(b)-priority(a) || a.at-b.at);
  return <div className={s.page}>
    <Link href="/events">← Events</Link>
    <header className={s.hero}>
      <small>{data?.hotel?.name || "Event Radar"}</small>
      <h1>Event partnerships</h1>
      <p>Invite organizers to share your hotel with attendees. Start with nearby events that give travellers time to plan.</p>
      {data?.hotel && <div className={s.metrics}>
        <span><b>{events.length}</b> Upcoming events</span>
        <span><b>{events.filter(e=>e.pitch.stage==="Partner").length}</b> Partnerships</span>
        <span><b>{events.reduce((n,e)=>n+e.clicks,0)}</b> Booking clicks</span>
      </div>}
    </header>
    {failed ? <p role="alert">Couldn’t load partnerships. <button className="btn btn-o" onClick={()=>{setFailed(false);setAttempt(a=>a+1);}}>Retry</button></p>
      : !data ? <p role="status">Finding nearby events…</p>
      : data.publish ? <p><Link href="/hotel-page">Publish your hotel page</Link> to create attendee links.</p>
      : <>
        <div className={s.tools}>
          <input aria-label="Search partnerships" placeholder="Event, venue or organizer" value={query} onChange={e=>{setQuery(e.target.value);setLimit(20);}}/>
          <select aria-label="Partnership status" value={stage} onChange={e=>{setStage(e.target.value);setLimit(20);}}>
            <option value="All">All stages</option>{stages.map(v=><option key={v}>{v}</option>)}
          </select>
        </div>
        {!rows.length && <p>{events.length?"No matches. Try another search or stage.":"No upcoming events found. Check your hotel location in Hotel page."}</p>}
        {rows.slice(0,limit).map(e=><article key={e.key} className={s.row}>
          <div><small>{eventDay(e.date)}{e.miles!=null && " · "+distShort(e.miles,e.country)}</small>
            <h2>{e.name}</h2><p>{e.venue} · {e.city}</p>
            {e.pitch.organizer && <p>Organizer · {e.pitch.organizer}</p>}
            {e.suggestion && <small>{e.suggestion.kind} contact available</small>}
          </div>
          <div className={s.side}><span>{e.pitch.stage}</span>{e.clicks>0 && <small>{e.clicks} booking clicks</small>}
            <button className="btn btn-sm btn-o" onClick={()=>setChosen(e)}>{e.pitch.stage==="New"?"Prepare proposal":"View proposal"} →</button>
          </div>
        </article>)}
        {limit<rows.length && <button className="btn btn-o" onClick={()=>setLimit(v=>v+20)}>More events</button>}
        {chosen && <Editor event={chosen} hotel={data.hotel} close={()=>setChosen(undefined)}
          update={pitch=>setData({...data,events:events.map(e=>e.key===chosen.key?{...e,pitch}:e)})}/>}
      </>}
  </div>;
}

function Editor({event,hotel,close,update}:{event:Opportunity;hotel:PartnerListing;close:()=>void;update:(pitch:Pitch)=>void}) {
  const {getToken} = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const [candidate,setCandidate] = useState<Contact|undefined>(event.suggestion);
  const [pitch,setPitch] = useState<Pitch>(()=>{
    const email = event.pitch.email || event.suggestion?.email || "";
    const recipient = event.suggestion?.kind==="Venue" ? event.venue : event.pitch.organizer;
    return {...event.pitch,email,...(!event.pitch.body && proposal(hotel,event,event.url,recipient))};
  });
  const contact = candidate?.email===pitch.email ? candidate : undefined;
  const [lookupMessage,setLookupMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const [review,setReview] = useState(false);
  const [notice,setNotice] = useState("");
  const [error,setError] = useState("");
  const [saved,setSaved] = useState(event.pitch.stage!=="New");
  const [checking,setChecking] = useState(!!event.ticketUrl && !pitch.email);
  const [canSend,setCanSend] = useState(["New","Draft"].includes(event.pitch.stage));
  const patch = (changes:Partial<Pitch>)=>{setPitch(v=>({...v,...changes}));setNotice("");setError("");setReview(false);};
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  useEffect(()=>{
    if (!checking) return;
    let active=true;
    request(getToken,"contact",{key:event.key}).then(c=>{
      if (!active) return;
      setLookupMessage(c.unavailable?"The listing couldn’t be reached.":!c.email?"No public email found on the listing.":"");
      if (c.email) setCandidate(c);
      setPitch(v=>{
        if (v.email) return v;
        const organizer=v.organizer || c.organizer || "";
        const recipient=c.kind==="Venue"?event.venue:organizer;
        const unchanged=!saved && v.body===proposal(hotel,event,event.url,v.organizer).body;
        return {...v,organizer,email:c.email||"",...(unchanged && proposal(hotel,event,event.url,recipient))};
      });
    }).catch(()=>{if(active)setLookupMessage("Contact lookup failed. Please retry.");}).finally(()=>{if(active)setChecking(false);});
    return ()=>{active=false;};
  },[checking,getToken,event,hotel,saved]);
  async function save(send=false) {
    if (busy || (send && !review)) return;
    setBusy(true);setError("");setNotice("");
    try {
      const result=await request(getToken,send?"send":"save",{key:event.key,pitch,contact,approved:send});
      setPitch(result.pitch);update(result.pitch);setSaved(true);
      setCanSend(["New","Draft"].includes(result.pitch.stage));
      if(result.warning) setError(result.warning);
      else setNotice(send?"Proposal sent from your hotel inbox.":"Saved. Your attendee link is ready to share.");
    } catch (err) { setError(err instanceof Error?err.message:"Couldn’t save. Try again."); }
    finally {setBusy(false);setReview(false);}
  }
  const search = "https://www.google.com/search?q="+encodeURIComponent([pitch.organizer || event.name,event.venue,event.city,"organizer partnership contact"].join(" "));
  return <dialog className={s.dialog} aria-labelledby="partner-heading" ref={dialog} data-lenis-prevent="" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
    <div className={s.title}><button aria-label="Close proposal" disabled={busy} onClick={close}>×</button>
      <small>{eventDay(event.date)} · {event.venue}</small><h2 id="partner-heading">{event.name}</h2></div>
    <form onSubmit={e=>{e.preventDefault();void save();}}>
      <fieldset disabled={busy||review}>
        <div className={s.tools}>
          <label>Organizer or promoter<input placeholder="Optional" maxLength={120} value={pitch.organizer} onChange={e=>{
            const organizer=e.target.value;
            const old=proposal(hotel,event,event.url,pitch.organizer);
            patch({organizer,...(pitch.body===old.body?{body:proposal(hotel,event,event.url,organizer).body}:{})});
          }}/></label>
          <label>Business email<input type="email" maxLength={254} value={pitch.email} placeholder="Public business email" onChange={e=>patch({email:e.target.value.trim()})}/></label>
        </div>
        <small aria-live="polite">{contact?.kind==="Venue" ? "Venue contact · "+event.venue+". Ask the venue to connect you with the event organizer." :
          contact?.kind==="Saved organizer" ? "From a previous conversation with this promoter. Check before sending." :
          pitch.email?"Confirm this address handles accommodation partnerships.":checking?"Checking the event listing…":lookupMessage || "No public email on file. Add a business contact to continue."}</small>
        <div className={s.links}>
          {contact?.source && <a href={contact.source} target="_blank" rel="noopener noreferrer">Contact source ↗</a>}
          {!pitch.email && event.ticketUrl && <button type="button" disabled={checking} onClick={()=>setChecking(true)}>Retry lookup</button>}
          {event.ticketUrl && event.ticketUrl!==contact?.source && <a href={event.ticketUrl} target="_blank" rel="noopener noreferrer">Event listing ↗</a>}
          <a href={search} target="_blank" rel="noopener noreferrer">Find organizer ↗</a></div>
        <label>Subject<input required maxLength={300} value={pitch.subject} onChange={e=>patch({subject:e.target.value})}/></label>
        <label>Proposal<textarea rows={11} required maxLength={5000} value={pitch.body} onChange={e=>patch({body:e.target.value})}/></label>
        {!pitch.body.includes(event.url) && <button type="button" className="btn btn-o" onClick={()=>patch({body:pitch.body+"\n"+event.url})}>Restore attendee link</button>}
        <label>Track the conversation<select value={pitch.stage} onChange={e=>patch({stage:e.target.value as Stage})}>
          {stages.filter(v=>v===pitch.stage || (v!=="New" && v!=="Check sent mail" && (canSend || v!=="Draft"))).map(v=><option key={v}>{v}</option>)}
        </select></label>
        <small>Sending updates the status to Sent. Record replies and agreements here yourself.</small>
      </fieldset>
      {saved && <div className={s.links}><a href={event.url} target="_blank" rel="noopener">View attendee page ↗</a>
        <button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(event.url);setNotice("Link copied.");}catch{setNotice(event.url);}}}>Copy link</button>
        {pitch.email && <a href={"mailto:"+encodeURIComponent(pitch.email)+"?subject="+encodeURIComponent(pitch.subject)+"&body="+encodeURIComponent(pitch.body)}>Open mail app</a>}</div>}
      {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
      {review ? <div className={s.confirm}><p>Send this proposal to <b>{pitch.email}</b> from your connected hotel inbox? The attendee page will be available to anyone with the link.</p>
        <button type="button" className="btn btn-o" disabled={busy} onClick={()=>setReview(false)}>Edit</button>
        <button type="button" className="btn" disabled={busy} onClick={()=>save(true)}>{busy?"Sending…":"Confirm and send"}</button></div>
        : <div className={s.confirm}>
          <small>Saving creates a shareable attendee page with your hotel and event details. Your proposal stays private.</small>
          <button className="btn btn-o" disabled={busy||checking}>{busy?"Saving…":saved?"Save changes":"Save draft & create link"}</button>
          {canSend && ["New","Draft"].includes(pitch.stage) && <button type="button" className="btn" disabled={busy||checking||!pitch.email||!pitch.body.includes(event.url)}
            onClick={e=>{if(e.currentTarget.form?.reportValidity())setReview(true);}}>Review &amp; send</button>}
        </div>}
    </form>
  </dialog>;
}
