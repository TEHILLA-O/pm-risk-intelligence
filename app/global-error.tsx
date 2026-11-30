"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "ui-sans-serif, system-ui, sans-serif", background: "#f3efe6", color: "#1c1915", padding: 24 }}>
        <h1 style={{ fontSize: 32 }}>The register could not be loaded.</h1>
        <button type="button" onClick={reset} style={{ marginTop: 16, minHeight: 40, borderRadius: 999, padding: "0 16px" }}>
          Try again
        </button>
      </body>
    </html>
  );
}
