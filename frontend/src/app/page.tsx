import { NdaCreator } from "@/components/NdaCreator";
import { todayIso } from "@/lib/mnda";
import { loadMutualNdaTemplates } from "@/lib/templates";

/**
 * Reads the agreement templates on the server and hands the raw markdown to
 * the client, which fills it in as the user types. Rendered per request so an
 * edit to `templates/` shows up without a rebuild.
 */
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const templates = await loadMutualNdaTemplates();
  return <NdaCreator templates={templates} today={todayIso()} />;
}
