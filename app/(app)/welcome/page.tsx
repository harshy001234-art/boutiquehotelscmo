"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { WillowArt } from "@/components/WillowArt";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { leaveSetupFocus } from "@/lib/setupFocus";
import type { SetupStatus } from "@/lib/setupStatus";
import { shrinkHotelPhoto } from "@/lib/shrinkHotelPhoto";
import { COLLECTIONS, COUNTRIES, STATES, photoUrl, publishProblems, type Listing } from "@/lib/stays";
import { useUiFlags } from "@/lib/ui";
import { forgetDemand } from "@/lib/useDemand";
import styles from "./setup.module.css";

const destinations = new Set(["/dashboard", "/inbox", "/hotel-page", "/campaigns/journey", "/settings", "/billing?start=essential", "/billing?start=pro"]);
const steps = [
  ["Read your website", "Find the details you already share with guests."],
  ["Prepare your description", "Put the property details into a draft."],
  ["Collect property photos", "Look for images for your cover and gallery."],
];

function Icon({ type }: { type: "spark" | "check" | "arrow" | "upload" }) {
  const paths = {
    spark: "M12 2c.7 5.6 3.4 8.3 9 9-5.6.7-8.3 3.4-9 9-.7-5.6-3.4-8.3-9-9 5.6-.7 8.3-3.4 9-9Z",
    check: "m5 12 4 4L19 6",
    arrow: "M4 12h15m-6-6 6 6-6 6",
    upload: "M12 16V4m-4 4 4-4 4 4M5 16v4h14v-4",
  };
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[type]} /></svg>;
}

