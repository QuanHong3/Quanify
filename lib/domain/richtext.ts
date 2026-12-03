/**
 * File writing is stored as HTML from the editor. Files written before the
 * editor existed hold plain text; these helpers read both.
 */

/** Editor output always starts with a block tag; plain text from before never does. */
export function isHtml(body: string): boolean {
  return /^\s*<(p|h[1-6]|ul|ol|blockquote|pre|hr|img|div)[\s>/]/i.test(body);
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Plain text as editor HTML: one paragraph per line, blank lines kept. */
export function plainToHtml(text: string): string {
  if (!text) return "";
  return text
    .split(/\r?\n/)
    .map((line) => (line ? `<p>${escape(line)}</p>` : "<p></p>"))
    .join("");
}

/** The writing as editor HTML, whichever form it was saved in. */
export function asHtml(body: string): string {
  return isHtml(body) ? body : plainToHtml(body);
}

/** Just the words: for counting, and for the veiled stand-in visitors see. */
export function toPlainText(body: string): string {
  if (!isHtml(body)) return body;
  return body
    .replace(/<\/(p|h[1-6]|li|blockquote|pre|div)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .trim();
}
