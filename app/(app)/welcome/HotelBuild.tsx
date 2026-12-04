/* The preview changes when the server saves each part of the page. */
import { WillowArt } from "@/components/WillowArt";
import type { SetupStatus } from "@/lib/setupStatus";
import { photoUrl } from "@/lib/stays";
import styles from "./build.module.css";

const labels = ["Read the website", "Draft the description", "Find property photos", "Assemble the booking page"];
const details = ["Find the property, location and ways to book.", "Turn the hotel’s own details into a description.", "Find the cover and gallery images.", "Save the draft and check what’s missing."];
const active = ["Reading your website", "Preparing your description", "Collecting property photos", "Putting your page together"];
const marks = [
  "M8 6H5v3m11-3h3v3M5 15v3h3m11-3v3h-3M8 12h8",
  "m5 16 10-10 3 3-10 10H5v-3Zm8-8 3 3m0 8h4",
  "M4 5h16v14H4zM7 16l3-4 3 3 2-2 3 3M15 9h.01",
  "M4 5h16v14H4zM4 9h16m-9 0v10",
];

function Mark({ path, size = 19 }: { path: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>;
}

export function HotelBuild({ status, name, website, error, retry, settled = false }: {
  status: SetupStatus;
  name: string;
  website: string;
  error: string;
  retry: () => void;
  settled?: boolean;
}) {
  const { listing, stage } = status;
  const current = settled ? labels.length : stage.filter(Boolean).length;
  const title = settled ? "Your draft is assembled" : current === 1 && status.drafting ? "AI is drafting your description" : active[current];
  const photos = listing.photos ?? [];
  const cover = listing.slug && photos[0] ? photoUrl(listing.slug, photos[0]) : "";
  const place = [listing.town, listing.state].filter(Boolean).join(", ");

  return (
    <div className={styles.build}>
      <header className={styles.header}>
        <span className={styles.badge}><span /> {status.aiAvailable ? "AI hotel page builder" : "Hotel page builder"}</span>
        <h1>Watch your hotel page take shape.</h1>
        {website && <p>Building from <strong>{website}</strong></p>}
      </header>
      <div className={styles.workspace}>
        <section className={styles.activity} aria-label="Build activity">
          <div className={styles.current} role="status">
            <span className={styles.currentMark} data-settled={settled} aria-hidden="true"><Mark path={settled ? "m5 12 4 4L19 6" : marks[current]} size={24} /></span>
            <div>
              <p>{settled ? "Draft saved" : "Step " + (current + 1) + " of " + labels.length}</p>
              <h2 key={title}>{title}</h2>
            </div>
          </div>
          <div className={styles.track} aria-hidden="true">
            {labels.map((label, index) => <span key={label} data-state={index < current ? "done" : index === current ? "active" : "waiting"} />)}
          </div>
          <ol className={styles.steps}>
            {labels.map((label, index) => (
              <li key={label} data-state={index < current ? "done" : index === current ? "active" : "waiting"} aria-current={index === current ? "step" : undefined}>
                <span className={styles.stepMark}>{index < current ? <Mark path="m5 12 4 4L19 6" size={15} /> : <Mark path={marks[index]} size={15} />}</span>
                <div><strong>{label}</strong><p>{details[index]}</p></div>
                <small>{index < current ? "Done" : index === current ? "Working" : "Queued"}</small>
              </li>
            ))}
          </ol>
          <p className={styles.note} role="status">{error || "Progress is saved as we go."}</p>
          {error && <button className="btn btn-o btn-sm" type="button" onClick={retry}>Check again</button>}
        </section>

        <aside className={styles.canvas} aria-label="Booking page taking shape">
          <div className={styles.canvasTop}><span>Booking page preview</span><span className={styles.live}><i /> {settled ? "Draft" : "Building"}</span></div>
          <div className={styles.browser}>
            <div className={styles.browserTop}><span aria-hidden="true"><i /><i /><i /></span><span>{listing.slug ? "/stays/hotel/" + listing.slug : "Booking page draft"}</span></div>
            <div className={styles.hero} data-scan={current === 0 || current === 2}>
              <div className={styles.art} aria-hidden="true"><WillowArt color="#487058" height={156} /></div>
              {cover && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className={styles.photo} key={cover} src={cover} alt={photos[0].alt || ""} />
              )}
              <span className={styles.scan} aria-hidden="true" />
            </div>
            <div className={styles.page}>
              <div className={styles.identity}>
                {stage[0] ? <div className={styles.reveal}><h2>{name}</h2>{place && <p>{place}</p>}</div> : <div className={styles.skeleton} aria-hidden="true"><i /><i /></div>}
              </div>
              <div className={styles.copy} data-writing={current === 1}>
                {listing.description && stage[1] ? <p className={styles.reveal}>{listing.description}</p> : <div className={styles.skeleton} aria-hidden="true"><i /><i /><i /></div>}
              </div>
              <div className={styles.booking}>
                {stage[1] && <span className={styles.reveal}>{listing.bookingUrl ? "Book now" : "Enquire about a stay"} <Mark path="M4 12h15m-6-6 6 6-6 6" size={15} /></span>}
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
        </aside>
      </div>
    </div>
  );
}