export default function Welcome() {
  const router = useRouter();
  const { user, getToken, demo, needsVerification } = useAuth();
  const { profile } = useProfile(user?.uid);
  const ui = useUiFlags(user?.uid);
  const [status, setStatus] = useState<SetupStatus>();
  const [draft, setDraft] = useState<Partial<Listing>>();
  const [connectionError, setConnectionError] = useState("");
  const [actionError, setActionError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState("");
  const [retry, setRetry] = useState(0);
  const actionInFlight = useRef(false);

  const api = useCallback(async <T,>(action: string, data: object = {}) => {
    const idToken = await getToken();
    const response = await fetch("/api/stays", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, idToken, ...data }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || "We couldn’t connect. Try again.");
    return body as T;
  }, [getToken]);

  useEffect(() => { leaveSetupFocus(); }, []);
  useEffect(() => {
    if (!user?.uid || demo || needsVerification) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let startRequested = false;
    const poll = async () => {
      try {
        const next = await api<SetupStatus>("setup-status");
        if (cancelled) return;
        setStatus(next);
        setConnectionError("");
        if (next.phase === "review" || next.phase === "live") {
          setDraft((current) => current ?? next.listing);
          return;
        }
        if (next.phase === "idle" && !startRequested) {
          await api("setup-build");
          startRequested = true;
        }
        if (!cancelled) timer = setTimeout(poll, next.phase === "idle" ? 700 : 1800);
      } catch {
        if (cancelled) return;
        setConnectionError("We couldn’t check progress. Reconnecting…");
        timer = setTimeout(poll, 4000);
      }
    };
    void poll();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [api, demo, needsVerification, retry, user?.uid]);

  const listing = draft ?? status?.listing ?? {};
  const name = listing.name || profile?.name || "Your hotel";
  const website = (listing.website || profile?.website || "").replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
  const photos = listing.photos || [];
  const cover = listing.slug && photos[0] ? photoUrl(listing.slug, photos[0]) : "";
  const live = status?.phase === "live";
  const review = status?.phase === "review" && !!draft;
  const building = status?.phase === "building";
  const done = live || demo;
  const completed = status?.stage.filter(Boolean).length ?? 0;
  const missing = publishProblems(listing);
  const set = (patch: Partial<Listing>) => setDraft((current) => ({ ...current, ...patch }));
  const saveDraft = async () => {
    const result = await api<{ listing: Listing }>("setup-save", { listing });
    setDraft(result.listing);
    return result.listing;
  };

  async function run(label: string, action: () => Promise<void>) {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setBusy(label);
    setActionError("");
    setFeedback("");
    try { await action(); }
    catch (error) { setActionError(error instanceof Error ? error.message : "We couldn’t finish. Try again."); }
    finally { actionInFlight.current = false; setBusy(""); }
  }

  function upload(files: File[]) {
    if (!files.length) return;
    void run("Adding photos…", async () => {
      const allowed = files.filter((file) => /^image\/(jpeg|png|webp)$/.test(file.type));
      if (!allowed.length) throw new Error("Choose JPG, PNG or WebP photos.");
      const saved = await saveDraft();
      const selected = allowed.slice(0, Math.max(0, 12 - saved.photos.length));
      let added = 0;
      for (const file of selected) {
        try {
          const data = await shrinkHotelPhoto(file);
          const photo = await api<Listing["photos"][number]>("photo", { data });
          setDraft((current) => ({ ...current, photos: [...(current?.photos || []), photo] }));
          added++;
        } catch { /* keep any photos that uploaded successfully */ }
      }
      if (added < files.length) setActionError("Some photos couldn’t be added. Use JPG, PNG or WebP and keep the gallery to 12 photos.");
      if (added) setFeedback(added === 1 ? "1 photo added." : added + " photos added.");
    });
  }

  async function publish(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (missing.length) {
      setActionError(missing[0]);
      return;
    }
    await run("Publishing…", async () => {
      try {
        const saved = await saveDraft();
        const result = await api<{ slug: string; published: boolean }>("publish", { on: true });
        const published = { ...saved, ...result };
        setDraft(published);
        setStatus((current) => current && { ...current, phase: "live", listing: published });
      } catch (error) {
        const current = await api<SetupStatus>("setup-status").catch(() => null);
        if (current?.phase !== "live") throw error;
        setDraft(current.listing);
        setStatus(current);
      }
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  }

  function finish() {
    void run("Opening your studio…", async () => {
      await ui.set({ welcomeDone: true });
      forgetDemand();
      const next = profile?.onboarding?.next || "/dashboard";
      router.replace(destinations.has(next) ? next : "/dashboard");
    });
  }

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.badge}><Icon type={done ? "check" : "spark"} /> Hotel page setup</span>
        <h1>{live ? "Your hotel page is live." : demo ? "Your studio is ready." : review ? "Make this page yours." : building ? "Preparing your hotel page." : "Opening hotel setup."}</h1>
        <p>{live ? "Guests can find your property in Stays and book direct when you’ve added a booking link." : demo ? "Explore the studio with your sample property." : review ? "Review what we found and add anything missing. You can publish right here." : building ? "We’re checking your website for the details and photos that belong on your booking page." : "We’ll pick up from your saved progress."}</p>
      </header>

      <div className={styles.grid}>
        <section className={styles.workspace} aria-label={review ? "Review and publish your draft" : "Hotel setup progress"}>
          {done ? (
            <div className={styles.ready}>
              <span className={styles.bigIcon}><Icon type="check" /></span>
              <h2>{live ? name + " is on Stays" : "Open your studio"}</h2>
              <p>{live ? "Event matching runs in the background. You can head to your studio now." : "Your demo is ready to explore."}</p>
              <div className={styles.actions}>
                <button type="button" className="btn" onClick={finish} disabled={!!busy || !ui.ready}>Open studio <Icon type="arrow" /></button>
                {live && listing.slug && <Link className="btn btn-o" href={"/stays/hotel/" + listing.slug} target="_blank" rel="noopener">View live page</Link>}
              </div>
              {busy && <p className={styles.notice} role="status">{busy}</p>}
              {actionError && <p className={styles.error} role="alert">{actionError}</p>}
            </div>
          ) : review ? (
            <form className={styles.form} onSubmit={publish}>
              <div>
                <h2>Review your draft</h2>
                <p>{status?.interrupted ? "The import stopped early. Any details it saved are here, and you can fill in the rest." : status?.readSite === false ? "We couldn’t read your site. Add the details you’d like guests to see." : status?.draftedWithAi ? "Your AI-written draft is based on your website. Check it for accuracy before publishing." : "Check these details before they go live."}</p>
              </div>

              <fieldset disabled={!!busy} className={styles.fields}>
                <legend>Property details</legend>
                <label>Hotel name<input className="input" value={listing.name || ""} maxLength={120} onChange={(e) => set({ name: e.target.value })} /></label>
                <div className={styles.columns}>
                  <label>Town or city<input className="input" value={listing.town || ""} maxLength={80} onChange={(e) => set({ town: e.target.value })} /></label>
                  <label>Country<select className="input" value={listing.country || "US"} onChange={(e) => set({ country: e.target.value, state: "" })}>{COUNTRIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                  {(!listing.country || listing.country === "US") && <label>State<select className="input" value={listing.state || ""} onChange={(e) => set({ state: e.target.value })}><option value="">Select a state</option>{STATES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
                </div>
                <label>Street address <small>Optional</small><input className="input" autoComplete="street-address" value={listing.address || ""} maxLength={200} onChange={(e) => set({ address: e.target.value })} /></label>
                <label>Hotel description<textarea className="input" rows={5} maxLength={6000} value={listing.description || ""} onChange={(e) => set({ description: e.target.value })} placeholder="Tell guests about your rooms, location and what makes a stay here special." /><small>{(listing.description || "").trim().length} characters · minimum 200</small></label>
                <label>Direct booking link <small>Optional</small><input className="input" inputMode="url" placeholder="https://…" value={listing.bookingUrl || ""} maxLength={400} onChange={(e) => set({ bookingUrl: e.target.value })} /></label>
              </fieldset>

              <fieldset disabled={!!busy} className={styles.fields}>
                <legend>Kind of stay</legend>
                <p>Choose up to five that describe your property.</p>
                <div className={styles.tags}>
                  {COLLECTIONS.map(({ id, label }) => {
                    const current = listing.collections || [];
                    const selected = current.includes(id);
                    return <button type="button" key={id} aria-pressed={selected} disabled={!selected && current.length >= 5} onClick={() => set({ collections: selected ? current.filter((tag) => tag !== id) : [...current, id] })}>{label}</button>;
                  })}
                </div>
              </fieldset>

              <fieldset disabled={!!busy} className={styles.fields}>
                <legend>Property photos</legend>
                <p>{photos.length} of 12 added · minimum 3</p>
                <p>The first photo is your cover. Use photos you have permission to publish.</p>
                {photos.length > 0 && listing.slug && <ul className={styles.thumbnails}>
                  {photos.map((photo, index) => <li key={photo.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photoUrl(listing.slug!, photo)} alt={photo.alt || "Property photo " + (index + 1)} />
                    <button type="button" className={styles.remove} aria-label={"Remove photo " + (index + 1)} onClick={() => void run("Removing photo…", async () => {
                      const result = await api<{ photos: Listing["photos"] }>("removePhoto", { id: photo.id });
                      set({ photos: result.photos });
                      setFeedback("Photo removed.");
                    })}>Remove</button>
                  </li>)}
                </ul>}
                {photos.length < 12 && <label className={styles.upload}>
                  <Icon type="upload" /><span>Add photos <small>JPG, PNG or WebP</small></span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple aria-label="Add property photos" onChange={(e) => { upload(Array.from(e.target.files || [])); e.target.value = ""; }} />
                </label>}
              </fieldset>

              <div className={styles.formFooter}>
                {!!missing.length && <p>{missing[0]}</p>}
                <div className={styles.actions}>
                  <button type="submit" className="btn" disabled={!!busy}>Publish hotel page <Icon type="arrow" /></button>
                  <button type="button" className="btn btn-o" disabled={!!busy} onClick={() => void run("Saving draft…", async () => { await saveDraft(); setFeedback("Draft saved."); })}>Save draft</button>
                </div>
                {(busy || feedback) && <p className={styles.notice} role="status">{busy || feedback}</p>}
                {actionError && <p className={styles.error} role="alert">{actionError}</p>}
              </div>
            </form>
          ) : building ? (
            <div className={styles.progress}>
              <div className={styles.progressTop}><h2>Preparing your draft</h2><span>{completed} of {steps.length}</span></div>
              <progress value={completed} max={steps.length} aria-label="Draft progress" />
              <ol className={styles.steps}>
                {steps.map(([title, detail], index) => {
                  const complete = !!status?.stage[index];
                  const active = !complete && index === completed;
                  return <li key={title} data-state={complete ? "done" : active ? "active" : "waiting"} aria-current={active ? "step" : undefined}>
                    <span className={styles.stepIcon}>{complete ? <Icon type="check" /> : active ? <i className={styles.spinner} /> : index + 1}</span>
                    <div><strong>{title}</strong><p>{detail}</p></div>
                    <small>{complete ? "Done" : active ? "In progress" : "Pending"}</small>
                  </li>;
                })}
              </ol>
              <p className={styles.notice} role="status">{connectionError || "You can leave and come back to this step."}</p>
              {connectionError && <button className="btn btn-o btn-sm" type="button" onClick={() => setRetry((count) => count + 1)}>Check again</button>}
            </div>
          ) : (
            <div className={styles.ready}>
              <span className={styles.bigIcon} aria-hidden="true"><i className={styles.spinner} /></span>
              <h2>Checking your draft</h2>
              <p role="status">{connectionError || "Looking for the latest setup status."}</p>
              {connectionError && <button className="btn btn-o btn-sm" type="button" onClick={() => setRetry((count) => count + 1)}>Check again</button>}
            </div>
          )}
        </section>

        <aside className={styles.preview} aria-label="Booking page preview">
          <div className={styles.previewTop}><span>Booking page preview</span><span className={styles.previewBadge}>{live ? "Live" : "Draft"}</span></div>
          <div className={styles.previewCard}>
            <div className={styles.cover}>
              {cover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={cover} alt={photos[0]?.alt || ""} />
              ) : <div aria-hidden="true"><WillowArt color="#3e6753" height={175} /></div>}
            </div>
            <div className={styles.previewBody}>
              <h2>{name}</h2>
              <p>{[listing.town, listing.state].filter(Boolean).join(", ") || website || "Your property details"}</p>
              {listing.description && <p className={styles.excerpt}>{listing.description}</p>}
              <span className={styles.previewCta}>{listing.bookingUrl ? "Book now" : "Enquire about a stay"} <Icon type="arrow" /></span>
            </div>
          </div>
          {!live && <p className={styles.previewNote}>Your hotel appears in Stays after you publish.</p>}
        </aside>
      </div>
    </div>
  );
}
