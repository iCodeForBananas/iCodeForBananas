import { describe, expect, it } from "vitest";
import { markdownToHtml, reviewEmailContent, reviewRecipients, REVIEW_BODY_MAX } from "./tradingReviewEmailContent";

describe("markdownToHtml", () => {
  it("renders headings, bullets, paragraphs and inline marks", () => {
    const html = markdownToHtml("# Review\n\nCut **AVGO** now.\nSecond line.\n\n- one `ibs`\n- two");
    expect(html).toBe(
      "<h2>Review</h2>\n<p>Cut <strong>AVGO</strong> now.<br>Second line.</p>\n<ul><li>one <code>ibs</code></li><li>two</li></ul>"
    );
  });

  it("escapes HTML in the review", () => {
    expect(markdownToHtml('<script>alert("x")</script> & co')).toBe(
      "<p>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; co</p>"
    );
  });
});

describe("reviewEmailContent", () => {
  it("requires a body", () => {
    expect(() => reviewEmailContent("s", "  ")).toThrow("body is required");
    expect(() => reviewEmailContent("s", undefined)).toThrow("body is required");
    expect(() => reviewEmailContent("s", "x".repeat(REVIEW_BODY_MAX + 1))).toThrow();
  });

  it("defaults the subject and strips line breaks from it", () => {
    expect(reviewEmailContent(undefined, "hi").subject).toBe("Daily strategy review");
    expect(reviewEmailContent("a\r\nBcc: x@y.z", "hi").subject).toBe("a Bcc: x@y.z");
  });

  it("sends the Markdown as the text part", () => {
    const c = reviewEmailContent("s", "# T\n- a");
    expect(c.text).toBe("# T\n- a");
    expect(c.html).toContain("<h2>T</h2>");
  });
});

describe("reviewRecipients", () => {
  it("falls back to the owner when unset or blank", () => {
    expect(reviewRecipients(undefined, "owner@x.com")).toEqual(["owner@x.com"]);
    expect(reviewRecipients(" , ", "owner@x.com")).toEqual(["owner@x.com"]);
  });

  it("splits a comma-separated list, trimming and dropping repeats", () => {
    expect(reviewRecipients("a@x.com, b@x.com,a@x.com", "owner@x.com")).toEqual(["a@x.com", "b@x.com"]);
  });
});
