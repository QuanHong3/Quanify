import "server-only";
import sanitizeHtml from "sanitize-html";
import { asHtml } from "./richtext";

/**
 * Only what the editor itself produces survives: text formatting, headings,
 * lists and checklists, quotes, code, links and pictures stored in Quanify.
 * Anything else (scripts, styles, event handlers, outside images) is dropped.
 */
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "hr", "h1", "h2", "h3", "strong", "b", "em", "i", "u", "s", "code", "pre",
    "blockquote", "ul", "ol", "li", "a", "img", "label", "input", "div", "span",
  ],
  allowedAttributes: {
    a: ["href", "target", "rel"],
    img: ["src", "alt"],
    ul: ["data-type"],
    li: ["data-type", "data-checked"],
    input: ["type", "checked", "disabled"],
    ol: ["start"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: { img: [] },
  // Pictures must be ones stored with a Quanify file.
  exclusiveFilter: (frame) => frame.tag === "img" && !/^\/doc\/[\w-]+\/image\/[\w-]+$/.test(frame.attribs.src ?? ""),
  transformTags: {
    a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener noreferrer nofollow" }),
    input: (tagName, attribs) =>
      attribs.type === "checkbox"
        ? { tagName, attribs: { type: "checkbox", disabled: "disabled", ...(attribs.checked !== undefined ? { checked: "checked" } : {}) } }
        : { tagName: "span", attribs: {} },
  },
};

/** File writing, safe to put on a page. */
export function safeDocHtml(body: string): string {
  return sanitizeHtml(asHtml(body), OPTIONS);
}

/** Clean what the editor sends before it is saved. */
export function cleanDocHtml(html: string): string {
  return sanitizeHtml(html, OPTIONS);
}
