/* The preview changes when the server saves each part of the page. */
import { WillowArt } from "@/components/WillowArt";
import { setupMilestones, type SetupStatus } from "@/lib/setupStatus";
import { photoUrl } from "@/lib/stays";
import styles from "./build.module.css";

const labels = ["Website", "Description", "Property photos", "Booking page", "Nearby events"];
const details = ["Read the hotel’s website and booking details.", "Draft copy using the hotel’s own information.", "Look for a cover and gallery photos.", "Assemble the draft and check the details.", "Check event listings within 20 miles."];
const active = ["Reading your website", "Preparing your description", "Collecting property photos", "Assembling your booking page", "Searching for nearby events"];
const complete = ["Website check complete", "Description check complete", "Photo search complete", "Booking page assembled", "Event search complete"];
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

export function HotelBuild({ status, name, website, error, retry, step, checked }: {
  status: SetupStatus;
  name: string;
  website: string;
  error: string;
  retry: () => void;
  step: number;
  checked: boolean;
}) {
  const { listing, events } = status;
  const milestones = setupMilestones(status);
  const settled = step >= labels.length;
  const isDone = (index: number) => !!milestones[index] && (step > index || (step === index && checked));
  const eventUnavailable = events.state === "unavailable";
  const eventDone = isDone(4);
  const title = settled ? "Your draft is ready" : checked
    ? (step === 4 && eventUnavailable ? "Event sources didn’t respond" : complete[step])
    : step === 1 && status.drafting ? "AI is drafting your description" : active[step];
  const photos = step >= 2 ? listing.photos ?? [] : [];
  const cover = listing.slug && photos[0] ? photoUrl(listing.slug, photos[0]) : "";
  const place = [listing.town, listing.state].filter(Boolean).join(", ");

  return (
    <div className={styles.build}>
      <header className={styles.header}>
        <span className={styles.badge}><span /> {status.aiAvailable ? "AI hotel page builder" : "Hotel page builder"}</span>
        <h1>Building your hotel studio.</h1>
        {website && <p>Working from <strong>{website}</strong></p>}
      </header>
      <div className={styles.workspace}>
        <section className={styles.activity} aria-label="Build activity">
          <div className={styles.current} role="status">
            <span className={styles.currentMark} data-settled={settled || checked} aria-hidden="true"><Mark path={settled || (checked && !(step === 4 && eventUnavailable)) ? tickPath : marks[step]} size={24} /></span>
            <div>
              <p>{settled ? "Setup checks complete" : "Step " + (step + 1) + " of " + labels.length}</p>
              <h2 key={title}>{title}</h2>
            </div>
          </div>
          <div className={styles.track} aria-hidden="true">
            {labels.map((label, index) => <span key={label} data-state={isDone(index) ? (index === 4 && eventUnavailable ? "unavailable" : "done") : index === step ? "active" : "waiting"} />)}
          </div>
          <ol className={styles.steps}>
            {labels.map((label, index) => {
              const state = isDone(index) ? (index === 4 && eventUnavailable ? "unavailable" : "done") : index === step ? "active" : index < step ? "skipped" : "waiting";
              return (
                <li key={label} data-state={state} aria-current={index === step ? "step" : undefined}>
                  <span key={state} className={styles.stepMark}><Mark path={state === "done" ? tickPath : state === "unavailable" || state === "skipped" ? "M6 12h12" : marks[index]} size={15} /></span>
                  <div><strong>{label}</strong><p>{details[index]}</p></div>
                  <small>{state === "done" ? "Done" : state === "active" ? "Working" : state === "unavailable" ? "Unavailable" : state === "skipped" ? "Not run" : "Queued"}</small>
                </li>
              );
            })}
          </ol>
          <p className={styles.note} role="status">{error || "Progress is saved as we go."}</p>
          {error && <button className="btn btn-o btn-sm" type="button" onClick={retry}>Check again</button>}
        </section>

        <aside className={styles.canvas} aria-label="Booking page taking shape">
          <div className={styles.canvasTop}><span>Booking page preview</span><span className={styles.live}><i /> {settled ? "Draft" : "Building"}</span></div>
          <div className={styles.browser}>
            <div className={styles.browserTop}><span aria-hidden="true"><i /><i /><i /></span><span>{listing.slug ? "/stays/hotel/" + listing.slug : "Booking page draft"}</span></div>
            <div className={styles.hero} data-scan={!checked && (step === 0 || step === 2)}>
              <div className={styles.art} aria-hidden="true"><WillowArt color="#487058" height={156} /></div>
              {cover && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className={styles.photo} key={cover} src={cover} alt={photos[0].alt || ""} />
              )}
              <span className={styles.scan} aria-hidden="true" />
            </div>
            <div className={styles.page}>
              <div className={styles.identity}>
                {step > 0 || isDone(0) ? <div className={styles.reveal}><h2>{name}</h2>{place && <p>{place}</p>}</div> : <div className={styles.skeleton} aria-hidden="true"><i /><i /></div>}
              </div>
              <div className={styles.copy} data-writing={step === 1 && !checked}>
                {listing.description && (step > 1 || isDone(1)) ? <p className={styles.reveal}>{listing.description}</p> : <div className={styles.skeleton} aria-hidden="true"><i /><i /><i /></div>}
              </div>
              <div className={styles.booking}>
                {(step > 1 || isDone(1)) && <span className={styles.reveal}>{listing.bookingUrl ? "Book now" : "Enquire about a stay"} <Mark path="M4 12h15m-6-6 6 6-6 6" size={15} /></span>}
              </div>
            </div>
          </div>
          {step >= 4 && <div className={styles.eventPanel}>
            <span className={styles.radar} data-searching={!eventDone} aria-hidden="true"><i /><i /><i /></span>
            <div>
              <strong>{eventDone ? (events.count ? events.count + " nearby " + (events.count === 1 ? "event" : "events") + " found" : eventUnavailable ? "Event search unavailable" : "No upcoming matches found") : "Checking nearby listings…"}</strong>
              {eventDone && events.sample[0] ? <p>{events.sample[0].name} · {events.sample[0].venue}</p> : <p>{eventDone && eventUnavailable ? "Event Radar can check again later." : place || "Within 20 miles of your hotel"}</p>}
            </div>
          </div>}
          <div className={styles.gallery} aria-label={photos.length + " photos found"}>
            {[0, 1, 2].map((index) => {
              const photo = photos[index];
              return <div key={index} className={styles.slot}>{photo && listing.slug ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className={styles.reveal} key={photo.id} src={photoUrl(listing.slug, photo)} alt={photo.alt || ""} />
              ) : <Mark path={marks[2]} size={18} />}</div>;
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
