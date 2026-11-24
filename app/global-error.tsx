"use client";
export default function GlobalError() {
  return (
    <html lang="en"><body style={{ fontFamily: "system-ui, sans-serif", background: "#f7f6f2", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", margin: 0 }}>
      <div style={{ textAlign: "center", padding: 24 }}>
        <h1 style={{ fontSize: 26, color: "#001f1f" }}>Something didn&apos;t load</h1>
        <p style={{ color: "#5c7070" }}>Please reload the page.</p>
        <button type="button" onClick={() => location.reload()} style={{ marginTop: 8, padding: "12px 22px", borderRadius: 29, border: 0, background: "#001f1f", color: "#fff", fontSize: 16, cursor: "pointer" }}>Reload page</button>
      </div>
    </body></html>
  );
}
