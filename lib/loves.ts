/** The sample "what guests love" text every new profile starts with. It describes a made-up hotel, so it never reaches guests. */
export const SAMPLE_LOVES = "Vineyard views, wood-fired restaurant, outdoor soaking tubs, fire pit in the courtyard, walk to the town square";
export const realLoves = (s?: string | null) => (s && s.trim() && s.trim() !== SAMPLE_LOVES ? s.trim() : "");
