import { renderMarkdown } from "@/lib/markdown";
import type { FilledMnda } from "@/lib/fill";

interface NdaDocumentProps {
  agreement: FilledMnda;
}

/**
 * The completed agreement: cover page followed by the standard terms, each on
 * its own printed page. The markdown comes from the templates and from
 * `fill.ts`, which escapes everything the user typed, so rendering it as HTML
 * is safe here.
 */
export function NdaDocument({ agreement }: NdaDocumentProps) {
  return (
    <article className="document" aria-label="Completed mutual NDA">
      <section
        className="document-page"
        dangerouslySetInnerHTML={{ __html: renderMarkdown(agreement.coverPage) }}
      />
      <section
        className="document-page document-page--break"
        dangerouslySetInnerHTML={{
          __html: renderMarkdown(agreement.standardTerms),
        }}
      />
    </article>
  );
}
