/* The preview changes when the server saves each part of the page. */
import { WillowArt } from "@/components/WillowArt";
import { setupMilestones, type SetupStatus } from "@/lib/setupStatus";
import { photoUrl, type Listing } from "@/lib/stays";
import type { ReactNode } from "react";
import styles from "./build.module.css";

const labels = ["Website", "Description", "Property photos", "Booking page", "Nearby events"];
const details = ["Read the hotel’s website and booking details.", "Draft copy using the hotel’s own information.", "Look for a cover and gallery photos.", "Assemble the draft and check the details.", "Check event listings within 20 miles."];
const active = ["Reading your website", "Preparing your description", "Collecting property photos", "Assembling your booking page", "Searching for nearby events"];
const complete = ["Website check complete", "Description check complete", "Photo search complete", "Booking page assembled", "Event search complete"];
const previewNotes = ["Website details", "Page description", "Photo gallery", "Draft preview"];
const tickPath = "m5 12 4 4L19 6";
const marks = [
  "M8 6H5v3m11-3h3v3M5 15v3h3m11-3v3h-3M8 12h8",
  "m5 16 10-10 3 3-10 10H5v-3Zm8-8 3 3m0 8h4",
  "M4 5h16v14H4zM7 16l3-4 3 3 2-2 3 3M15 9h.01",
  "M4 5h16v14H4zM4 9h16m-9 0v10",
  "M12 12l6-6m-6 6h.01M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5",
];

