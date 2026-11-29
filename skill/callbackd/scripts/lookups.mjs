// The callbackd website's three Deep Research lookups, for the skill. Node 18 or newer; no packages.
//   node scripts/lookups.mjs lookup_domain_registration '{"domain":"example.com"}'
//   node scripts/lookups.mjs lookup_wayback_history '{"url":"https://example.com/jobs"}'
//   node scripts/lookups.mjs fetch_url_headers '{"url":"https://example.com/jobs"}'
// It prints one JSON object. The addresses it refuses are in address-guard.mjs, which the website uses too.
import http from "node:http";
import https from "node:https";
import { fileURLToPath } from "node:url";
import { isPrivateIp, pinnedLookup, resolveSafe } from "./address-guard.mjs";

const USER_AGENT = "callbackd-skill/1.0";

export { isPrivateIp };

export async function assertSafeUrl(rawUrl) {
  return (await resolveSafe(rawUrl))?.url ?? null;
}

async function getJson(url, timeout = 8000) {
  const resp = await fetch(url, { headers: { Accept: "application/rdap+json, application/json", "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(timeout) });
  if (!resp.ok) {
    const err = new Error(`status ${resp.status}`);
    err.status = resp.status;
    throw err;
  }
  return resp.json();
}

// A HEAD request that connects to exactly the address that resolveSafe checked, for each redirect hop.
function headOnce(checked, timeout) {
  const { url } = checked;
  const client = url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const req = client.request(
      { method: "HEAD", protocol: url.protocol, hostname: url.hostname.replace(/^\[|\]$/g, ""), port: url.port || undefined,
        path: url.pathname + url.search, headers: { "User-Agent": USER_AGENT }, lookup: pinnedLookup(checked.answers), agent: false, timeout },
      (res) => { res.resume(); resolve({ status: res.statusCode, headers: res.headers }); },
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
    req.end();
  });
}

async function safeHead(startUrl, timeout = 8000) {
  let current = startUrl;
  for (let hop = 0; hop < 5; hop++) {
    const checked = await resolveSafe(current);
    if (!checked) throw new Error("blocked-url");
    const resp = await headOnce(checked, timeout);
    const location = resp.headers.location;
    if (resp.status >= 300 && resp.status < 400 && location) {
      current = new URL(location, checked.url).toString();
      continue;
    }
    if (resp.status >= 400) throw new Error(`status ${resp.status}`);
    return resp;
  }
  throw new Error("too-many-redirects");
}

export const LOOKUPS = {
  async lookup_domain_registration({ domain }) {
    const clean = String(domain || "").trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0].replace(/^www\./, "");
    if (!clean || !clean.includes(".")) return { found: false, reason: "no valid domain provided" };
    try {
      const data = await getJson(`https://rdap.org/domain/${clean}`);
      const eventDate = (action) => data.events?.find((e) => e.eventAction === action)?.eventDate || null;
      const registered = eventDate("registration");
      return {
        found: true,
        domain: clean,
        registeredDate: registered,
        ageInDays: registered ? Math.floor((Date.now() - new Date(registered).getTime()) / 86400000) : null,
        expiresDate: eventDate("expiration"),
        lastChangedDate: eventDate("last changed"),
        nameservers: (data.nameservers || []).map((n) => n.ldhName).filter(Boolean),
        registrar: data.entities?.find((e) => e.roles?.includes("registrar"))?.vcardArray?.[1]?.find((f) => f[0] === "fn")?.[3] || null,
      };
    } catch (err) {
      return { found: false, domain: clean, reason: err.status === 404 ? "domain not registered" : "rdap lookup failed" };
    }
  },

  async lookup_wayback_history({ url }) {
    const target = String(url || "").trim();
    if (!target) return { found: false, reason: "no url provided" };
    const closest = async (ts) => {
      const q = new URLSearchParams({ url: target, timestamp: ts });
      const data = await getJson(`https://archive.org/wayback/available?${q}`);
      return data?.archived_snapshots?.closest || null;
    };
    const fmt = (t) => (t ? `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}` : null);
    try {
      const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const [first, last] = await Promise.all([closest("19960101"), closest(today)]);
      if (!first && !last) return { found: false, url: target, reason: "never archived" };
      return { found: true, url: target, firstSeen: fmt(first?.timestamp), lastSeen: fmt(last?.timestamp) };
    } catch {
      return { found: false, reason: "wayback lookup failed", url: target };
    }
  },

  async fetch_url_headers({ url }) {
    try {
      const resp = await safeHead(url);
      const h = (k) => resp.headers[k] || null;
      return { ok: true, status: resp.status, lastModified: h("last-modified"), etag: h("etag"), server: h("server"), contentType: h("content-type") };
    } catch (err) {
      return { ok: false, reason: err.message === "blocked-url" ? "url is not a public host" : "could not fetch headers (host may reject HEAD requests)" };
    }
  },
};

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [name, json = "{}"] = process.argv.slice(2);
  if (!LOOKUPS[name]) {
    console.log(JSON.stringify({ ok: false, reason: `unknown lookup ${name}; use lookup_domain_registration, lookup_wayback_history, or fetch_url_headers` }));
    process.exit(2);
  }
  console.log(JSON.stringify(await LOOKUPS[name](JSON.parse(json))));
}
