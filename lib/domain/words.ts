import { toPlainText } from "./richtext";

/** Count words in the owner's writing. Works for English and Vietnamese (space-separated syllables). */
export function wordCount(text: string): number {
  const trimmed = toPlainText(text).trim();
  return trimmed ? trimmed.split(/\s+/u).length : 0;
}
