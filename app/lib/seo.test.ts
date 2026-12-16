import { describe, expect, it } from "vitest";
import { pageMetadata, STATIC_PATHS, TOOL_PAGES, toolJsonLd, toolMetadata } from "./seo";
import { SITE_NAME, SITE_URL } from "./site";

describe("tool page SEO", () => {
  it("gives every tool a unique path and title", () => {
    expect(new Set(TOOL_PAGES.map((t) => t.path)).size).toBe(TOOL_PAGES.length);
    expect(new Set(TOOL_PAGES.map((t) => t.title)).size).toBe(TOOL_PAGES.length);
  });

  it.each(TOOL_PAGES)("$path fits a search result", (tool) => {
    // With " | iCodeForBananas" appended; Google cuts titles near 60 to 65 characters.
    expect(`${tool.title} | ${SITE_NAME}`.length).toBeLessThanOrEqual(65);
    expect(tool.description.length).toBeGreaterThanOrEqual(70);
    expect(tool.description.length).toBeLessThanOrEqual(160);
    expect(tool.keywords.length).toBeGreaterThanOrEqual(4);
    expect(tool.title + tool.description).not.toContain("—");
  });

  it("carries the canonical, the site name and the preview text", () => {
    const meta = toolMetadata("/music/tuner");
    expect(meta.alternates?.canonical).toBe("/music/tuner");
    expect(meta.openGraph).toMatchObject({
      url: "/music/tuner",
      siteName: SITE_NAME,
      title: "Online Guitar Tuner",
      images: [{ url: "/og/tuner", width: 1200, height: 630 }],
    });
    expect(pageMetadata({ path: "/x", title: "X", description: "Y" }).openGraph).toMatchObject({
      images: [{ url: "/opengraph-image" }],
    });
  });

  it("describes a tool as a free web app with a breadcrumb", () => {
    const [app, crumbs] = toolJsonLd("/music/tuner");
    expect(app).toMatchObject({ "@type": "WebApplication", url: `${SITE_URL}/music/tuner`, isAccessibleForFree: true });
    expect(crumbs["@type"]).toBe("BreadcrumbList");
  });

  it("does not call a signed-in page a public app", () => {
    expect(toolJsonLd("/trading/trading-leaderboard").map((x) => x["@type"])).toEqual(["BreadcrumbList"]);
  });

  it("throws for a path nobody registered", () => {
    expect(() => toolMetadata("/nope")).toThrow();
  });

  it("lists each static path once", () => {
    expect(new Set(STATIC_PATHS).size).toBe(STATIC_PATHS.length);
    expect(STATIC_PATHS).toContain("/");
  });
});
