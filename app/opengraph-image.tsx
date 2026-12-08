import { ImageResponse } from "next/og";
import { SITE_NAME } from "./lib/site";

export const alt = `${SITE_NAME}: free music tools in the browser`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The link preview for every page that doesn't draw its own. */
export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "#0f1114",
          color: "#f4f1ea",
        }}
      >
        <div style={{ fontSize: 40, color: "#f5b335", marginBottom: 24 }}>{SITE_NAME}</div>
        <div style={{ fontSize: 80, fontWeight: 700, lineHeight: 1.1 }}>Write songs. Learn the fretboard.</div>
        <div style={{ fontSize: 36, marginTop: 28, color: "#a8a39a" }}>
          Lead sheets with chords, a recorder and guitar tools, free in the browser.
        </div>
      </div>
    ),
    size,
  );
}
