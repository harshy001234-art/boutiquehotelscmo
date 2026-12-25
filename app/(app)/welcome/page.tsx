"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { leaveSetupFocus } from "@/lib/setupFocus";
import { eventLocationKey, type SetupStatus } from "@/lib/setupStatus";
import { shrinkHotelPhoto } from "@/lib/shrinkHotelPhoto";
import { COLLECTIONS, COUNTRIES, STATES, photoUrl, publishProblems, type Listing } from "@/lib/stays";
import { useUiFlags } from "@/lib/ui";
import { forgetDemand } from "@/lib/useDemand";
import { HotelBuild } from "./HotelBuild";
import { PhotoRequirement } from "@/components/PhotoRequirement";
import { useSetupPlayback } from "./useSetupPlayback";
import styles from "./setup.module.css";

const destinations = new Set(["/dashboard", "/inbox", "/hotel-page", "/campaigns/journey", "/settings", "/billing?start=essential", "/billing?start=pro"]);

function Icon({ type }: { type: "arrow" | "upload" }) {
  const paths = {
    arrow: "M4 12h15m-6-6 6 6-6 6",
    upload: "M12 16V4m-4 4 4-4 4 4M5 16v4h14v-4",
  };
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[type]} /></svg>;
}

export default function Welcome() {
  const router = useRouter();
  const { user, getToken, demo, needsVerification } = useAuth();
  const { profile, ready: profileReady } = useProfile(user?.uid);
  const ui = useUiFlags(user?.uid);
  const [status, setStatus] = useState<SetupStatus>();
  const [draft, setDraft] = useState<Partial<Listing>>();
  const [connectionError, setConnectionError] = useState("");
  const [actionError, setActionError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState("");
  const [retry, setRetry] = useState(0);
  const [launchError, setLaunchError] = useState(false);
  const [showPublishRequirements, setShowPublishRequirements] = useState(false);
  const actionInFlight = useRef(false);
  const navigating = useRef(false);
  const publishRequirementsRef = useRef<HTMLElement>(null);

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
    let eventRequested = false;
    const poll = async () => {
      try {
        const next = await api<SetupStatus>("setup-status");
        if (cancelled) return;
        setStatus(next);
        setConnectionError("");
        if (next.phase === "review" || next.phase === "live") {
          setDraft((current) => next.phase === "live" ? next.listing : current ?? next.listing);
          if (next.events.state === "idle" && !eventRequested) {
            await api("setup-events");
            eventRequested = true;
          }
          if (next.events.state !== "idle" && next.events.state !== "searching") return;
        }
        if (next.phase === "idle" && !startRequested) {
          const result = await api<{ started: boolean }>("setup-build");
          if (result.started && !cancelled) setStatus({ ...next, phase: "building" });
          startRequested = true;
        }
        if (!cancelled) timer = setTimeout(poll, next.phase === "idle" ? 400 : 1100);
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
  const live = status?.phase === "live";
  const playback = useSetupPlayback(status);
  const eventsPending = status?.events.state === "idle" || status?.events.state === "searching";
  const eventUnavailable = status?.events.state === "unavailable";
  const done = demo || live;
  const review = status?.phase === "review" && !!draft && !done;
  const missing = publishProblems(listing);
  const reviewError = actionError && actionError !== missing[0] ? actionError : "";
  const set = (patch: Partial<Listing>) => setDraft((current) => ({ ...current, ...patch }));
  const country = listing.country || "US";
  const publishItems = [
    { key: "name", label: "Hotel name", done: !!listing.name?.trim(), target: "setup-hotel-name", hint: "Add the name guests know your property by." },
    { key: "town", label: "Town or city", done: !!listing.town?.trim(), target: "setup-town", hint: "Add the town or city where the hotel is located." },
    { key: "region", label: country === "US" ? "State" : "Country", done: country === "US" ? !!listing.state : COUNTRIES.some(([code]) => code === country), target: country === "US" ? "setup-state" : "setup-country", hint: country === "US" ? "Choose the state where the hotel is located." : "Choose the hotel’s country." },
    { key: "description", label: "Hotel description", done: (listing.description || "").trim().length >= 200, target: "setup-description", hint: `${(listing.description || "").trim().length} of 200 characters. Add a little more about the rooms and stay.` },
    { key: "photos", label: "Property photos", done: photos.length >= 3, target: "setup-photos", hint: `${photos.length} of 3 photos added.` },
    { key: "kind", label: "Kind of stay", done: !!listing.collections?.length, target: "setup-kind", hint: "Choose at least one option that describes the property." },
  ];
  const missingItems = publishItems.filter((item) => !item.done);
  const isPublishMissing = (key: string) => showPublishRequirements && missingItems.some((item) => item.key === key);

  function focusPublishField(id: string) {
    const section = document.getElementById(id);
    if (!section) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    const target = id === "setup-photos"
      ? section.querySelector<HTMLElement>('input[type="file"]')
      : section.matches("input,textarea,select,button") ? section : section.querySelector<HTMLElement>("input:not([type=file]),textarea,select,button:not([disabled]),input[type=file]");
    target?.focus({ preventScroll: true });
  }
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
      setActionError("");
      setShowPublishRequirements(true);
      requestAnimationFrame(() => publishRequirementsRef.current?.focus({ preventScroll: true }));
      return;
    }
    setShowPublishRequirements(false);
    await run("Publishing…", async () => {
      try {
        const saved = await saveDraft();
        const result = await api<{ slug: string; published: boolean }>("publish", { on: true });
        const published = { ...saved, ...result };
        setDraft(published);
        setStatus((current) => current && {
          ...current, phase: "live", listing: published,
          events: eventLocationKey(published) === eventLocationKey(current.listing) ? current.events : { state: "idle", count: 0, sample: [] },
        });
      } catch (error) {
        const current = await api<SetupStatus>("setup-status").catch(() => null);
        if (current?.phase !== "live") throw error;
        setDraft(current.listing);
        setStatus(current);
      }
      setRetry((count) => count + 1);
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  }

  function retryEvents() {
    void run("Retrying event search…", async () => {
      const result = await api<{ started: boolean }>("setup-events", { retry: true });
      if (result.started) setStatus((current) => current && { ...current, events: { state: "searching", count: 0, sample: [] } });
      setRetry((count) => count + 1);
    });
  }

  function finish() {
    if (navigating.current) return;
    void run("Opening your studio…", async () => {
      setLaunchError(false);
      try {
        await ui.set({ welcomeDone: true });
      } catch {
        setLaunchError(true);
        throw new Error("Your draft is saved. Try opening your studio again.");
      }
      forgetDemand();
      navigating.current = true;
      const next = profile?.onboarding?.next || "/dashboard";
      router.replace(destinations.has(next) ? next : "/dashboard");
    });
  }

  const openStudio = useEffectEvent(finish);
  const destination = profile?.onboarding?.next || "/dashboard";
  useEffect(() => {
    if (!done || playback.visible || eventsPending || eventUnavailable || !profileReady || !ui.ready || busy || launchError || navigating.current) return;
    router.prefetch(destinations.has(destination) ? destination : "/dashboard");
    const timer = setTimeout(openStudio, 0);
    return () => clearTimeout(timer);
  }, [done, playback.visible, eventsPending, eventUnavailable, profileReady, ui.ready, busy, launchError, destination, router]);

  const showReview = review && !playback.visible && !eventsPending;
  const ready = done && !playback.visible && !eventsPending;
  return (
    <HotelBuild status={status} listing={listing} name={name} website={website} error={connectionError}
      step={playback.step} checked={playback.checked} ready={ready} needsAction={ready && (eventUnavailable || launchError)}
      retry={() => setRetry((count) => count + 1)}
      footer={showReview ? (
        <div className={styles.workspaceFooter}><a className="btn btn-sm" href="#setup-review">Review details <Icon type="arrow" /></a></div>
      ) : ready ? (
        <div className={styles.workspaceFooter}>
          {eventUnavailable ? <p>We couldn’t finish checking nearby listings. Try again or continue to your studio.</p> : !launchError && <p role="status">Taking you to your studio…</p>}
          <div className={styles.actions}>
            {eventUnavailable && <button type="button" className="btn btn-sm" onClick={retryEvents} disabled={!!busy}>Retry event search</button>}
            {(launchError || eventUnavailable) && <button type="button" className="btn btn-o btn-sm" onClick={finish} disabled={!!busy || !ui.ready}>Continue to studio <Icon type="arrow" /></button>}
            {live && listing.slug && eventUnavailable && <Link className="btn btn-o btn-sm" href={"/stays/hotel/" + listing.slug} target="_blank" rel="noopener">View live page</Link>}
          </div>
          {actionError && <p className={styles.error} role="alert">{actionError}</p>}
        </div>
      ) : undefined}
      review={showReview ? (
            <form className={styles.form} onSubmit={publish}>
              <div>
                <h2>Review your draft</h2>
                <p>{status?.interrupted ? "The import stopped early. Any details it saved are here, and you can fill in the rest." : status?.readSite === false ? "We couldn’t read your site. Add the details you’d like guests to see." : status?.draftedWithAi ? "Your AI-written draft is based on your website. Check it for accuracy before publishing." : "Check these details before they go live."}</p>
              </div>

              <fieldset disabled={!!busy} className={styles.fields}>
                <legend>Property details</legend>
                <label id="setup-hotel-name" className={isPublishMissing("name") ? styles.missingField : undefined}>Hotel name<input aria-invalid={isPublishMissing("name")} className={`input ${isPublishMissing("name") ? styles.missingInput : ""}`} value={listing.name || ""} maxLength={120} onChange={(e) => set({ name: e.target.value })} /></label>
                <div className={styles.columns}>
                  <label id="setup-town" className={isPublishMissing("town") ? styles.missingField : undefined}>Town or city<input aria-invalid={isPublishMissing("town")} className={`input ${isPublishMissing("town") ? styles.missingInput : ""}`} value={listing.town || ""} maxLength={80} onChange={(e) => set({ town: e.target.value })} /></label>
                  <label id="setup-country" className={isPublishMissing("region") ? styles.missingField : undefined}>Country<select aria-invalid={isPublishMissing("region")} className={`input ${isPublishMissing("region") ? styles.missingInput : ""}`} value={listing.country || "US"} onChange={(e) => set({ country: e.target.value, state: "" })}>{COUNTRIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                  {(!listing.country || listing.country === "US") && <label id="setup-state" className={isPublishMissing("region") ? styles.missingField : undefined}>State<select aria-invalid={isPublishMissing("region")} className={`input ${isPublishMissing("region") ? styles.missingInput : ""}`} value={listing.state || ""} onChange={(e) => set({ state: e.target.value })}><option value="">Select a state</option>{STATES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
                </div>
                <label>Street address <small>Optional</small><input className="input" autoComplete="street-address" value={listing.address || ""} maxLength={200} onChange={(e) => set({ address: e.target.value })} /></label>
                <label id="setup-description" className={isPublishMissing("description") ? styles.missingField : undefined}>Hotel description<textarea aria-invalid={isPublishMissing("description")} className={`input ${isPublishMissing("description") ? styles.missingInput : ""}`} rows={5} maxLength={6000} value={listing.description || ""} onChange={(e) => set({ description: e.target.value })} placeholder="Tell guests about your rooms, location and what makes a stay here special." /><small>{(listing.description || "").trim().length} characters · minimum 200</small></label>
                <label>Direct booking link <small>Optional</small><input className="input" inputMode="url" placeholder="https://…" value={listing.bookingUrl || ""} maxLength={400} onChange={(e) => set({ bookingUrl: e.target.value })} /></label>
              </fieldset>

              <fieldset id="setup-kind" disabled={!!busy} className={`${styles.fields} ${isPublishMissing("kind") ? styles.missingGroup : ""}`}>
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

              <fieldset id="setup-photos" disabled={!!busy} className={`${styles.fields} ${isPublishMissing("photos") ? styles.missingGroup : ""}`}>
                <legend>Property photos</legend>
                <PhotoRequirement count={photos.length} />
                <p>Use photos you have permission to publish.</p>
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
                {showPublishRequirements && missingItems.length > 0 && <section ref={publishRequirementsRef} tabIndex={-1} className={styles.publishChecklist} aria-labelledby="publish-requirements-title" aria-live="assertive">
                  <div className={styles.publishChecklistHead}>
                    <h3 id="publish-requirements-title">Complete these details to publish</h3>
                    <span>{missingItems.length} required</span>
                  </div>
                  <p>Fill in the required details below, then select Publish hotel page again.</p>
                  <ul>{missingItems.map((item) => <li key={item.key}>
                    <button type="button" disabled={!!busy} onClick={() => focusPublishField(item.target)}>
                      <span className={styles.publishDot} aria-hidden="true" />
                      <span><b>{item.label}</b><small>{item.hint}</small></span>
                      <span className={styles.publishAction}>Go to field</span>
                    </button>
                  </li>)}</ul>
                </section>}
                <div className={styles.actions}>
                  <button type="submit" className="btn" disabled={!!busy}>Publish hotel page <Icon type="arrow" /></button>
                  <button type="button" className="btn btn-o" disabled={!!busy} onClick={() => void run("Saving draft…", async () => { await saveDraft(); setFeedback("Draft saved."); })}>Save draft</button>
                </div>
                {(busy || feedback) && <p className={styles.notice} role="status">{busy || feedback}</p>}
                {reviewError && <p className={styles.error} role="alert">{reviewError}</p>}
              </div>
            </form>
      ) : undefined}
    />
  );
}

