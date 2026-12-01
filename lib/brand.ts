/** The hotel's brand colour in emails: on unless an email switched it off ("design" keeps the design's own colours). */
const hex = (s?: string) => (/^#[0-9a-f]{6}$/i.test(s || "") ? (s as string) : undefined);
export const brandAccent = (design: { accent?: string } | undefined, color?: string) => (design?.accent === "design" ? undefined : hex(color));

/** Light colours make white text unreadable. */
export const tooLight = (c?: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(c || ""); if (!m) return false;
  const n = parseInt(m[1], 16), v = [n >> 16, (n >> 8) & 255, n & 255].map((x) => { const y = x / 255; return y <= 0.03928 ? y / 12.92 : ((y + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] > 0.4;
};
/** A design palette with the brand colour swapped in, and readable text on it. */
export const withAccent = <P extends { accent: string; onAccent: string }>(p: P, accent?: string): P =>
  accent ? { ...p, accent, onAccent: tooLight(accent) ? "#14201f" : "#ffffff" } : p;
