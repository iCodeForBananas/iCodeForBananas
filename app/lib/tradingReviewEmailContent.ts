// The review email's subject and bodies, from what the routine passes to
// send_trading_review. Pure, so it is tested without SES.

export const REVIEW_SUBJECT_MAX = 200;
export const REVIEW_BODY_MAX = 100_000;

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Inline Markdown the review uses: **bold** and `code`, on already-escaped text. */
const inline = (s: string) =>
  s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`([^`]+)`/g, "<code>$1</code>");

/** A small Markdown subset (headings, bullets, paragraphs) to HTML. */
export function markdownToHtml(md: string): string {
  const out: string[] = [];
  let list: string[] | null = null;
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) out.push(`<p>${inline(para.join("<br>"))}</p>`);
    para = [];
  };
  const flushList = () => {
    if (list) out.push(`<ul>${list.map((li) => `<li>${inline(li)}</li>`).join("")}</ul>`);
    list = null;
  };
  for (const raw of md.split(/\r?\n/)) {
    const line = escapeHtml(raw.trimEnd());
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    if (heading) {
      flushPara();
      flushList();
      const level = heading[1].length + 1;
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
    } else if (bullet) {
      flushPara();
      (list ??= []).push(bullet[1]);
    } else if (line.trim() === "") {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return out.join("\n");
}

export function reviewEmailContent(subject: unknown, body: unknown) {
  if (typeof body !== "string" || !body.trim()) throw new Error("body is required");
  if (body.length > REVIEW_BODY_MAX) throw new Error(`body is longer than ${REVIEW_BODY_MAX} characters`);
  const s = (typeof subject === "string" ? subject : "").replace(/[\r\n]+/g, " ").trim();
  const finalSubject = (s || "Daily strategy review").slice(0, REVIEW_SUBJECT_MAX);
  const html =
    '<!doctype html><html><body style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;' +
    'font-size:15px;line-height:1.5;color:#1c1c1c;max-width:680px">' +
    markdownToHtml(body) +
    "</body></html>";
  return { subject: finalSubject, text: body, html };
}

/** Recipients from TRADING_REVIEW_EMAIL_TO, a comma-separated list; the owner when unset or empty. */
export function reviewRecipients(list: string | undefined, fallback: string): string[] {
  const to = (list ?? "")
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean);
  return to.length ? [...new Set(to)] : [fallback];
}
