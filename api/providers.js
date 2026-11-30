import { assertAllowedOrigin } from "./_lib.js";
import { quickCheckRoute } from "./_providers.js";

export default function handler(req, res) {
  if (!assertAllowedOrigin(req, res)) return;
  res.setHeader("Cache-Control", "private, no-store");
  // deepResearch tells the page whether Deep Research runs live here (only with the paid key; no free provider fits).
  // providers is the route that a Quick Check from this visitor takes (quickCheckRoute), in order; the page builds the
  // fine print from it.
  res.status(200).json({ providers: quickCheckRoute(req).providers, deepResearch: Boolean(process.env.ANTHROPIC_API_KEY) });
}
