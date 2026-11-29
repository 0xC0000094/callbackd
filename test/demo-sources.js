// The one allowlist for sources in the saved demo results: reference sites that are not about a posting's
// company (the manager's decision, 2026-11-29). Fictional names use the reserved .example domain.
export const ALLOWED_SOURCE_DOMAINS = ["archive.org", "rdap.org", "levels.fyi", "sec.gov", "bls.gov", "ftc.gov", "opencorporates.com", "company-information.service.gov.uk"];

export function allowedDomain(host) {
  const h = host.toLowerCase();
  return h === "example" || h.endsWith(".example") || ["example.com", "example.org", "example.net"].includes(h) || ALLOWED_SOURCE_DOMAINS.some((d) => h === d || h.endsWith(`.${d}`));
}
