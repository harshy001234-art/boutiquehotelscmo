import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/LegalPage";
import { siteUrl } from "@/lib/blogCms";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms for using boutiquehotelscmo: free trial, plans, sending rules and your responsibilities.",
  alternates: { canonical: `${siteUrl}/terms` },
};

const sections: LegalSection[] = [
  { h: "Agreement", p: [
    "These terms apply to your use of boutiquehotelscmo.com and the boutiquehotelscmo marketing studio (the “service”). By creating an account or using the service, you agree to them on behalf of yourself and the hotel or business you represent. If you do not agree, please do not use the service.",
  ] },
  { h: "The service", p: [
    "The service helps hotels write and design guest emails, send them, plan campaigns around holidays and their own dates, and draft replies to online reviews. Features may change as we improve the product. Features marked “Soon” are not yet available.",
  ] },
  { h: "Your account", p: [
    "You must give accurate information and keep your sign-in details secure. You are responsible for activity under your account. Tell us right away at send@boutiquehotelscmo.com if you think your account has been used without permission.",
  ] },
  { h: "Free trial and plans", p: [
    "New accounts get a free 30-day trial at no cost. During the trial every feature is available with no usage limits, for a guest list of up to 200 guests. After the trial, continued use of paid features requires a paid plan. Hotels that create their account from our Stays pages also get a 30-day trial with every Pro feature; the offer applies once per hotel, to new accounts only. On Pro, the hotel is shown first on the event pages near it; this also applies during the free trial.",
    ["Essential: campaigns to up to 1,000 guests, Inbox recovery with replies from your own address, review replies and results.", "Pro: everything in Essential for up to 10,000 guests, plus instant replies, automatic follow-ups, proposals, automatic guest emails, the monthly report and the morning briefing.", "Group: for several hotels or more guests, priced on request.", "Your hotel page on Stays is free on every plan, including after a trial ends."],
    "Current prices are shown on our pricing page in US dollars. Plans renew each month until cancelled. You can cancel at any time and your plan stays active until the end of the period you paid for. Except where the law requires, payments are not refundable. We will give at least 30 days’ notice before changing the price of an existing plan.",
  ] },
  { h: "Sending rules", p: [
    "You are the sender of the emails you create, and you are responsible for complying with email and privacy laws, including anti-spam laws such as the US CAN-SPAM Act, Canada's CASL and the UK and EU GDPR and ePrivacy rules. In particular you agree that:",
    ["You only email guests who stayed with you or agreed to receive your emails.", "You will not upload bought, rented or scraped lists.", "Your hotel profile includes your real physical mailing address and a working reply-to email.", "You will not remove or hide the unsubscribe link, and you will not email people who have unsubscribed.", "Your emails will be truthful and not misleading, including subject lines and offers."],
    "We may limit, pause or stop sending from an account that causes high complaint, bounce or unsubscribe rates, or that breaks these rules, to protect our sending reputation and other customers.",
  ] },
  { h: "Acceptable use", p: [
    "Do not use the service to send spam or unlawful, harmful, deceptive or infringing content; to impersonate another person or business; to attempt to access other customers’ data; or to interfere with the service or its security.",
  ] },
  { h: "Your content", p: [
    "You keep ownership of your content, including your hotel details, guest lists, photos and emails. You give us permission to store, process and display it only as needed to provide the service. You confirm you have the right to use any photos, text and guest data you upload.",
    "Review replies and email text written by the service are suggestions. Please read and edit them before you send or post them; you are responsible for what you publish.",
  ] },
  { h: "Our content", p: [
    "The service, including its software, email designs and illustrations, belongs to us. You may use the designs to create and send emails for your own hotel while you have an account. You may not resell, copy or redistribute the designs or the service.",
  ] },
  { h: "Third-party services", p: [
    "The service relies on third parties such as Google Firebase, Brevo and Hostinger, and links to sites such as Google and Tripadvisor. Their own terms apply to your use of their services, and we are not responsible for them.",
  ] },
  { h: "Availability and changes", p: [
    "We work to keep the service available and reliable, but we do not promise it will be uninterrupted or error-free, or that any email will be delivered, opened or lead to bookings. We may update or discontinue features, and we will give reasonable notice of major changes.",
  ] },
  { h: "Disclaimers and liability", p: [
    "To the fullest extent allowed by law, the service is provided “as is” without warranties of any kind. We are not liable for indirect or consequential losses, such as lost bookings, profits or data. Our total liability for any claim relating to the service is limited to the amount you paid us in the 3 months before the claim.",
  ] },
  { h: "Ending your account", p: [
    "You can stop using the service and ask us to delete your account at any time. We may suspend or close an account that breaks these terms, after notice where reasonable. After an account is closed we delete its data as described in our Privacy Policy.",
  ] },
  { h: "Changes to these terms", p: [
    "We may update these terms. We will post the new version here with a new date and tell account holders by email about important changes. Continuing to use the service after the change means you accept the new terms.",
  ] },
  { h: "Contact", p: [
    "Questions about these terms: send@boutiquehotelscmo.com.",
  ] },
];

export default function TermsPage() {
  return <LegalPage title="Terms of Service" updated="November 26, 2026" intro="The rules for using boutiquehotelscmo: your free trial, plans, sending responsibly and what each of us is responsible for." sections={sections} />;
}