function Mark({ path, size = 19 }: { path: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>;
}

export function HotelBuild({ status, listing, name, website, error, retry, step, checked, review, ready, needsAction, footer }: {
  status?: SetupStatus;
  listing: Partial<Listing>;
  name: string;
  website: string;
  error: string;
  retry: () => void;
  step: number | null;
  checked: boolean;
  review?: ReactNode;
  ready: boolean;
  needsAction: boolean;
  footer?: ReactNode;
}) {
  const events = status?.events;
  const milestones = status ? setupMilestones(status) : [];
  const settled = !!review || ready;
  const stage = step ?? 0;
  const isDone = (index: number) => !!milestones[index] && (settled || stage > index || (stage === index && checked));
  const locationMissing = events?.state === "needs-location";
  const eventUnavailable = events?.state === "unavailable";
  const eventDone = isDone(4) && !locationMissing;
  const eventMessage = events?.state === "found" ? events.count + " nearby " + (events.count === 1 ? "event" : "events") + " found" : eventUnavailable ? "Event sources unavailable" : "No upcoming matches found";
  const drafting = status?.drafting ? "AI is drafting your description" : status?.draftedWithAi ? "Preparing your AI draft" : active[1];
  const title = review ? "Review your hotel details" : ready || (stage === 4 && checked) ? (eventDone ? eventMessage : "Your studio is ready") :
    checked ? complete[stage] : stage === 1 ? drafting : active[stage];
  const photos = settled || stage >= 2 ? listing.photos ?? [] : [];
  const cover = listing.slug && photos[0] ? photoUrl(listing.slug, photos[0]) : "";
  const place = [listing.town, listing.state].filter(Boolean).join(", ");

  return (
    <div className={styles.build} data-viewport={review || needsAction || error ? "scroll" : "fixed"}>
      <header className={styles.header}>
        <span className={styles.badge}><Mark path="M12 3c.8 5 3 7.2 8 8-5 .8-7.2 3-8 8-.8-5-3-7.2-8-8 5-.8 7.2-3 8-8Z" size={16} /> Hotel studio</span>
        <h1>Building your booking page.</h1>
        <p>{website ? <>From <strong>{website}</strong></> : "Website, photos and local events in one setup."}</p>
      </header>
      <div className={styles.workspace}>
        <section className={styles.activity} aria-label="Build activity">
          <div className={styles.current} role="status">
            <span className={styles.currentMark} data-settled={settled || checked} aria-hidden="true">
              {!settled && !checked && !error && <svg className={styles.orbit} viewBox="0 0 56 56" fill="none" aria-hidden="true">
                <circle cx="28" cy="28" r="26.5" stroke="#cfdfcf" strokeWidth="2" />
                <circle className={styles.orbitArc} cx="28" cy="28" r="26.5" pathLength="100" stroke="#266547" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="27 73" />
              </svg>}
              <Mark path={!review && (ready || checked) && !eventUnavailable ? tickPath : marks[review ? 3 : ready ? 4 : stage]} size={24} />
            </span>
            <div>
              <p>{review ? "Your input" : ready && !status ? "Hotel studio" : ready || stage === 4 ? "Event Radar · Final step" : "Step " + (stage + 1) + " of " + labels.length}</p>
              <h2 key={title}>{title}</h2>
            </div>
          </div>
          <div className={styles.track} aria-hidden="true">
            {labels.map((label, index) => <span key={label} data-state={isDone(index) && (index !== 4 || !locationMissing) ? (index === 4 && eventUnavailable ? "unavailable" : "done") : !settled && index === stage ? "active" : "waiting"} />)}
          </div>
          <ol className={styles.steps}>
            {labels.map((label, index) => {
              const state = index === 4 && settled && locationMissing ? "needs-location" : isDone(index) ? (index === 4 && eventUnavailable ? "unavailable" : "done") : !settled && index === stage ? "active" : index < stage || settled ? "skipped" : "waiting";
              return (
                <li key={label} data-state={state} aria-current={!settled && index === stage ? "step" : undefined}>
                  <span key={state} className={styles.stepMark}><Mark path={state === "done" ? tickPath : state === "unavailable" || state === "skipped" ? "M6 12h12" : marks[index]} size={15} /></span>
                  <div><strong>{label}</strong><p>{details[index]}</p></div>
                  <small>{state === "done" ? "Done" : state === "active" ? "Working" : state === "unavailable" ? "Unavailable" : state === "needs-location" ? "Needs location" : state === "skipped" ? "Not run" : "Queued"}</small>
                </li>
              );
            })}
          </ol>
          {error && <p className={styles.note} role="status">{error}</p>}
          {error && <button className="btn btn-o btn-sm" type="button" onClick={retry}>Check again</button>}
          {footer}
        </section>

        <aside className={styles.canvas} aria-label="Booking page taking shape">
          <div className={styles.canvasTop}><span>Booking page preview</span><span className={styles.live}><i /> {listing.published ? "Live" : settled ? "Draft" : "Building"}</span></div>
          <div className={styles.browser}>
            <div className={styles.browserTop}><span aria-hidden="true"><i /><i /><i /></span><span>{listing.slug ? "/stays/hotel/" + listing.slug : "Booking page draft"}</span></div>
            <div className={styles.hero} data-scan={!settled && !checked && (stage === 0 || stage === 2)}>
              <div className={styles.art} aria-hidden="true"><WillowArt color="#487058" style={{ height: "100%" }} /></div>
              {cover && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className={styles.photo} key={cover} src={cover} alt={photos[0].alt || ""} />
              )}
              <span className={styles.scan} aria-hidden="true" />
            </div>
            <div className={styles.page}>
              <div className={styles.identity}>
                {settled || stage > 0 || isDone(0) ? <div className={styles.reveal}><h2>{name}</h2>{place && <p>{place}</p>}</div> : <div className={styles.skeleton} aria-hidden="true"><i /><i /></div>}
              </div>
              <div className={styles.copy} data-writing={!settled && stage === 1 && !checked}>
                {listing.description && (settled || stage > 1 || isDone(1)) ? <p className={styles.reveal}>{listing.description}</p> : !settled && <div className={styles.skeleton} aria-hidden="true"><i /><i /><i /></div>}
              </div>
              <div className={styles.booking}>
                {(settled || stage > 1 || isDone(1)) && <span className={styles.reveal}>{listing.bookingUrl ? "Book now" : "Enquire about a stay"} <Mark path="M4 12h15m-6-6 6 6-6 6" size={15} /></span>}
              </div>
            </div>
          </div>
          <div className={styles.gallery} aria-label={photos.length + " photos found"}>
            {[0, 1, 2].map((index) => {
              const photo = photos[index];
              return <div key={index} className={styles.slot}>{photo && listing.slug ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className={styles.reveal} key={photo.id} src={photoUrl(listing.slug, photo)} alt={photo.alt || ""} />
              ) : <Mark path={marks[2]} size={18} />}</div>;
            })}
          </div>
          <div className={styles.eventPanel}>
            {stage === 4 || (settled && status) ? (
              <><span className={styles.radar} data-searching={!settled && !eventDone} aria-hidden="true"><i /><i /><i /></span>
              <div>
                <strong>{eventDone ? eventMessage : locationMissing ? "Add a town to search for events" : "Checking nearby listings…"}</strong>
                {eventDone && events?.sample[0] ? <p>{events.sample[0].name} · {events.sample[0].venue}</p> : <p>{place || "Within 20 miles of your hotel"}</p>}
              </div></>
            ) : (
              <><span className={styles.previewMark}><Mark path={checked ? tickPath : marks[stage]} /></span>
              <div><strong>{ready ? "Sample property preview" : checked ? complete[stage] : previewNotes[stage]}</strong><p>{ready ? "Explore the studio with sample details." : checked ? "Saved to your booking page preview" : "Changes will appear in this preview."}</p></div></>
            )}
          </div>
        </aside>
        {review && <section className={styles.review} id="setup-review" aria-label="Review booking page">{review}</section>}
      </div>
    </div>
  );
}
