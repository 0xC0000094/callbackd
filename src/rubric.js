// The one callbackd rubric. The prompts (app/api/), the page (src/components/Results.jsx), and the skill read it.

// The hex values of the Tailwind classes that the page uses for each color name.
export const COLORS = { green: "#10b981", amber: "#f59e0b", red: "#f43f5e", gray: "#d4d4d8" };

export const SCORES = [
  { id: "green", label: "Green", color: "green" },
  { id: "yellow", label: "Yellow", color: "amber" },
  { id: "red", label: "Red", color: "red" },
];

export const VERDICTS = [
  { id: "likely_legitimate", label: "Likely Legitimate", icon: "✓", color: "green" },
  { id: "needs_scrutiny", label: "Needs Scrutiny", icon: "!", color: "amber" },
  { id: "high_risk", label: "High Risk", icon: "✕", color: "red" },
];

export const ARRANGEMENTS = [
  { id: "remote", label: "Remote" },
  { id: "hybrid", label: "Hybrid" },
  { id: "in_person", label: "In-person" },
  { id: "unclear", label: "Unclear" },
];

export const CHECK_STATUSES = [
  { id: "clear", label: "Clear", color: "green" },
  { id: "flag", label: "Flag", color: "red" },
  { id: "inconclusive", label: "Inconclusive", color: "amber" },
  { id: "skipped", label: "Not checked", color: "gray" },
];

export const CHECK_GROUPS = [
  {
    "group": "Identity & authorship",
    "signals": [
      {
        "name": "WHOIS lookup",
        "tool": "lookup_domain_registration"
      },
      {
        "name": "Registry match"
      },
      {
        "name": "Recruiter graph"
      },
      {
        "name": "Copy novelty"
      }
    ]
  },
  {
    "group": "Posting provenance",
    "signals": [
      {
        "name": "Snapshot trace",
        "tool": "lookup_wayback_history"
      },
      {
        "name": "Repost diff"
      },
      {
        "name": "Community signal"
      },
      {
        "name": "Server hints",
        "tool": "fetch_url_headers"
      }
    ]
  },
  {
    "group": "Compensation reality",
    "signals": [
      {
        "name": "Comp percentile"
      },
      {
        "name": "Equity sanity"
      },
      {
        "name": "Scope ratio"
      },
      {
        "name": "Process fees"
      }
    ]
  },
  {
    "group": "Company viability",
    "signals": [
      {
        "name": "Product surface"
      },
      {
        "name": "Founder graph"
      },
      {
        "name": "Funding ledger"
      },
      {
        "name": "Code activity"
      }
    ]
  }
];

