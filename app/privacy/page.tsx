import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/LegalPage";
import { siteUrl } from "@/lib/blogCms";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How boutiquehotelscmo collects, uses and protects information about hotels and their guests.",
  alternates: { canonical: `${siteUrl}/privacy` },
};

const sections: LegalSection[] = [
  { h: "Who we are", p: [
    "boutiquehotelscmo (“we”, “us”) runs boutiquehotelscmo.com, a marketing studio that helps boutique and independent hotels write, design and send emails to their guests and reply to online reviews.",
    "This policy explains what information we collect, why, and the choices you have. It covers two groups of people: hotels that sign up for an account, and the hotel guests whose details a hotel adds to its account.",
  ] },
  { h: "Information we collect", p: [
    "From hotels using the service:",
    ["Account details: your name, email address and sign-in method (email and password, an email link, or Google sign-in).", "Hotel profile: hotel name, town, mailing address, website, booking link, reply-to email, brand colour, the person who signs emails, and similar details you enter.", "Content you create: email drafts, designs, photos you upload, review replies, calendar dates and settings.", "Sending records: which emails were sent, when, to how many guests, and summary results such as deliveries, opens, clicks and unsubscribes."],
    "From hotel guests (added by a hotel):",
    ["Email address and, if the hotel provides it, name and a tag such as “Past guest”.", "Whether an email was delivered, opened or clicked, and whether the guest unsubscribed."],
    "Automatically when you visit the site: basic technical data such as browser type, pages requested and IP address, kept in server and delivery logs. We do not use advertising trackers.",
  ] },
  { h: "How we use information", p: [
    ["To provide the service: create your account, save your work, build and send your emails, and show your results.", "To deliver emails on your behalf, add the legally required unsubscribe link and your mailing address, and honour unsubscribes.", "To send you service messages, such as a copy of each email you send, sign-in links and important account notices.", "To keep the service secure, prevent abuse and spam, and fix problems.", "To improve the product, using aggregated information that does not identify individual guests."],
    "We do not sell personal information, and we do not use guest lists for our own marketing.",
  ] },
  { h: "Hotel guests’ information", p: [
    "When a hotel uploads its guest list, the hotel decides who to email and why. For that information we act on the hotel’s instructions, as its service provider.",
    "Hotels must only add guests who stayed with them or agreed to hear from them, and must not upload bought or scraped lists. Every marketing email we send includes an unsubscribe link, and unsubscribed guests are not emailed again.",
    "If you are a guest and want to stop receiving a hotel’s emails, use the unsubscribe link in any email, or contact the hotel directly. You can also email us and we will pass your request to the hotel.",
  ] },
  { h: "Travelers using Stays", p: [
    "When you send an enquiry from a hotel's page at boutiquehotelscmo.com/stays, we pass your name, email, dates, party size and message to that hotel so they can reply, and we email you a copy. The hotel handles your booking and its own privacy practices apply to it. We don't sell your details or send you marketing unless you ask.",
  ] },
  { h: "Connected inboxes", p: [
    "If you connect your hotel’s mailbox in Inbox, you give us the email address, mail server and a password or app password, or, for Gmail, Google Workspace, Outlook and Microsoft 365, you sign in with Google or Microsoft and we receive an access token instead of a password. These are stored encrypted and used only to read your inbox and sent mail when you press Check inbox, when Inbox refreshes (about once an hour), and to send a reply when you press Send or turn on an automation.",
    "From each check we keep only the booking enquiries we find: the guest’s name and email address, the subject, dates, room and guest counts, an estimated value, a short excerpt of their latest message, and the status. We do not store your mailbox. You can disconnect at any time, which deletes the stored password or token.",
    "The optional on-device AI runs entirely in your browser. The text it rewrites is not sent to us or to any AI provider.",
  ] },
  { h: "Google user data", p: [
    "Gmail and Google Workspace mailboxes connect by forwarding: you set Gmail to forward a copy of incoming mail to a private address of ours. We check each forwarded email once, keep only guest booking enquiries, and discard everything else without storing it.", "If you choose Allow sending, we ask Google for one permission only: to send email as you (gmail.send). We cannot read your mailbox with it. We send email only when you press Send or turn on an automation such as instant replies.",
    "We keep only the enquiry details listed above, not your mailbox. We do not use Google user data for advertising, do not sell it, do not use it to train AI models, and do not let people read it except with your permission for support, for security, or when the law requires it.",
    "boutiquehotelscmo's use and transfer of information received from Google APIs to any other app will adhere to the Google API Services User Data Policy, including the Limited Use requirements.",
    "You can remove our access at any time by disconnecting in Inbox or at myaccount.google.com/permissions. Disconnecting deletes the stored token.",
  ] },
  { h: "Service providers we use", p: [
    "We use trusted companies to run the service. They process information only to provide their service to us:",
    ["Google Firebase (Google LLC): sign-in and secure data storage.", "Google (Gmail API) and Microsoft (Graph API): reading and sending email for mailboxes you connect.", "Brevo: delivering emails, receiving forwarded hotel email, and recording delivery, open, click and unsubscribe results.", "Hostinger: website hosting and content delivery."],
    "These providers may process data in the United States, the European Union or other countries, under their own security and data-protection commitments.",
  ] },
  { h: "Cookies and local storage", p: [
    "We use the browser’s storage to keep you signed in and to remember small preferences, such as your chosen design. On our public pages (not inside your studio) we use Microsoft Clarity to understand how visitors use the site, such as clicks and scrolling; it masks typed text and uses its own cookies. We do not use third-party advertising cookies. You can clear this storage in your browser settings, which will sign you out.",
  ] },
  { h: "How long we keep information", p: [
    "We keep your account information and content while your account is active. If you delete your account or ask us to, we delete your hotel profile, guest list, drafts and photos within 30 days, except where we must keep limited records for legal, security or billing reasons. Email delivery providers may keep sending logs for a limited period under their own policies.",
  ] },
  { h: "Security", p: [
    "Data is sent over encrypted connections (HTTPS) and stored with access rules that let each hotel see only its own information. No system is perfectly secure, so please use a strong password and keep your sign-in details private.",
  ] },
  { h: "Your choices and rights", p: [
    "You can view and edit your hotel profile and guest list at any time in the app, and download your guest list as a CSV file. To ask for a copy of your data, a correction, or deletion of your account, email send@boutiquehotelscmo.com from your account email.",
    "Depending on where you live, including California and the European Union, you may have additional rights to access, correct, delete or object to the use of your personal information. We will respond to verified requests as the law requires, and we will not treat you differently for using these rights.",
  ] },
  { h: "Children", p: [
    "The service is for businesses and is not directed to children under 16. We do not knowingly collect information from children.",
  ] },
  { h: "Changes to this policy", p: [
    "We may update this policy as the service changes. We will post the new version here with a new date, and tell account holders by email about important changes.",
  ] },
  { h: "Contact", p: [
    "Questions or requests about privacy: send@boutiquehotelscmo.com.",
  ] },
];

export default function PrivacyPage() {
  return <LegalPage title="Privacy Policy" updated="November 27, 2026" intro="How we collect, use and protect information about hotels using boutiquehotelscmo and the guests they email." sections={sections} />;
}
