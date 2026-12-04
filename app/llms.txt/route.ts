import { publishedPosts } from "@/lib/blogServer";
import { siteUrl } from "@/lib/blogCms";
import { faq } from "@/lib/faq";
import { languagePath, languages, locales } from "@/lib/locales";

export const revalidate = 3600;

/** A plain-text guide to the site for AI answer engines (llmstxt.org format). */
export async function GET() {
  const posts = await publishedPosts().catch(() => []);
  const text = `# boutiquehotelscmo

> Software that helps boutique hotels, inns and B&Bs, in any country, win more direct bookings. It finds guest enquiries in the hotel's inbox that never got a reply, drafts replies in the hotel's voice, sends proposals guests accept in one click, emails past guests, and writes review replies. Free 30-day pilot; Essential $39/month; Pro $89/month.

## What it does
- Revenue Recovery Inbox: connects Gmail, Google Workspace, Outlook or Microsoft 365 (read-only), lists every booking enquiry with its estimated value, and drafts replies sent from the hotel's own address.
- Proposals: a priced offer with an Accept button; accepting marks the stay as booked and emails the owner.
- Guest journey: automatic welcome (3 days before arrival), thank-you with review request (1 day after check-out) and come-back emails (90 days after).
- Email campaigns: 30 hotel email designs and a holiday calendar for the hotel's country, with send dates.
- Review replies for Google and Tripadvisor.
- Stays: a free hotel page that travelers find on Google; enquiries go to the hotel's inbox, with no booking commission.

## Plans
- Free pilot: 30 days, every feature with no usage limits, up to 200 guests. No card needed.
- Essential ($39/month): enquiry inbox, instant online offers, free hotel page, Event Radar, and repeat-guest emails, for 1,000 guests.
- Pro ($89/month): everything in Essential for 10,000 guests, plus instant replies and follow-ups, reminders for accepted offers not yet booked, peak demand alerts in a morning briefing, the top spot on nearby event pages, and a monthly direct vs. OTA report.
- Group: custom pricing for several hotels.
- The hotel page on Stays is free on every plan.

## Key pages
- [Home](${siteUrl}/): product overview, pricing and FAQ
- [Studio guide](${siteUrl}/guide): how to use every feature, step by step
- [Find a boutique hotel](${siteUrl}/stays): boutique hotels by destination
- [Upcoming events](${siteUrl}/stays/events): browse dates, venues and nearby stays where listed
- [Blog](${siteUrl}/blog): direct-booking and guest email guides
- [Contact](${siteUrl}/contact): send@boutiquehotelscmo.com

## Localized pages
${locales.map((locale) => `- ${languages[locale]}: [Product overview](${siteUrl}${languagePath(locale, "/")}), [Hotel directory](${siteUrl}${languagePath(locale, "/stays")}), [Event calendar](${siteUrl}${languagePath(locale, "/stays/events")})`).join("\n")}
- Individual hotel and event details, studio tools and support are available in English.
- Hotels set their rates and availability and confirm bookings directly. Event listings do not guarantee room availability.

## Questions
${faq.map(([q, a]) => `- ${q} ${a}`).join("\n")}
${posts.length ? `\n## Guides\n${posts.map((p) => `- [${p.title}](${siteUrl}/blog/${p.slug})${p.excerpt ? `: ${p.excerpt}` : ""}`).join("\n")}\n` : ""}`;
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
