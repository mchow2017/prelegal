/**
 * Renders agreement markdown to HTML for display and printing.
 *
 * GFM is on by default in marked, which the templates need: the cover page
 * uses tables for the signature block and task lists for its either/or
 * choices. Inline HTML is deliberately passed through -- the templates contain
 * `<label>` hints, and `fill.ts` injects `<span>` markers around supplied
 * values.
 *
 * Safety: `fill.ts` escapes both HTML and markdown punctuation in everything
 * the user types, so user input reaches this function as inert text and
 * cannot introduce markup or links.
 */

import { marked } from "marked";

marked.use({
  renderer: {
    /**
     * Task-list boxes are drawn as glyphs rather than the `<input>` marked
     * emits by default. Markdown task lists are *disabled* inputs, which
     * Chrome prints grey-on-grey, and styling them needs `::after`, which
     * Firefox does not render on form controls. A glyph prints identically
     * everywhere and carries its own accessible name.
     */
    checkbox({ checked }) {
      const label = checked ? "Selected" : "Not selected";
      const glyph = checked ? "\u2612" : "\u2610";
      return `<span class="checkbox" role="img" aria-label="${label}">${glyph}</span>`;
    },
  },
});

export function renderMarkdown(markdown: string): string {
  return marked.parse(markdown, { async: false });
}
