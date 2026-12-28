import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The agreement templates live in ../templates (see PREL-2), outside this
  // package. They are read at request time by src/lib/templates.ts, so the
  // directory has to be traced into the standalone build output.
  outputFileTracingIncludes: {
    "/": ["../templates/mutual-nda.md", "../templates/mutual-nda-coverpage.md"],
  },
};

export default nextConfig;
