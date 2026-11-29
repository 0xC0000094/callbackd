<!-- Generated from app/src/rubric.js and app/api/ by app/scripts/build-skill-refs.mjs. Do not edit. -->

# The callbackd rubric

## Categories

| # | Id | Label | Short label | What it asks |
|---|---|---|---|---|
| 1 | `company_legitimacy` | Company Legitimacy | Company | Does the company appear to be a real, verifiable organization |
| 2 | `size_claim_accuracy` | Size Claim Accuracy | Size | Does the claimed or implied company size seem consistent and credible |
| 3 | `role_coherence` | Role Coherence | Role | Does the job title match the described responsibilities |
| 4 | `keyword_believability` | Keyword Believability | Skills | Do the required skills make sense together for this role and level |
| 5 | `remote_claim_validity` | Remote Claim Validity | Remote | Is the remote claim genuine or are there hidden location restrictions |
| 6 | `salary_realism` | Salary Realism | Salary | Is compensation present, specific, and realistic for this role and market |
| 7 | `effort_asymmetry` | Effort Asymmetry | Effort | Is the application process reasonable relative to the role level |
| 8 | `compensation_red_flags` | Compensation Red Flags | Comp flags | Are there concerning compensation structures (commission only, unpaid trial, equity only, vague competitive salary) |
| 9 | `posting_specificity` | Posting Specificity | Detail | Are responsibilities specific and detailed or generic filler |

## Scores

| Id | Label | Color |
|---|---|---|
| `green` | Green | green (#10b981) |
| `yellow` | Yellow | amber (#f59e0b) |
| `red` | Red | red (#f43f5e) |

## Overall verdicts

| Id | Label | Icon | Color |
|---|---|---|---|
| `likely_legitimate` | Likely Legitimate | ✓ | green (#10b981) |
| `needs_scrutiny` | Needs Scrutiny | ! | amber (#f59e0b) |
| `high_risk` | High Risk | ✕ | red (#f43f5e) |

## Work arrangements

| Id | Label |
|---|---|
| `remote` | Remote |
| `hybrid` | Hybrid |
| `in_person` | In-person |
| `unclear` | Unclear |

## Deep Research checks

| Group | Signal | Lookup |
|---|---|---|
| Identity & authorship | WHOIS lookup | `lookup_domain_registration` |
| Identity & authorship | Registry match | web search |
| Identity & authorship | Recruiter graph | web search |
| Identity & authorship | Copy novelty | web search |
| Posting provenance | Snapshot trace | `lookup_wayback_history` |
| Posting provenance | Repost diff | web search |
| Posting provenance | Community signal | web search |
| Posting provenance | Server hints | `fetch_url_headers` |
| Compensation reality | Comp percentile | web search |
| Compensation reality | Equity sanity | web search |
| Compensation reality | Scope ratio | web search |
| Compensation reality | Process fees | web search |
| Company viability | Product surface | web search |
| Company viability | Founder graph | web search |
| Company viability | Funding ledger | web search |
| Company viability | Code activity | web search |

Check statuses:

| Id | Label | Color |
|---|---|---|
| `clear` | Clear | green (#10b981) |
| `flag` | Flag | red (#f43f5e) |
| `inconclusive` | Inconclusive | amber (#f59e0b) |
| `skipped` | Not checked | gray (#d4d4d8) |
