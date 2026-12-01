export type FontPair = { id: string; name: string; head: string; body: string; headWeight: number; caps?: boolean };

const sans = "'DM Sans',Helvetica,Arial,sans-serif";
export const fonts: FontPair[] = [
  { id: "cormorant", name: "Cormorant", head: "'Cormorant Garamond',Georgia,serif", body: 'Lora,Georgia,serif', headWeight: 600 },
  { id: "playfair", name: "Playfair", head: "'Playfair Display',Georgia,serif", body: 'Lora,Georgia,serif', headWeight: 500 },
  { id: "fraunces", name: "Fraunces", head: 'Fraunces,Georgia,serif', body: sans, headWeight: 500 },
  { id: "baskerville", name: "Baskerville", head: "'Libre Baskerville',Georgia,serif", body: "'Libre Baskerville',Georgia,serif", headWeight: 400 },
  { id: "garamond", name: "Garamond", head: "'EB Garamond',Garamond,Georgia,serif", body: "'EB Garamond',Garamond,Georgia,serif", headWeight: 500 },
  { id: "bodoni", name: "Bodoni", head: "'Bodoni Moda',Didot,Georgia,serif", body: 'Jost,Helvetica,Arial,sans-serif', headWeight: 500 },
  { id: "italiana", name: "Italiana", head: 'Italiana,Didot,Georgia,serif', body: 'Jost,Helvetica,Arial,sans-serif', headWeight: 400 },
  { id: "cinzel", name: "Cinzel", head: "Cinzel,'Trajan Pro',Georgia,serif", body: "'EB Garamond',Garamond,Georgia,serif", headWeight: 500, caps: true },
  { id: "marcellus", name: "Marcellus", head: 'Marcellus,Georgia,serif', body: 'Lora,Georgia,serif', headWeight: 400 },
  { id: "josefin", name: "Josefin", head: "'Josefin Sans',Helvetica,Arial,sans-serif", body: "'Josefin Sans',Helvetica,Arial,sans-serif", headWeight: 400 },
  { id: "montserrat", name: "Montserrat", head: 'Montserrat,Helvetica,Arial,sans-serif', body: sans, headWeight: 500 },
];
export const fontById = (id?: string) => fonts.find((f) => f.id === id) ?? fonts[0];
export const scriptFont = "'Pinyon Script',cursive";
export const handFont = "Caveat,'Bradley Hand',cursive";

export const googleFontsHref =
  "https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,wght@0,400;0,500;1,400&family=Caveat:wght@500&family=Cinzel:wght@400;500&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500;1,600&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&family=EB+Garamond:ital,wght@0,400;0,500;1,400&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;1,9..144,400&family=Inter+Tight:wght@500;600;700&family=Inter:wght@400;500;600&family=Italiana&family=Josefin+Sans:wght@300;400;600&family=Jost:wght@400;500&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Lora:ital,wght@0,400;0,500;1,400&family=Marcellus&family=Montserrat:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,300;0,6..72,400;0,6..72,500;1,6..72,300;1,6..72,400&family=Pinyon+Script&family=Playfair+Display:ital,wght@0,400;0,500;1,400&display=swap";

export type Palette = { page: string; paper: string; ink: string; muted: string; accent: string; onAccent: string; soft: string; line: string; sky: [string, string]; far: string; near: string; glow: string };
export type SceneId = "vineyard" | "coast" | "mountain" | "city" | "desert" | "lake";
export type Layout = "letter" | "hero" | "editorial" | "postcard" | "minimal" | "invitation" | "menu" | "split" | "gallery" | "journal";
export type Category = "Holiday" | "Seasonal" | "Offers" | "Welcome" | "Newsletter";
export type Sample = "holiday" | "valentine" | "summer" | "fall" | "spring" | "welcome" | "newsletter" | "newyear";

export type Template = { id: string; name: string; layout: Layout; category: Category; sample: Sample; font: string; scene: SceneId; mood: string; p: Palette };

