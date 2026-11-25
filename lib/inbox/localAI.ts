"use client";
/**
 * Free on-device AI: a small open model (Qwen2.5 1.5B, Apache-2.0) runs inside the
 * hotel's own browser with WebLLM. No API key, no server cost, and the email never
 * leaves the computer. Needs a browser with WebGPU (recent Chrome or Edge on desktop).
 * The model downloads once (about 1 GB) and is cached by the browser.
 */
import type { MLCEngineInterface, InitProgressReport } from "@mlc-ai/web-llm";

export const MODEL = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
let engine: Promise<MLCEngineInterface> | null = null;

export async function aiSupported() {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu;
    return !!gpu && !!(await gpu.requestAdapter());
  } catch { return false; }
}

export function loadAI(onProgress?: (p: { pct: number; text: string }) => void) {
  if (!engine) {
    engine = import("@mlc-ai/web-llm").then(({ CreateMLCEngine }) =>
      CreateMLCEngine(MODEL, { initProgressCallback: (r: InitProgressReport) => onProgress?.({ pct: Math.round((r.progress || 0) * 100), text: r.text }) }),
    );
    engine.catch(() => { engine = null; });
  }
  return engine;
}

const money = (s: string) => new Set(s.match(/\$\s?[\d,.]+/g) || []);

/** Rewrite a draft so it reads naturally, keeping every fact and adding none. */
export async function polishReply(draft: string, guestEmail: string, voice: string, onProgress?: (p: { pct: number; text: string }) => void) {
  const ai = await loadAI(onProgress);
  const res = await ai.chat.completions.create({
    temperature: 0.4,
    max_tokens: 500,
    messages: [
      { role: "system", content: `You edit email replies for a boutique hotel. Voice: ${voice || "warm and personal"}. Rewrite the draft so it sounds natural and specific to the guest's message. Rules: keep the greeting name and the signature exactly; keep every question in the draft; do NOT invent prices, discounts, availability, room names, amenities or promises that are not in the draft or the guest's email; American English; no subject line; under 170 words. Reply with the email text only.` },
      { role: "user", content: `Guest's email:\n"""\n${guestEmail.slice(0, 1500)}\n"""\n\nDraft reply:\n"""\n${draft}\n"""` },
    ],
  });
  let out = (res.choices[0]?.message?.content || "").trim().replace(/^"""|"""$/g, "").replace(/^subject:.*\n+/i, "").trim();
  // Safety: refuse rewrites that invent money figures or lose the sign-off.
  const allowed = new Set([...money(draft), ...money(guestEmail)]);
  const invented = [...money(out)].some((m) => !allowed.has(m));
  const sign = draft.split("\n\n").pop() || "";
  if (!out || out.length < 40 || invented) return { text: draft, kept: true };
  if (sign && !out.includes(sign.split("\n")[1] || sign)) out = `${out}\n\n${sign}`;
  return { text: out, kept: false };
}
