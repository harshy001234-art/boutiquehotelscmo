"use client";
import { useEffect } from "react";

/** Remembers that a hotel arrived from the Stays pages, so its new account gets the 30-day, all-features trial. */
export function OfferMark() {
  useEffect(() => {
    try { if (new URLSearchParams(location.search).get("from") === "stays") localStorage.setItem("bhcmo-offer", JSON.stringify({ src: "stays", at: Date.now() })); } catch {}
  }, []);
  return null;
}