const P = (page: string, paper: string, ink: string, muted: string, accent: string, onAccent: string, soft: string, line: string, sky: [string, string], far: string, near: string, glow: string): Palette => ({ page, paper, ink, muted, accent, onAccent, soft, line, sky, far, near, glow });

export const templates: Template[] = [
  // Letter
  { id: "willow-letter", name: "The Letter", layout: "letter", category: "Holiday", sample: "holiday", font: "cormorant", scene: "vineyard", mood: "A handwritten-feel letter from the owner. Oxblood on cream.", p: P("#efe8dd", "#fbf7f0", "#2b2023", "#7d6d70", "#5b1a2b", "#fbf7f0", "#f3ebdf", "#d9c7b4", ["#f6e6cf", "#fbf3e6"], "#d8c3a5", "#9a6b55", "#e9a84a") },
  { id: "harbor-letter", name: "Harbor Note", layout: "letter", category: "Welcome", sample: "welcome", font: "baskerville", scene: "coast", mood: "Navy ink and wide margins, like hotel stationery.", p: P("#e6ebef", "#fdfdfb", "#1c2a3a", "#6a7685", "#1f3a5f", "#ffffff", "#eef2f5", "#c9d3dd", ["#dfe9f1", "#f7f4ec"], "#9db5c9", "#3f5f7f", "#f2c27a") },
  { id: "sage-letter", name: "Sage Stationery", layout: "letter", category: "Seasonal", sample: "spring", font: "garamond", scene: "lake", mood: "Soft green, garden calm. Good for spring and slow seasons.", p: P("#e7ebe2", "#fbfaf5", "#26302a", "#6d776f", "#3d5a45", "#fbfaf5", "#eef1e8", "#cfd8cb", ["#e6efe2", "#f8f6ee"], "#a9bda7", "#56745c", "#efd38a") },
  // Hero
  { id: "golden-hour", name: "Golden Hour", layout: "hero", category: "Seasonal", sample: "summer", font: "playfair", scene: "desert", mood: "Big photo, warm terracotta band, bold headline.", p: P("#f2e6dc", "#fffaf5", "#33241c", "#86705f", "#b5552f", "#fffaf5", "#f8ece2", "#e8d3c2", ["#f9d9b5", "#fdf0e2"], "#e3a37a", "#b5552f", "#ffcf7d") },
  { id: "nordic", name: "Nordic", layout: "hero", category: "Seasonal", sample: "fall", font: "josefin", scene: "mountain", mood: "Charcoal and snow. Clean, quiet and modern.", p: P("#e9eaea", "#ffffff", "#1f2326", "#6b7176", "#2b3135", "#ffffff", "#f1f2f2", "#d6d9db", ["#dfe5ea", "#f4f6f7"], "#aab6bf", "#4b5a63", "#f1d9a8") },
  { id: "riviera", name: "Riviera", layout: "hero", category: "Offers", sample: "summer", font: "italiana", scene: "coast", mood: "Sea-glass teal with tall, elegant type.", p: P("#e0eeee", "#fbfdfc", "#14322f", "#5e7a77", "#1d6b68", "#ffffff", "#e8f3f1", "#c3dcd9", ["#cfe9ea", "#f4f9f6"], "#86c0bf", "#1d6b68", "#f6d38c") },
  // Editorial
  { id: "the-gazette", name: "The Gazette", layout: "editorial", category: "Newsletter", sample: "newsletter", font: "bodoni", scene: "city", mood: "A small newspaper for your guests. Black, white and sharp.", p: P("#e9e7e2", "#fdfcf9", "#111111", "#666260", "#111111", "#ffffff", "#f2f0eb", "#cfcbc3", ["#ece8df", "#faf8f3"], "#c9c2b5", "#57504a", "#e8b860") },
  { id: "quarterly", name: "The Quarterly", layout: "editorial", category: "Newsletter", sample: "fall", font: "fraunces", scene: "vineyard", mood: "Forest green magazine with a pull quote.", p: P("#e5e8df", "#fbfaf4", "#1e2b22", "#66705f", "#24452f", "#fbfaf4", "#eef0e6", "#cdd4c4", ["#efe7cf", "#f8f5ea"], "#bcc49a", "#5f6f3a", "#e9b55a") },
  { id: "salon", name: "Salon", layout: "editorial", category: "Holiday", sample: "newyear", font: "cormorant", scene: "city", mood: "Plum and gold, a society-page feel for big nights.", p: P("#ebe2e8", "#fdf9fb", "#2d1b2a", "#7d6779", "#5e2a55", "#fdf9fb", "#f5ecf2", "#dccbd7", ["#e7d6e2", "#faf3f7"], "#c3a2bb", "#5e2a55", "#e8c06a") },
  // Postcard
  { id: "greetings-from", name: "Greetings From", layout: "postcard", category: "Seasonal", sample: "summer", font: "marcellus", scene: "coast", mood: "A vintage postcard with a stamp and a handwritten note.", p: P("#dde7ee", "#fffdf7", "#23303b", "#6d7781", "#c0392b", "#ffffff", "#f4efe2", "#d8cfbd", ["#cfe3f2", "#fff6e6"], "#8fb6d2", "#2f6b94", "#ffd27f") },
  { id: "alpine-card", name: "Alpine Card", layout: "postcard", category: "Holiday", sample: "holiday", font: "fraunces", scene: "mountain", mood: "Pine green postcard from the mountains.", p: P("#e2e9e4", "#fffdf8", "#1f2b24", "#66726a", "#2e5a43", "#ffffff", "#eef2ec", "#cdd8cf", ["#d9e6ee", "#f7f6f0"], "#9fb6aa", "#2e5a43", "#f6d58e") },
  { id: "desert-post", name: "Desert Post", layout: "postcard", category: "Offers", sample: "spring", font: "josefin", scene: "desert", mood: "Ochre and clay. Sun-faded and friendly.", p: P("#f1e6d6", "#fffaf1", "#3a2a1c", "#866f58", "#a8562a", "#fffaf1", "#f7ecdc", "#e6d1b6", ["#fbe0bf", "#fff4e4"], "#e7b48a", "#a8562a", "#ffd07a") },
  // Minimal
  { id: "white-space", name: "White Space", layout: "minimal", category: "Newsletter", sample: "newsletter", font: "montserrat", scene: "city", mood: "Almost nothing on the page. Lets the photo do the work.", p: P("#f3f3f1", "#ffffff", "#141414", "#77777a", "#141414", "#ffffff", "#f5f5f3", "#e2e2df", ["#ebebe8", "#fafaf8"], "#cfcfca", "#68686a", "#f0c879") },
  { id: "stone", name: "Stone", layout: "minimal", category: "Welcome", sample: "welcome", font: "italiana", scene: "lake", mood: "Warm grey, tall serif, calm spacing.", p: P("#eceae6", "#faf9f7", "#2a2826", "#7c7873", "#4a4540", "#ffffff", "#f1efeb", "#dcd8d1", ["#e4e2dc", "#f7f6f2"], "#b9b3a9", "#6f675e", "#eccf8f") },
  { id: "linen", name: "Linen", layout: "minimal", category: "Offers", sample: "fall", font: "garamond", scene: "vineyard", mood: "Beige linen and classic Garamond.", p: P("#efe9df", "#fcf9f3", "#2f2a22", "#80786a", "#6a5a3f", "#fcf9f3", "#f4efe5", "#e0d7c6", ["#f3e7d1", "#fbf6ec"], "#d3c29d", "#8a7448", "#efb85c") },
  // Invitation
  { id: "black-tie", name: "Black Tie", layout: "invitation", category: "Holiday", sample: "newyear", font: "cinzel", scene: "city", mood: "Black and gold invitation for New Year's Eve and galas.", p: P("#0d0d0d", "#141414", "#f3ead8", "#b7aa8e", "#c9a45c", "#141414", "#1d1b18", "#4a412f", ["#1d1b2a", "#2b2533"], "#3a3446", "#57475a", "#e8c06a") },
  { id: "garden-party", name: "Garden Party", layout: "invitation", category: "Seasonal", sample: "spring", font: "playfair", scene: "vineyard", mood: "Blush and leaf green, an invitation for spring.", p: P("#f5e9e7", "#fffbfa", "#3a2a2b", "#8b7475", "#6b8f5e", "#ffffff", "#f8eeec", "#e8d2cf", ["#f8dcd6", "#fff4f1"], "#cfe0bf", "#6b8f5e", "#f7b9a8") },
  { id: "valentine", name: "Rose", layout: "invitation", category: "Holiday", sample: "valentine", font: "bodoni", scene: "lake", mood: "Deep rose for Valentine's and anniversaries.", p: P("#f2e1e3", "#fffafa", "#3b1d24", "#8d6b72", "#9e2b45", "#ffffff", "#f8eaec", "#e7c9ce", ["#f4cfd4", "#fff1f2"], "#e3a9b3", "#9e2b45", "#ffd1a0") },
  // Menu
  { id: "supper-club", name: "Supper Club", layout: "menu", category: "Offers", sample: "holiday", font: "cormorant", scene: "vineyard", mood: "Laid out like a dinner menu, with dotted leaders.", p: P("#ece3da", "#fdf8f1", "#2b1f1c", "#7f6e66", "#6e1f2a", "#fdf8f1", "#f4ebe0", "#d9c6b4", ["#f1dcc1", "#fbf2e4"], "#d1ad8c", "#6e1f2a", "#efad55") },
  { id: "harvest-table", name: "Harvest Table", layout: "menu", category: "Seasonal", sample: "fall", font: "baskerville", scene: "vineyard", mood: "Olive and wheat. Made for fall weekends.", p: P("#ebe7d9", "#fcfaf1", "#2b2a1d", "#76735e", "#5d6a2e", "#fcfaf1", "#f2efe0", "#d6d2b8", ["#f2e2bd", "#fbf6e6"], "#cdbb7c", "#5d6a2e", "#f0a948") },
  { id: "brunch", name: "Sunday Brunch", layout: "menu", category: "Offers", sample: "spring", font: "josefin", scene: "lake", mood: "Butter yellow and blue, light and cheerful.", p: P("#f6efd6", "#fffdf4", "#22324a", "#6c7687", "#2f5d8a", "#ffffff", "#fbf4dc", "#e8dcb2", ["#fdf0c6", "#fffaea"], "#a9c6de", "#2f5d8a", "#ffd25e") },
  // Split
  { id: "modern-split", name: "Modern Split", layout: "split", category: "Offers", sample: "newsletter", font: "montserrat", scene: "city", mood: "Photo on one side, offer on the other. Sharp and modern.", p: P("#e7eaf0", "#ffffff", "#141c2b", "#6b7384", "#1b2a4a", "#ffffff", "#f1f3f7", "#d6dbe5", ["#dde4f0", "#f6f7fa"], "#a7b4cb", "#3c4f74", "#f4c56f") },
  { id: "coastal-split", name: "Coastal", layout: "split", category: "Seasonal", sample: "summer", font: "marcellus", scene: "coast", mood: "Sand and sea blue, made for summer offers.", p: P("#efe8db", "#fffcf6", "#1f3140", "#6d7a84", "#2d6e8e", "#ffffff", "#f5efe2", "#e1d5bf", ["#d6eaf2", "#fff8ea"], "#a6cfdf", "#2d6e8e", "#ffd88c") },
  { id: "canyon-split", name: "Canyon", layout: "split", category: "Welcome", sample: "welcome", font: "fraunces", scene: "desert", mood: "Terracotta and sand, warm and welcoming.", p: P("#f1e2d6", "#fffaf4", "#38231a", "#87695a", "#9b4423", "#fffaf4", "#f8ebdf", "#e8cfbd", ["#f7d3b1", "#fff1e2"], "#dc9d74", "#9b4423", "#ffc970") },
  // Gallery
  { id: "lookbook", name: "Lookbook", layout: "gallery", category: "Newsletter", sample: "newsletter", font: "italiana", scene: "coast", mood: "Several photos in a grid. Shows off your rooms and views.", p: P("#ece9e3", "#fbfaf7", "#1d1c1a", "#75716a", "#1d1c1a", "#ffffff", "#f2f0eb", "#dcd8cf", ["#dfe8ec", "#f8f6f1"], "#a9bfc8", "#46616c", "#f2cd85") },
  { id: "weekend", name: "The Weekend", layout: "gallery", category: "Offers", sample: "fall", font: "fraunces", scene: "lake", mood: "Sage green photo grid for weekend packages.", p: P("#e5e9e1", "#fbfbf7", "#1f2a22", "#69736a", "#3f6150", "#ffffff", "#eef1ea", "#d1d9cf", ["#e1ebe3", "#f7f7f1"], "#a7bfae", "#3f6150", "#f0cf86") },
  { id: "lodge-life", name: "Lodge Life", layout: "gallery", category: "Holiday", sample: "holiday", font: "cinzel", scene: "mountain", mood: "Rust and timber, cozy for ski season and holidays.", p: P("#ece3db", "#fdf9f4", "#2c211b", "#7c6c62", "#8a3b1e", "#fdf9f4", "#f4ece3", "#ddcabb", ["#e3e3e6", "#f8f4ef"], "#b5aaa6", "#5a3a2c", "#f2b45c") },
  // Journal
  { id: "field-notes", name: "Field Notes", layout: "journal", category: "Newsletter", sample: "fall", font: "garamond", scene: "mountain", mood: "A page from the innkeeper's notebook, with a polaroid.", p: P("#e4dccd", "#f6efe1", "#2d2a24", "#776f62", "#3e5b4a", "#ffffff", "#efe6d4", "#d4c7ae", ["#e1e5e2", "#f6f0e2"], "#aeb9ad", "#4a6252", "#f0c27a") },
  { id: "innkeeper-diary", name: "Innkeeper's Diary", layout: "journal", category: "Welcome", sample: "welcome", font: "baskerville", scene: "lake", mood: "Cream paper, blue ink, a personal welcome.", p: P("#e6e5df", "#fbf9f2", "#1e2d44", "#6b7588", "#24406b", "#ffffff", "#f2f0e6", "#d9d6c8", ["#dbe6ef", "#f8f6ee"], "#a3bdd3", "#24406b", "#f2d28a") },
  { id: "travel-log", name: "Travel Log", layout: "journal", category: "Seasonal", sample: "summer", font: "marcellus", scene: "desert", mood: "Sand-coloured travel diary for road-trip season.", p: P("#efe3d0", "#fbf4e6", "#3a2c1f", "#857360", "#8c5a2b", "#ffffff", "#f5ead6", "#e3d0b2", ["#fae0bd", "#fdf3e2"], "#e1b17e", "#8c5a2b", "#ffcf75") },
];

/** How many different photos each layout shows. */
export const photoSlots = (t: Template) => (t.layout === "gallery" ? 4 : 1);

export const templateById = (id?: string) => templates.find((t) => t.id === id) ?? templates[0];
export const categories: ("All" | Category)[] = ["All", "Holiday", "Seasonal", "Offers", "Welcome", "Newsletter"];

/** Per-campaign design choices. */
export type Design = { templateId: string; fontId?: string; accent?: string; photoIds?: string[] };
