/** Small helpers for sign-up: catch common email typos, and guess a hotel's website from a work email. */

const COMMON = ["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com", "yahoo.com", "ymail.com", "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "zoho.com", "yandex.com", "mail.com", "comcast.net", "att.net", "verizon.net", "sbcglobal.net", "bellsouth.net", "cox.net", "hotmail.co.uk", "yahoo.co.uk", "outlook.in", "yahoo.in", "rediffmail.com"];
const FREE = new Set(COMMON);

function dist(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

/** "maya@gmial.com" → "maya@gmail.com". Custom hotel domains are left alone. */
export function emailTypo(email: string): string | null {
  const m = email.trim().toLowerCase().match(/^([^@\s]+)@([^@\s]+\.[a-z]{2,})$/);
  if (!m) return null;
  const [, user, domain] = m;
  if (FREE.has(domain)) return null;
  let best: string | null = null, bestD = 3;
  for (const c of COMMON) { const d = dist(domain, c); if (d < bestD && d <= (c.length > 9 ? 2 : 1)) { best = c; bestD = d; } }
  return best ? `${user}@${best}` : null;
}

/** A work email on the hotel's own domain hints at its website: maya@willowhouse.com → willowhouse.com. */
export function siteFromEmail(email: string): string {
  const domain = email.trim().toLowerCase().split("@")[1] || "";
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain) || FREE.has(domain) || /(^|\.)(gmail|yahoo|hotmail|outlook|icloud|live|aol)\./.test(domain)) return "";
  return domain.replace(/^(mail|email|reservations?|info|frontdesk)\./, "");
}

/** Throwaway inbox services. Free trials need a real, lasting email. */
const DISPOSABLE = new Set(["mailinator.com", "guerrillamail.com", "guerrillamail.net", "sharklasers.com", "grr.la", "10minutemail.com", "10minutemail.net", "temp-mail.org", "tempmail.com", "tempmail.net", "tempmailo.com", "temp-mail.io", "tempr.email", "throwawaymail.com", "yopmail.com", "yopmail.net", "getnada.com", "nada.email", "dispostable.com", "maildrop.cc", "mailnesia.com", "trashmail.com", "trashmail.de", "fakeinbox.com", "mohmal.com", "emailondeck.com", "mintemail.com", "mytemp.email", "tmpmail.org", "tmpmail.net", "burnermail.io", "spamgourmet.com", "mailcatch.com", "inboxkitten.com", "minuteinbox.com", "emailfake.com", "fakemail.net", "luxusmail.org", "moakt.com", "tempinbox.com", "discard.email", "spambox.us", "33mail.com", "anonaddy.me", "mail.tm", "mailpoof.com", "dropmail.me", "cock.li", "harakirimail.com", "byom.de"]);
export function isDisposable(email: string) {
  const d = (email.trim().toLowerCase().split("@")[1] || "");
  return DISPOSABLE.has(d) || [...DISPOSABLE].some((x) => d.endsWith(`.${x}`));
}
