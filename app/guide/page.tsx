import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { siteUrl } from "@/lib/blogCms";

export const metadata: Metadata = {
  title: "Studio guide: how to use every feature",
  description: "Step-by-step guide to the boutiquehotelscmo studio: connect your inbox, reply to enquiries, send proposals, write holiday emails, import guests, automate guest emails, reply to reviews and publish your free hotel page.",
  alternates: { canonical: `${siteUrl}/guide` },
};

type Section = { id: string; title: string; what: string; steps: string[]; shot?: [string, string]; shot2?: [string, string]; tip?: string; href?: string };

const SECTIONS: Section[] = [
  { id: "start", title: "Set up your hotel profile", href: "/settings",
    what: "Everything the studio writes uses this profile: your name, town, rooms, what guests love and how you like to sound.",
    steps: ["Open the account menu (your hotel's initial, top right) and choose Hotel profile.", "Fill in hotel name, town, rooms and what guests love. Pick a voice and who signs the emails.", "Add your mailing address (US law requires it in marketing email) and the reply-to email where guest replies should land.", "Open Answers for guest emails and add rooms, check-in times and policies. Inbox replies only use what you write here.", "Press Save profile. The preview on the right updates as you type."],
    shot: ["profile", "Hotel profile with a live email preview"], tip: "Leave a box empty if you don't want it mentioned. Replies never promise anything you haven't written." },
  { id: "dashboard", title: "Dashboard", href: "/dashboard",
    what: "Your starting point each day. It shows what needs you first: guests waiting for a reply, then the next email that's due.",
    steps: ["Read the top card: how many guests are waiting and what they could be worth. Press Open inbox to answer them.", "The dark card shows the next holiday email that's due. Press Write it now.", "The four numbers show your guest list, emails sent, drafts and review replies. Click any of them to open that page.", "Coming up lists the next holidays with the date to send each email."],
    shot: ["dashboard", "Dashboard with waiting guests and the next email due"] },
  { id: "inbox", title: "Inbox: find and answer enquiries", href: "/inbox",
    what: "Connect your reservations email and the studio lists every guest who asked about a stay, with what it could be worth. It reads only; nothing is sent unless you press Send or turn on an automation.",
    steps: ["Go to Inbox and choose your email provider. Gmail and Google Workspace need an app password (a 16-letter code from your Google account, not your normal password). Outlook and Microsoft 365 connect with a Microsoft sign-in.", "Set your average nightly rate so estimates are close to real.", "Press Connect and check inbox. The first check reads the last 30 days and takes up to a minute. After that it checks by itself every hour.", "What's waiting shows the total, guests who need a reply, quotes gone quiet and high-priority enquiries such as weddings and groups.", "Use the tabs: Needs attention (start here), Pipeline (every enquiry by stage), All enquiries and Results."],
    shot: ["inbox", "Inbox with what's waiting and the enquiry list"], tip: "Press Look back 90 days once to find older enquiries that slipped through." },
  { id: "reply", title: "Reply to a guest", href: "/inbox",
    what: "Open any enquiry and a reply is already drafted in your voice, using the guest's dates, rooms and your saved answers.",
    steps: ["Click a guest to open the enquiry. Their message is on the left, your draft on the right.", "Edit anything in the draft. Press Another version for a different wording.", "Press Send reply. It goes from your own address, in the guest's email thread.", "Set the Stage (New, Replied, Quoted, Confirmed, Lost) and the value, or mark it Not a booking so it leaves the list.", "Add notes for your team in the box below."],
    shot: ["inbox-reply", "An open enquiry with the reply drafted"], tip: "Always check price and availability before sending. Drafts never confirm a room on their own." },
  { id: "automations", title: "Inbox automations", href: "/inbox",
    what: "Optional helpers at the bottom of the Inbox page. Each one is off until you switch it on.",
    steps: ["Instant reply: new guests get a short reply from your address within the hour. It never promises a room, and you still answer them yourself.", "Follow-up: one friendly nudge when a guest goes quiet after your quote. Once per guest.", "Morning briefing: an email at the time you choose listing guests still waiting. Only sent on days someone is.", "Monthly results: on the 1st, last month's enquiries, bookings, reply time and reasons enquiries were lost."],
    tip: "Instant replies, follow-ups and the monthly report are part of Pro. The trial lets you try them." },
  { id: "proposals", title: "Proposals", href: "/inbox",
    what: "A priced offer the guest opens in their browser and accepts with one click.",
    steps: ["In an open enquiry, press Create proposal. Guest name, dates and rooms are filled in from their email.", "Choose the rooms, nights and price per night, and write a short message.", "Set how long the offer is held, then send it. The guest gets a link to a page with an Accept button.", "When the guest accepts, the enquiry moves to Confirmed, the stay is added and you get an email."],
    shot: ["proposal", "Proposal editor"] },
  { id: "emails", title: "Write and send an email", href: "/campaigns/new",
    what: "Holiday and seasonal emails to your past guests, written for your hotel and designed in your colors.",
    steps: ["Press + New email (or Write it now on the dashboard).", "Write tab: choose the occasion, who it goes to, your offer and the voice. Pick one of the subject lines.", "Design tab: choose a layout and font. Text tab: edit any word.", "Send tab: send to your guests now or schedule it. You can also Save draft or Copy HTML for Mailchimp, Klaviyo or Brevo.", "The pill at the top (for example 3/5 ready) shows what's still missing before you send."],
    shot: ["new-email", "Writing a holiday email with the live preview"] },
  { id: "designs", title: "Designs", href: "/templates",
    what: "30 hotel email designs. Each one uses your hotel name, address and photos.",
    steps: ["Open Designs and filter by Holiday, Seasonal, Offers, Welcome or Newsletter.", "Click a design to preview it on desktop or mobile.", "Change the font and add your own photo on the right.", "Press Use this design to start an email with it."],
    shot: ["designs", "Choosing a design"] },
  { id: "calendar", title: "Holiday calendar", href: "/calendar",
    what: "Every US holiday worth an email, with the day to send so guests have time to plan.",
    steps: ["Open Calendar & dates from the account menu or Calendar on the dashboard.", "Send now means it's time to send. Send by shows the last good day.", "Press Write email on any date to start that email.", "Add your own dates, such as an anniversary or a local festival, with + Add your own date."],
    shot: ["calendar", "Holiday calendar with send dates"] },
  { id: "guests", title: "Guest list", href: "/guests",
    what: "The people your emails go to. Only add guests who stayed with you or signed up.",
    steps: ["Paste guests, one per line, as an email or Name, email. Or press Upload CSV with the file your booking system exports.", "Choose a tag before adding: Past guest, Booked, VIP, Repeat, Came via OTA or Newsletter.", "Change a guest's tag from the list, search by name or email, or delete a guest.", "Copy emails or Download CSV any time."],
    shot: ["guests", "Guest list with tags"], tip: "Every email includes an unsubscribe link and your address, as US law requires." },
  { id: "journey", title: "Automatic guest emails", href: "/campaigns/journey",
    what: "Three emails around every confirmed stay: a welcome before arrival, a thank-you with a review request after check-out, and an invitation to come back.",
    steps: ["Go to Campaigns, then the Automatic guest emails tab.", "Switch each email on, choose when it goes out and press Edit email to change the words.", "Press Save automatic emails.", "Stays come in by themselves when you mark an enquiry Confirmed or a guest accepts a proposal. Add other bookings with + Add a stay."],
    shot: ["journey", "Automatic guest emails"] },
  { id: "reviews", title: "Review replies", href: "/reviews",
    what: "A personal reply to every Google, Tripadvisor, Booking.com or Expedia review, signed by you.",
    steps: ["Pick where the review is, add the guest's name and stars.", "Paste the review. If you fixed something they mentioned, add it under What did you change.", "Press Write reply, edit anything, then copy it and post it under the review.", "Your reviews keeps every reply so you can see which ones are still To post."],
    shot: ["reviews", "Writing a review reply"] },
  { id: "hotel-page", title: "Free hotel page on Stays", href: "/hotel-page",
    what: "A page for your hotel on boutiquehotelscmo.com/stays that travelers find on Google. Enquiries go to your Inbox. It's free on every plan, with no booking fees.",
    steps: ["Open Hotel page in the top menu.", "Add photos, a short story about your hotel and its amenities.", "Watch the strength meter: more detail helps the page rank.", "Press Publish. Your page goes live at boutiquehotelscmo.com/stays/hotel/your-hotel."] },
  { id: "billing", title: "Plan and billing", href: "/billing",
    what: "Your plan, how long the trial has left, and your payments.",
    steps: ["Open Plan & billing from the account menu.", "During the trial, choose Essential or Pro. Checkout is handled securely by Dodo Payments.", "On a paid plan, press Manage billing for invoices, your card or cancelling."],
    shot: ["billing", "Plan and billing"] },
];

