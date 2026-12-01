// "Open in Claude" (#486): claude.ai/new?q= prefills a message, as the Claude help center's own control does. The message
// names the public repository's copy of the prompt at this version's tag (a release makes the tag v<version> from
// package.json's version), because assistants cannot read it from the site. It holds nothing of the visitor.
export const promptSource = (version) => `https://raw.githubusercontent.com/0xC0000094/callbackd/v${version}/public/callbackd-prompt.md`;
export const claudeMessage = (version) =>
  `Read ${promptSource(version)} and run its callbackd Deep Research check, with web search, on this job posting:\n\n[Paste the job posting here]`;
export const claudeLink = (version) => `https://claude.ai/new?q=${encodeURIComponent(claudeMessage(version))}`;
