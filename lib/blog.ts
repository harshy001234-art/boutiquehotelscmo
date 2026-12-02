export type Post = {
  slug: string;
  title: string;
  excerpt: string;
  category: Category;
  read: string;
  date: string;
  icon: string;
  body?: { h?: string; p: string }[];
};

export type Category = "Email templates" | "Holiday campaigns" | "Direct bookings" | "Reviews" | "Social";

export const categoryColors: Record<Category, [string, string]> = {
  "Email templates": ["#e4f7f9", "#003d3d"],
  "Holiday campaigns": ["#fff3c2", "#a36a14"],
  "Direct bookings": ["#cdface", "#2a4e1c"],
  Reviews: ["#e1e1fa", "#652ea3"],
  Social: ["#fde5ff", "#7a2251"],
};

const I = {
  mail: "M3 6h18v12H3zM3 7l9 6 9-6",
  cal: "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M8 14h2M12 14h2M16 14h2M8 17h2",
  coin: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15 9a3 3 0 0 0-3-1.5c-1.7 0-3 .9-3 2.2 0 3 6 1.6 6 4.6 0 1.3-1.3 2.2-3 2.2A3 3 0 0 1 9 15M12 6v1.5M12 16.5V18",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
  cam: "M4 4h16v16H4zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM17 7h.01",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5",
};

export const featured: Post = {
  slug: "boutique-hotel-holiday-email",
  title: "The boutique hotel holiday email: 3 examples that fill December",
  excerpt: "What to send, when to send it and the exact subject lines, with three ready-to-use letters you can adapt in a few minutes.",
  category: "Holiday campaigns",
  read: "7 min read",
  date: "Nov 18, 2026",
  icon: I.cal,
  body: [
    { p: "December is the month most small hotels either fill beautifully or watch slip away to the booking sites. The difference is rarely the offer. It is whether past guests heard from you early enough to plan a trip." },
    { h: "When to send", p: "Guests book December stays four to six weeks out. For Christmas and New Year's Eve that means your first email should land in the first half of November, with a gentle reminder around Thanksgiving." },
    { h: "What to say", p: "Write like a letter, not an advert. Open with one specific detail of the season at your hotel (the fire lit at four, frost on the vines, the town square lights) and then make one simple offer. A value-add, like dinner on the first night, almost always outperforms a discount for boutique properties." },
    { h: "Three subject lines that work", p: "Keep them under 50 characters and make them feel personal: \"Firelight, frost and a table set for you\", \"December slows down in [your town]\", \"Three quiet nights in [your region]\". Avoid words like FREE or SALE in capitals, which push emails toward spam folders." },
    { h: "Who to send it to", p: "Start with guests who stayed in the last two years and booked direct. Then send a slightly different version to guests who came through an OTA, reminding them they can book with you directly and enjoy the same offer." },
    { h: "Don't forget the rules", p: "Every marketing email needs your physical mailing address and a working unsubscribe link; anti-spam laws in the US, Canada, the UK and the EU all expect them. Only email guests who stayed with you or agreed to hear from you." },
  ],
};

export const posts: Post[] = [
  { slug: "ota-cost-20-room-hotel", title: "How much do OTAs really cost a 20-room hotel?", excerpt: "A plain walk through commission, rate parity and what one direct booking is worth.", category: "Direct bookings", read: "6 min read", date: "Nov 12, 2026", icon: I.coin },
  { slug: "valentines-email-ideas-luxury-inns", title: "Valentine's Day email ideas for luxury inns", excerpt: "Five angles that are not roses and chocolate, with subject lines for each.", category: "Holiday campaigns", read: "5 min read", date: "Nov 5, 2026", icon: I.cal },
  { slug: "pre-arrival-emails-upgrades", title: "Pre-arrival emails that sell upgrades without being pushy", excerpt: "The three-email sequence that welcomes guests and quietly offers the spa.", category: "Email templates", read: "8 min read", date: "Oct 29, 2026", icon: I.mail },
  { slug: "reply-to-3-star-google-review", title: "How to reply to a 3-star Google review", excerpt: "Templates for the fair, the frustrated and the plain unfair review.", category: "Reviews", read: "6 min read", date: "Oct 22, 2026", icon: I.star },
  { slug: "can-spam-for-hotels", title: "CAN-SPAM for hotels: what every email needs", excerpt: "Address, unsubscribe and consent, explained for a small hotel team.", category: "Email templates", read: "4 min read", date: "Oct 15, 2026", icon: I.shield },
  { slug: "instagram-captions-boutique-hotels", title: "Instagram captions for boutique hotels, by season", excerpt: "Forty caption ideas from first frost to the last summer weekend.", category: "Social", read: "9 min read", date: "Oct 8, 2026", icon: I.cam },
];

export const allPosts = [featured, ...posts];
