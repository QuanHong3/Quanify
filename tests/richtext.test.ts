import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { asHtml, isHtml, plainToHtml, toPlainText } from "@/lib/domain/richtext";
import { wordCount } from "@/lib/domain/words";
import { FileRepository } from "@/lib/data/file-repository";

vi.mock("server-only", () => ({}));
const { cleanDocHtml, safeDocHtml } = await import("@/lib/domain/sanitize");

describe("rich text", () => {
  it("tells editor HTML from older plain text", () => {
    expect(isHtml("<p>hi</p>")).toBe(true);
    expect(isHtml("<h2>Title</h2><p>x</p>")).toBe(true);
    expect(isHtml("I wrote <b> by hand")).toBe(false);
    expect(isHtml("")).toBe(false);
  });

  it("turns plain text into paragraphs, escaping it", () => {
    expect(plainToHtml("a < b\n\nc")).toBe("<p>a &lt; b</p><p></p><p>c</p>");
    expect(asHtml("<p>x</p>")).toBe("<p>x</p>");
  });

  it("reads just the words back out", () => {
    expect(toPlainText("<h1>Big</h1><p>one &amp; <strong>two</strong></p>")).toBe("Big\none & two");
    expect(wordCount("<p>one <em>two</em></p><ul><li><p>three</p></li></ul>")).toBe(3);
    expect(wordCount("plain old words")).toBe(3);
  });
});

describe("sanitizing file writing", () => {
  it("keeps the editor's formatting", () => {
    const html =
      '<h2>Plan</h2><p><strong>b</strong> <em>i</em> <u>u</u> <s>s</s> <code>c</code></p>' +
      '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked"><span></span></label><div><p>done</p></div></li></ul>' +
      "<blockquote><p>q</p></blockquote><hr>";
    const out = cleanDocHtml(html);
    expect(out).toContain("<h2>Plan</h2>");
    expect(out).toContain("<strong>b</strong>");
    expect(out).toContain('data-checked="true"');
    expect(out).toContain('type="checkbox"');
    expect(out).toContain("checked");
    expect(out).toContain("<blockquote>");
  });

  it("drops scripts, handlers and outside pictures", () => {
    const out = cleanDocHtml(
      '<p onclick="x()">hi<script>alert(1)</script></p><img src="https://evil.example/a.png"><img src="/doc/abc/image/def" onerror="x()"><a href="javascript:alert(1)">l</a>',
    );
    expect(out).not.toMatch(/script|onclick|onerror|evil|javascript/);
    expect(out).toContain('<img src="/doc/abc/image/def" />');
  });

  it("opens links in a new tab", () => {
    expect(cleanDocHtml('<p><a href="https://example.com">x</a></p>')).toContain('target="_blank"');
  });

  it("shows older plain text safely", () => {
    expect(safeDocHtml("<script>x</script>\nline")).toBe("<p>&lt;script&gt;x&lt;/script&gt;</p><p>line</p>");
  });
});

describe("pictures in files", () => {
  const repo = () => new FileRepository(path.join(mkdtempSync(path.join(tmpdir(), "quanify-")), "db.json"));

  it("keeps a picture with its file and drops it with the file", async () => {
    const r = repo();
    const theme = await r.createTheme("T");
    const doc = await r.createDoc({ themeId: theme.id, folderId: null, title: "D", kind: "note" });
    const { id } = await r.saveDocImage(doc.id, "data:image/png;base64,AAAA");
    expect(await r.getDocImage(id)).toEqual({ docId: doc.id, dataUrl: "data:image/png;base64,AAAA" });
    await r.deleteDoc(doc.id);
    expect(await r.getDocImage(id)).toBeNull();
  });

  it("refuses a picture for a file that isn't there, and odd ids", async () => {
    const r = repo();
    await expect(r.saveDocImage("nope", "data:image/png;base64,AAAA")).rejects.toThrow();
    expect(await r.getDocImage("../db")).toBeNull();
  });
});