const schema = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "TechArticle", headline: "boutiquehotelscmo studio guide", description: metadata.description, url: `${siteUrl}/guide`, author: { "@type": "Organization", name: "boutiquehotelscmo" }, publisher: { "@type": "Organization", name: "boutiquehotelscmo" }, about: "Hotel direct booking and guest email software", image: `${siteUrl}/guide/inbox.webp` },
    { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: siteUrl }, { "@type": "ListItem", position: 2, name: "Studio guide", item: `${siteUrl}/guide` }] },
  ],
};

function Shot({ src, alt }: { src: string; alt: string }) {
  return (
    <figure style={{ margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ borderRadius: 16, overflow: "hidden", border: "1px solid var(--line)", background: "#fff", boxShadow: "0 24px 48px -32px rgba(0,31,31,.45)" }}>
        <div aria-hidden style={{ display: "flex", gap: 6, padding: "9px 12px", borderBottom: "1px solid var(--line)", background: "#faf9f6" }}>{["#e7e3da", "#e7e3da", "#e7e3da"].map((c, i) => <span key={i} style={{ width: 9, height: 9, borderRadius: "50%", background: c }} />)}</div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/guide/${src}.webp`} alt={alt} width={1440} height={900} loading="lazy" decoding="async" style={{ display: "block", width: "100%", height: "auto" }} />
      </div>
      <figcaption className="muted" style={{ fontSize: 13 }}>{alt}</figcaption>
    </figure>
  );
}

export default function GuidePage() {
  return (
    <>
      <SiteHeader />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <main className="container" style={{ padding: "56px 24px 104px" }}>
        <header style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 760, marginBottom: 48 }}>
          <span className="label">Studio guide</span>
          <h1 className="h1" style={{ fontSize: "clamp(40px,5vw,64px)" }}>How to use the studio</h1>
          <p className="lead">Every feature, step by step, with screenshots. Start with your hotel profile, then connect your inbox.</p>
        </header>
        <div className="guide-grid">
          <nav aria-label="Guide sections" className="guide-toc">
            <span className="label" style={{ marginBottom: 6 }}>On this page</span>
            {SECTIONS.map((s, i) => <a key={s.id} href={`#${s.id}`}><span className="muted" style={{ fontVariantNumeric: "tabular-nums", width: 22, display: "inline-block" }}>{String(i + 1).padStart(2, "0")}</span>{s.title}</a>)}
            <Link href="/contact" className="btn btn-o btn-sm" style={{ marginTop: 14, alignSelf: "flex-start" }}>Still stuck? Contact us</Link>
          </nav>
          <div style={{ display: "flex", flexDirection: "column", gap: 72, minWidth: 0 }}>
            {SECTIONS.map((s, i) => (
              <section key={s.id} id={s.id} style={{ scrollMarginTop: 100, display: "flex", flexDirection: "column", gap: 18 }}>
                <span className="label">{String(i + 1).padStart(2, "0")}</span>
                <h2 className="h2" style={{ fontSize: "clamp(28px,3vw,38px)" }}>{s.title}</h2>
                <p style={{ fontSize: 18, lineHeight: 1.55, color: "var(--slate)", maxWidth: 720, margin: 0 }}>{s.what}</p>
                <ol className="guide-steps">{s.steps.map((t) => <li key={t}>{t}</li>)}</ol>
                {s.tip && <p style={{ margin: 0, display: "flex", gap: 10, alignItems: "flex-start", background: "#fff", border: "1px solid var(--line)", borderRadius: 14, padding: "12px 16px", fontSize: 15, maxWidth: 720 }}><b style={{ fontWeight: 600, color: "var(--forest)", flex: "none" }}>Tip</b><span>{s.tip}</span></p>}
                {s.shot && <Shot src={s.shot[0]} alt={s.shot[1]} />}
                {s.href && <Link href={s.href} className="btn btn-o btn-sm" style={{ alignSelf: "flex-start" }}>Open in the studio →</Link>}
              </section>
            ))}
            <section style={{ background: "var(--ink)", color: "#fff", borderRadius: 28, padding: "clamp(28px,4vw,48px)", display: "flex", flexWrap: "wrap", gap: 20, alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ display: "flex", flexDirection: "column", gap: 8 }}><b style={{ fontSize: 28, fontWeight: 500 }}>Need a hand?</b><span style={{ color: "#b9cbc9" }}>Send us a message and a real person will reply.</span></span>
              <Link href="/contact" className="btn btn-meadow">Contact us</Link>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
