import { assertAllowedOrigin } from "./_lib.js";
import { availableProviders } from "./_providers.js";

export default function handler(req, res) {
  if (!assertAllowedOrigin(req, res)) return;
  res.setHeader("Cache-Control", "private, no-store");
  res.status(200).json({ providers: availableProviders(req) });
}
