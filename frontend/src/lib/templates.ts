/**
 * Loads the agreement templates from this repository's `templates/` directory.
 *
 * Server-only: it touches the filesystem. The templates are the dataset
 * curated in PREL-2 and are the single source of truth for the agreement
 * text -- nothing here keeps its own copy of the wording.
 */

import { readFile } from "node:fs/promises";
import path from "node:path";

import type { MndaTemplates } from "./fill";

/** `templates/` sits next to `frontend/` at the repository root. */
const TEMPLATES_DIR = path.join(process.cwd(), "..", "templates");

const MUTUAL_NDA_FILES = {
  coverPage: "mutual-nda-coverpage.md",
  standardTerms: "mutual-nda.md",
} as const;

/**
 * Reads the Mutual NDA cover page and standard terms.
 *
 * @throws if either file is missing, which means the app is running outside
 * the repository layout it expects -- better to fail the render than to show
 * an agreement with no terms in it.
 */
export async function loadMutualNdaTemplates(): Promise<MndaTemplates> {
  const [coverPage, standardTerms] = await Promise.all([
    readTemplate(MUTUAL_NDA_FILES.coverPage),
    readTemplate(MUTUAL_NDA_FILES.standardTerms),
  ]);
  return { coverPage, standardTerms };
}

async function readTemplate(fileName: string): Promise<string> {
  const filePath = path.join(TEMPLATES_DIR, fileName);
  try {
    return await readFile(filePath, "utf8");
  } catch (cause) {
    throw new Error(
      `Could not read the agreement template at ${filePath}. ` +
        "The frontend expects to run from the repository's frontend/ directory, " +
        "with the templates/ directory alongside it.",
      { cause },
    );
  }
}
