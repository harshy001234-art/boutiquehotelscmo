import { faq } from "./faq";

export const SITE = "https://boutiquehotelscmo.com";
export const BRAND = "boutiquehotelscmo";
export const TAGLINE = "Direct bookings for boutique hotels";
export const DESCRIPTION =
  "Get more direct bookings for your boutique hotel. Answer every enquiry in your inbox, send offers guests accept in one click, email past guests and reply to reviews, all in your hotel's voice. Free 30-day trial.";

export const KEYWORDS = [
  "boutique hotel marketing", "hotel email marketing", "email marketing for hotels", "boutique hotel email marketing",
  "hotel marketing software", "independent hotel marketing", "hotel newsletter templates", "hotel email templates",
  "direct bookings", "hotel guest emails", "hotel review replies", "small hotel marketing", "bed and breakfast marketing", "inn marketing",
];

/** JSON-LD for the home page: who we are, the site, the product with its prices, and the FAQ. */
export function homeJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${SITE}/#org`, name: BRAND, url: SITE, logo: `${SITE}/apple-touch-icon.png`, email: "send@boutiquehotelscmo.com",
        contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: "send@boutiquehotelscmo.com", areaServed: "Worldwide", availableLanguage: "English" } },
      { "@type": "WebSite", "@id": `${SITE}/#website`, url: SITE, name: BRAND, description: DESCRIPTION, publisher: { "@id": `${SITE}/#org` }, inLanguage: "en-US" },
      { "@type": "SoftwareApplication", "@id": `${SITE}/#app`, name: BRAND, url: SITE, applicationCategory: "BusinessApplication", applicationSubCategory: "Hotel direct booking and guest email software", operatingSystem: "Web",
        featureList: ["Revenue Recovery Inbox: finds unanswered booking enquiries in Gmail, Google Workspace, Outlook and Microsoft 365", "Replies drafted in the hotel's voice, sent from its own address", "Proposals guests accept in one click", "Automatic welcome, thank-you and come-back emails", "30 hotel email designs and a holiday calendar for the hotel's country", "Google and Tripadvisor review replies", "Free hotel page on Stays with enquiries sent to the inbox"],
        description: DESCRIPTION, publisher: { "@id": `${SITE}/#org` }, audience: { "@type": "BusinessAudience", audienceType: "Boutique and independent hotels" },
        offers: [
          { "@type": "Offer", name: "Free trial", price: "0", priceCurrency: "USD", description: "30 days, every feature, up to 200 guests" },
          { "@type": "Offer", name: "Essential", price: "39", priceCurrency: "USD", description: "Enquiry inbox, instant offers, Event Radar and repeat-guest emails for 1,000 guests; billed monthly", priceSpecification: { "@type": "UnitPriceSpecification", price: "39", priceCurrency: "USD", billingDuration: "P1M" } },
          { "@type": "Offer", name: "Pro", price: "89", priceCurrency: "USD", description: "Everything in Essential for 10,000 guests, plus instant replies, follow-ups, peak demand alerts, the top spot on event pages and a monthly direct vs. OTA report; billed monthly", priceSpecification: { "@type": "UnitPriceSpecification", price: "89", priceCurrency: "USD", billingDuration: "P1M" } },
        ] },
      { "@type": "FAQPage", "@id": `${SITE}/#faq`, mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  };
}

export const jsonLdScript = (data: object) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
