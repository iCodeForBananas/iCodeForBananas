"use client";

import { useEffect } from "react";

/*
 * The last resort: the root layout itself threw, so none of the app's
 * providers, fonts or stylesheets can be relied on. Plain inline styles in
 * both themes' colors, and a reload rather than reset(), since what broke is
 * the shell every page sits in.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang='en'>
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#0f1114",
          color: "#e6e6e6",
        }}
      >
        <main data-track-view='global-error.page' style={{ maxWidth: "32rem", padding: "2rem" }}>
          <h1 style={{ fontSize: "1.75rem", margin: "0 0 0.75rem" }}>iCodeForBananas hit a problem.</h1>
          <p style={{ margin: "0 0 1.5rem", opacity: 0.75 }}>
            Reloading usually fixes it. Anything you wrote in a song was already saved.
          </p>
          <button
            data-track='global-error.reload'
            type='button'
            onClick={() => window.location.reload()}
            style={{
              font: "inherit",
              fontWeight: 600,
              padding: "0.75rem 1.25rem",
              borderRadius: "0.375rem",
              border: "none",
              background: "#f5b342",
              color: "#111",
              cursor: "pointer",
            }}
          >
            Reload
          </button>
        </main>
      </body>
    </html>
  );
}
