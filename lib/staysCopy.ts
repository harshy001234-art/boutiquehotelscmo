/** Short, original intros for state pages. General travel context only; no claims about specific hotels. */
export const STATE_INTRO: Record<string, string> = {
  NY: "From small hotels tucked into Manhattan side streets to farmhouse inns in the Hudson Valley and lodges in the Catskills and Adirondacks, New York has a boutique stay for every kind of trip. Book direct with the hotel and talk to the people who run it.",
  CA: "California's independent hotels range from wine-country inns in Napa and Sonoma to surf-town motels on the Central Coast and design-led hideaways in Los Angeles and San Francisco.",
  FL: "Beyond the big resorts, Florida has historic inns in St. Augustine, small Art Deco hotels in Miami Beach and quiet Gulf Coast cottages, many still run by the families who built them.",
  VT: "Vermont is made for small inns: ski lodges near Stowe and Killington, farm stays, covered-bridge villages and lakeside rooms on Lake Champlain, busy in fall and winter and peaceful the rest of the year.",
  MA: "Massachusetts mixes Boston townhouse hotels with sea captains' houses on Cape Cod, Nantucket and Martha's Vineyard, and country inns in the Berkshires.",
  SC: "South Carolina's boutique hotels are clustered in Charleston's historic streets and along the Lowcountry coast, with plenty of front porches and good food nearby.",
};
export const stateIntro = (code: string, name: string) => STATE_INTRO[code] || `Independent boutique hotels in ${name}, published by the hotels themselves. Book direct and deal with the people who run the place.`;
