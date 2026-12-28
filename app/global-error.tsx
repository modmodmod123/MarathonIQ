"use client";
/** Last resort, when even the layout failed. Uses no shared code, because that may be what broke. */
export default function GlobalError({ reset }: { reset: () => void }) {
  return <html lang="en"><body style={{ background: "#09060F", color: "#fff", fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, padding: 24 }}><main><h1>Something went wrong</h1><p style={{ color: "#B8AEC8" }}>Your data is safe. Please try again.</p><button onClick={reset} style={{ background: "#A970FF", color: "#09060F", border: 0, borderRadius: 8, padding: "12px 20px", fontWeight: 600, fontSize: 16 }}>Try again</button></main></body></html>;
}
