import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { siteUrl } from "@/lib/blogCms";
import { GuideToc } from "./GuideToc";

export const metadata: Metadata = {
  title: "Studio guide: how to use every feature",
  description: "Step-by-step guide to the boutiquehotelscmo studio: sign up, publish your free hotel page, see events near you, answer enquiries, send offers, write holiday emails, import guests, automate guest emails and reply to reviews.",
  alternates: { canonical: `${siteUrl}/guide` },
};

type Section = { id: string; title: string; what: string; steps: string[]; shot?: [string, string]; shot2?: [string, string]; tip?: string; href?: string };

const SECTIONS: Section[] = [
  { id: "start", title: "Start your free pilot", href: "/signup",
    what: "Signing up takes about five minutes. The pilot lasts 30 days, includes every feature and needs no card.",
    steps: ["Go to Start free trial. Continue with Google, or enter your work email and a password.", "Confirm your email with the 6-digit code we send. This keeps your pilot and your guests' data yours.", "Add your hotel's name and website. Both are needed: we read your website to build everything else.", "Watch the setup screen. It reads your website, writes your hotel page and checks your photos, ticking each step as it really finishes.", "If a step needs you, such as adding photos, it opens just that page. Press Back to setup when you're done. Once everything is ready you go to your dashboard on your own."],
    shot: ["signup", "Signing up: three short steps"], tip: "Use your hotel's own email address. Free webmail is fine too, but throwaway addresses are blocked." },
  { id: "dashboard", title: "Dashboard", href: "/dashboard",
    what: "Your starting point each day: what needs you first, how your page is doing and what's coming up.",
    steps: ["The top row shows events near you, booking clicks, clicks from event pages, guests on file and unanswered enquiries. Click any number for the detail.", "Booking clicks charts travellers sent to your booking engine over 6 or 12 months.", "Setup lists what's left to do, with a button for the next step.", "Demand nearby lists the next events near your hotel. Coming up shows the next holidays and the day to send each email.", "Press New email, or N on your keyboard, to write an email from anywhere on the dashboard."],
    shot: ["dashboard", "Dashboard with events, clicks and setup"] },
  { id: "hotel-page", title: "Your free hotel page", href: "/hotel-page",
    what: "A page for your hotel on boutiquehotelscmo.com/stays that travellers find on Google. Book direct sends them to your own booking engine. It's free on every plan, with no booking fees.",
    steps: ["Open Hotel page in the menu. We wrote the first version from your website when you signed up.", "Check the basics, tagline and description. Edit anything that isn't right.", "Add at least 3 photos. Your page checklist on the right shows what's still missing: photos, 200+ words, booking link, amenities and FAQs.", "Changes save on their own. Press View page to see it as travellers do, or Copy link to share it."],
    shot: ["hotel-page", "Editing your hotel page"], tip: "The more real detail you add, the better the page ranks. Write only what's true today." },
  { id: "events", title: "Events near you", href: "/events",
    what: "Concerts, games, shows and festivals near your hotel, checked every day. Each event gets its own page listing hotels nearby, with yours on it.",
    steps: ["Open Events. Filter by Sports, Music, Arts & theatre or Holidays, or search by event or venue.", "Switch between Calendar and List. Click a day to see what's on.", "Press Write email to send guests an email about that event, or Event page to see the public page.", "Use Copy link to share an event page on social media or in your own emails."],
    shot: ["events", "Events near your hotel"], tip: "On Pro, your hotel is shown first on the event pages near you. The free pilot includes this too." },
  { id: "calendar", title: "Holidays and your own dates", href: "/calendar",
    what: "The holidays worth an email in your hotel's country, each with the day to send so guests have time to plan.",
    steps: ["Open Holidays & dates. Send now means it's time; Send by shows the last good day.", "Press Write email on any date to start that email.", "Open a date's options to change how many days before it goes out, or to hide a holiday you don't market.", "Press Add your own date for anniversaries, local festivals or a harvest weekend. Set them to repeat every year."],
    shot: ["calendar", "Holidays and your own dates"], tip: "The holidays follow your hotel's country. Add local festivals yourself; they show here and on the dashboard." },
  { id: "inbox", title: "Inbox: find and answer enquiries", href: "/inbox",
    what: "Connect your reservations email and every guest who asked about a stay is listed, with what it could be worth. We only read; nothing is sent unless you press Send or turn on an automation.",
    steps: ["Open Inbox and choose your provider. Gmail or Google Workspace connects with an app password (Create one shows you how). Outlook or Microsoft 365 connects with Sign in with Microsoft.", "Add your average nightly rate so the values are close to real, and choose how far back to look: 30, 60 or 90 days.", "Press Connect inbox. After the first check, new enquiries appear on their own.", "The top row shows the value waiting, guests who need a reply, quotes gone quiet and high-priority enquiries such as weddings and groups.", "Use the tabs: To reply (start here), Pipeline (every enquiry by stage), All and Results."],
    shot: ["inbox", "Guest enquiries with what's waiting"], tip: "Press Look back 90 days once to find older enquiries that slipped through." },
  { id: "reply", title: "Reply to a guest", href: "/inbox",
    what: "Open any enquiry and a reply is already drafted in your voice, using the guest's dates, your rooms and your policies.",
    steps: ["Click a guest. Their message and the details we found (rooms, guests, nights, dates) are on the left, your draft on the right.", "Edit anything in the draft, then press Send. It goes from your own address, in the guest's email thread.", "Press Create a proposal for a priced offer the guest accepts in one click. When they accept, the enquiry moves to Confirmed and you get an email.", "Set the Stage (New, Replied, Quoted, Confirmed, Lost), or press Mark as handled or Not a booking.", "Add notes for your team in the box below. Guests never see them."],
    shot: ["inbox-reply", "An open enquiry with the reply drafted"], tip: "Check price and availability before sending. Drafts never confirm a room on their own." },
  { id: "automations", title: "Inbox automations", href: "/inbox",
    what: "Optional helpers under Automations on the Inbox page. Each one is off until you switch it on.",
    steps: ["Instant reply: new guests hear back from your address within the hour. It never promises a room or a price, and you still answer them yourself.", "Follow up quiet quotes: one friendly nudge when a guest goes quiet after your quote. Once per guest.", "Morning briefing: an email listing guests still waiting, only on days someone is.", "Monthly results: on the 1st, last month's enquiries, bookings and reply time."],
    tip: "Instant replies, follow-ups, the morning briefing and the monthly results are part of Pro. The 30-day pilot includes everything." },
  { id: "setup", title: "Hotel setup: rooms, rates and policies", href: "/settings",
    what: "Replies and offers use only what's saved here, so nothing is guessed.",
    steps: ["Open Hotel setup in the menu.", "Rooms and rates: choose your currency, then press Find my rooms to read them from your website, or add each room type with who it sleeps and its lowest nightly price.", "Booking link: paste your booking engine or reservations page and press Test. Emails can't be sent without it.", "Policies: fill in check-in, check-out, cancellation, parking, pets, breakfast and events. An empty box is never mentioned."],
    shot: ["setup", "Rooms, rates and policies"] },
  { id: "template", title: "Email template", href: "/email-template",
    what: "Who your emails come from, the footer and your colour. Every email uses these.",
    steps: ["Open Email template. Fill in your hotel name, town, who signs the emails and their role.", "Add the reply-to email where guest replies and a copy of every send should land.", "Add your mailing address and website for the footer. Anti-spam laws ask for a real address in marketing email.", "Write what guests love, separated by commas. We use your words when we write.", "Pick your brand colour. The preview on the right updates as you type."],
    shot: ["email-template", "Email template with a live preview"], tip: "Press Send in any email and we deliver it in your hotel's name. You can also send through your own Brevo account." },
  { id: "emails", title: "Write and send an email", href: "/campaigns/new",
    what: "Holiday, event and offer emails to your past guests, written for your hotel and designed in your colours.",
    steps: ["Press New email, or Write email next to any holiday or event.", "Write: choose the occasion, who it's written for, your offer and the voice. Pick one of the subject lines.", "Design: choose a layout and font. Text: change any word.", "Send: send to your guests now or schedule it. You can also Save draft or Copy HTML for Mailchimp, Klaviyo or Brevo.", "The pill at the top (for example 3/5 ready) shows what's still missing before you can send."],
    shot: ["new-email", "Writing an email with the live preview"] },
  { id: "designs", title: "Designs", href: "/templates",
    what: "30 hotel email designs. Each one uses your hotel name, address, colour and photos.",
    steps: ["Open Emails, then Designs. Filter by Holiday, Seasonal, Offers, Welcome or Newsletter.", "Click a design to preview it on desktop or phone, and try its fonts.", "Choose a design to make it the one every new email starts from."],
    shot: ["designs", "Choosing a design"] },
  { id: "guests", title: "Guests", href: "/guests",
    what: "The people your emails go to. Only add guests who stayed with you or asked to hear from you.",
    steps: ["Paste guests, one per line, as an email or Name, email. Or press Upload CSV with the file your booking system exports. You check them before they're added.", "Give each guest a tag: Past guest, Repeat, VIP, Came via OTA or Newsletter.", "Filter by tag, search by name or email, change a tag or remove a guest.", "Press Copy all emails or Download CSV any time."],
    shot: ["guests", "Guest list with tags"], tip: "Every email includes an unsubscribe link and your address, and unsubscribes are removed automatically." },
  { id: "journey", title: "Automatic guest emails", href: "/campaigns/journey",
    what: "Three emails around every stay: a welcome before arrival, a thank-you with a review request after check-out, and an invitation to come back.",
    steps: ["Open Emails, then Automatic guest emails.", "Switch each email on, choose when it goes out and press Edit email to change the words. Changes save on their own.", "Stays come in by themselves when you mark an enquiry Confirmed or a guest accepts a proposal. Add other bookings with + Add a stay.", "Pause or remove a stay any time. Each email goes out once, on its day."],
    shot: ["journey", "Automatic guest emails and upcoming stays"] },
  { id: "reviews", title: "Review replies", href: "/reviews",
    what: "A personal reply to every Google, Tripadvisor, Booking.com or Expedia review, signed by you.",
    steps: ["Pick where the review is, add the guest's name and stars, and paste the review.", "If you fixed something they mentioned, add it under What did you change. Only add what you really did.", "Press Write reply. Press Another version for different wording, or edit it yourself.", "Press Copy & open, paste the reply under the review, then Mark as posted. Your reviews shows which ones are still to post."],
    shot: ["reviews", "Writing a review reply"] },
  { id: "billing", title: "Plan and billing", href: "/billing",
    what: "Your plan, how many pilot days are left, and your payments.",
    steps: ["Open Plan & billing in the menu.", "During the pilot, compare Essential and Pro and choose one. Checkout is handled securely by Dodo Payments.", "On a paid plan, press Manage billing for invoices, your card, changing plan or cancelling."],
    shot: ["billing", "Plan and billing"], tip: "Prices are in USD. Plans are month to month: no setup fee, no booking commission." },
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
      <div style={{ borderRadius: 14, overflow: "hidden", border: "1px solid var(--line)", background: "#fff", boxShadow: "0 20px 40px -30px rgba(0,31,31,.45)" }}>
        <div aria-hidden style={{ display: "flex", gap: 6, padding: "9px 12px", borderBottom: "1px solid var(--line)", background: "#faf9f6" }}>{["#e7e3da", "#e7e3da", "#e7e3da"].map((c, i) => <span key={i} style={{ width: 9, height: 9, borderRadius: "50%", background: c }} />)}</div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/guide/${src}.webp`} alt={alt} width={1440} height={900} loading="lazy" decoding="async" style={{ display: "block", width: "100%", height: "auto" }} />
      </div>
      <figcaption className="muted" style={{ fontSize: 13, textAlign: "center" }}>{alt}</figcaption>
    </figure>
  );
}

export default function GuidePage() {
  return (
    <>
      <SiteHeader />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <main className="container" style={{ padding: "56px 24px 104px", maxWidth: 1160, margin: "0 auto" }}>
        <header className="guide-head">
          <span className="label">Studio guide</span>
          <h1 style={{ fontSize: "clamp(36px,4.4vw,52px)", lineHeight: 1.05, letterSpacing: "-0.03em", fontWeight: 652, margin: 0 }}>How to use the studio</h1>
          <p className="lead" style={{ margin: 0 }}>Every feature, step by step, with screenshots of a sample hotel. Start with signing up, then connect your inbox.</p>
        </header>
        <div className="guide-grid">
          <GuideToc items={SECTIONS.map(({ id, title }) => ({ id, title }))} />
          <div className="guide-body">
            {SECTIONS.map((s, i) => (
              <section key={s.id} id={s.id} className="guide-sec">
                <h2 className="guide-h2"><span className="guide-num">{String(i + 1).padStart(2, "0")}</span>{s.title}</h2>
                <p className="guide-what">{s.what}</p>
                <ol className="guide-steps">{s.steps.map((t) => <li key={t}>{t}</li>)}</ol>
                {s.tip && <p className="guide-tip"><b>Tip</b><span>{s.tip}</span></p>}
                {s.shot && <Shot src={s.shot[0]} alt={s.shot[1]} />}
                {s.href && <Link href={s.href} className="btn btn-o btn-sm" style={{ alignSelf: "flex-start" }}>Open in the studio →</Link>}
              </section>
            ))}
            <section style={{ background: "var(--ink)", color: "#fff", borderRadius: 24, padding: "clamp(26px,3.5vw,40px)", display: "flex", flexWrap: "wrap", gap: 20, alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ display: "flex", flexDirection: "column", gap: 6 }}><b style={{ fontFamily: "var(--display)", fontSize: 24, fontWeight: 652, letterSpacing: "-.02em" }}>Need a hand?</b><span style={{ color: "#b9cbc9" }}>Send us a message and a real person will reply.</span></span>
              <Link href="/contact" className="btn btn-meadow">Contact us</Link>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
