"use client";
import { useState } from "react";

export function CopyEmail({ email }: { email: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn-o" onClick={() => navigator.clipboard.writeText(email).then(() => { setDone(true); setTimeout(() => setDone(false), 1800); })}>
      {done ? "✓ Copied" : "Copy email"}
    </button>
  );
}