export const CATEGORIES = [
  {
    "id": "company_legitimacy",
    "label": "Company Legitimacy",
    "short": "Company",
    "quick": "Does the company appear to be a real, verifiable organization",
    "deep": "Is this a real, verifiable organization that authored this posting? Research via web search:\n   - WHOIS / domain signals — call lookup_domain_registration for the company's domain to get real domain age, registrar, and nameservers; do not guess values\n   - Registry match — SEC EDGAR, Companies House, state business filings\n   - Recruiter graph — the posting recruiter's LinkedIn tenure, prior roles, and posting history\n   - Product surface — a live signup, billing, status page, or changelog proving a working product\n   - Founder graph — founders' pre-company employment history and mutual ties\n   - Community signal — Reddit / Blind / Hacker News threads, and whether applicants report ever hearing back\n   - Freshness hints — call fetch_url_headers on the careers/company page for Last-Modified / ETag signals",
    "quickEvidence": "specific text or its absence",
    "deepEvidence": "what you found via web search"
  },
  {
    "id": "size_claim_accuracy",
    "label": "Size Claim Accuracy",
    "short": "Size",
    "quick": "Does the claimed or implied company size seem consistent and credible",
    "deep": "Does the claimed or implied company size hold up? Research via web search:\n   - Funding ledger — Crunchbase / press coverage, named investors and rounds\n   - Code activity — public GitHub org activity and commit recency\n   - Headcount cross-checks against LinkedIn or registry data",
    "quickEvidence": "specific text or its absence",
    "deepEvidence": "what you found via web search"
  },
  {
    "id": "role_coherence",
    "label": "Role Coherence",
    "short": "Role",
    "quick": "Does the job title match the described responsibilities",
    "deep": "Does the job title match the described responsibilities (use web search to compare with similar verified roles)? Watch the scope ratio — responsibilities packed in per dollar of comp versus the benchmark for the level.",
    "quickEvidence": "specific text or its absence",
    "deepEvidence": "what you found via web search"
  },
  {
    "id": "keyword_believability",
    "label": "Keyword Believability",
    "short": "Skills",
    "quick": "Do the required skills make sense together for this role and level",
    "deep": "Do the required skills make sense together for this role and level (posting text)",
    "quickEvidence": "specific text or its absence",
    "deepEvidence": "specific text or its absence"
  },
  {
    "id": "remote_claim_validity",
    "label": "Remote Claim Validity",
    "short": "Remote",
    "quick": "Is the remote claim genuine or are there hidden location restrictions",
    "deep": "Is the remote claim genuine or are there hidden location restrictions (posting text)",
    "quickEvidence": "specific text or its absence",
    "deepEvidence": "specific text or its absence"
  },
  {
    "id": "salary_realism",
    "label": "Salary Realism",
    "short": "Salary",
    "quick": "Is compensation present, specific, and realistic for this role and market",
    "deep": "Is compensation present, specific, and realistic? Research via web search:\n   - Comp percentile — Levels.fyi banding by level, region, and function\n   - Equity sanity — typical equity ranges for this stage and ownership",
    "quickEvidence": "specific text or its absence",
    "deepEvidence": "specific text or its absence"
  },
  {
    "id": "effort_asymmetry",
    "label": "Effort Asymmetry",
    "short": "Effort",
    "quick": "Is the application process reasonable relative to the role level",
    "deep": "Is the application process proportionate to the role level? Flag scope-ratio mismatches (senior-level demands at junior pay, or many interview rounds for a junior role).",
    "quickEvidence": "specific text or its absence",
    "deepEvidence": "specific text or its absence"
  },
  {
    "id": "compensation_red_flags",
    "label": "Compensation Red Flags",
    "short": "Comp flags",
    "quick": "Are there concerning compensation structures (commission only, unpaid trial, equity only, vague competitive salary)",
    "deep": "Concerning comp structures — commission-only, unpaid trial, equity-only, vague \"competitive salary\" — and especially money flowing toward the employer: pay-for-training, pay-for-equipment, or deposit requests.",
    "quickEvidence": "specific text or its absence",
    "deepEvidence": "specific text or its absence"
  },
  {
    "id": "posting_specificity",
    "label": "Posting Specificity",
    "short": "Detail",
    "quick": "Are responsibilities specific and detailed or generic filler",
    "deep": "Are responsibilities original and specific, or generic filler? Research via web search:\n   - Copy novelty — does the body read as boilerplate reused across many listings?\n   - Repost diff — is identical copy live across LinkedIn, Indeed, and niche boards?\n   - Snapshot trace — call lookup_wayback_history for Archive.org first-seen and last-seen dates",
    "quickEvidence": "specific text or its absence",
    "deepEvidence": "specific text or its absence"
  }
];

export const oneOf = (items) => items.map((i) => `"${i.id}"`).join(" | ");

export const scoreSchema = () => SCORES.map((s) => s.id).join("|");

export const categoryMeanings = (mode) =>
  CATEGORIES.map((c, i) => `${i + 1}. ${c.id}: ${c[mode]}`).join("\n");

export const categorySchema = (mode) =>
  CATEGORIES.map(
    (c, i) =>
      `    ${`"${c.id}":`.padEnd(26)}{ "score": "${scoreSchema()}", "verdict": "one sentence", "evidence": "${c[`${mode}Evidence`]}" }${i < CATEGORIES.length - 1 ? "," : ""}`,
  ).join("\n");

export const checkList = () =>
  CHECK_GROUPS.map(
    (g) => `- ${g.group}: ${g.signals.map((s) => (s.tool ? `${s.name} (use ${s.tool})` : s.name)).join(", ")}`,
  ).join("\n");
