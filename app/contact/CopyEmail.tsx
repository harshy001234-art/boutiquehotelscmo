"use client";
import { useState } from "react";

export function CopyEmail({ email, dark }: { email: string; dark?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn-o" style={dark ? { color: "#fff", borderColor: "rgba(255,255,255,.45)", background: "transparent" } : undefined}
      onClick={() => navigator.clipboard.writeText(email).then(() => { setDone(true); setTimeout(() => setDone(false), 1800); })}>
      {done ? "✓ Copied" : "Copy address"}
    </button>
  );
}
