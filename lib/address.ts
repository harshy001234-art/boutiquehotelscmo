/** What's wrong with a mailing address for an email footer, or "" when it looks like a real street address. */
export const addressProblem = (s?: string) => {
  const v = (s || "").trim();
  if (!v) return "Add your hotel's street address. Every marketing email must show one.";
  if (/^(https?:\/\/|www\.)|^[^\s]+\.(com|net|org|io|co)(\/|$)/i.test(v)) return "That looks like a website. Use your street address, e.g. 221 W 23rd St, New York, NY 10011.";
  if (!/\d/.test(v) || v.split(/[\s,]+/).length < 3) return "Use the full street address, with the number and town.";
  if (/your street|example/i.test(v)) return "Replace the example with your real address.";
  return "";
};
