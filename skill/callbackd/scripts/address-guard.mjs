// The one list of addresses that callbackd never requests: the website's server (app/api/_lib.js) and the skill's
// lookups (scripts/lookups.mjs) both use isPrivateIp from this file.
import dns from "node:dns/promises";
import net from "node:net";

// [first address, prefix length]
export const BLOCKED_IPV4 = [
  ["0.0.0.0", 8], // "this network"
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // shared address space (CGNAT)
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local, cloud metadata
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // documentation (TEST-NET-1)
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // documentation (TEST-NET-2)
  ["203.0.113.0", 24], // documentation (TEST-NET-3)
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved, and the broadcast address
];

export const BLOCKED_IPV6 = [
  ["::", 96], // unspecified, loopback, and IPv4-compatible
  ["::ffff:0:0", 96], // IPv4-mapped
  ["64:ff9b::", 96], // NAT64
  ["64:ff9b:1::", 48], // local-use NAT64
  ["2001::", 32], // Teredo
  ["2002::", 16], // 6to4
  ["2001:db8::", 32], // documentation
  ["fc00::", 7], // unique local
  ["fe80::", 10], // link-local
  ["fec0::", 10], // site-local (deprecated)
  ["ff00::", 8], // multicast
];

const v4 = (ip) => ip.split(".").reduce((n, part) => n * 256 + Number(part), 0);

// An IPv6 address as eight 16-bit numbers. An IPv4 part at the end (::ffff:127.0.0.1) becomes the last two.
function v6(ip) {
  let s = ip.toLowerCase().split("%")[0];
  const dotted = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) {
    const n = v4(dotted[1]);
    s = s.slice(0, -dotted[1].length) + `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`;
  }
  const [head, tail] = s.split("::");
  const a = head ? head.split(":") : [];
  const b = tail !== undefined && tail !== "" ? tail.split(":") : [];
  const fill = s.includes("::") ? Array(8 - a.length - b.length).fill("0") : [];
  return [...a, ...fill, ...b].map((h) => parseInt(h, 16));
}

function inV6(words, [base, prefix]) {
  const b = v6(base);
  for (let i = 0, bits = prefix; bits > 0; i++, bits -= 16) {
    const mask = bits >= 16 ? 0xffff : (0xffff << (16 - bits)) & 0xffff;
    if ((words[i] & mask) !== (b[i] & mask)) return false;
  }
  return true;
}

export function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const n = v4(ip);
    return BLOCKED_IPV4.some(([base, prefix]) => Math.floor(n / 2 ** (32 - prefix)) === Math.floor(v4(base) / 2 ** (32 - prefix)));
  }
  if (net.isIPv6(ip)) {
    const words = v6(ip);
    return words.length !== 8 || words.some((w) => !(w >= 0 && w <= 0xffff)) || BLOCKED_IPV6.some((r) => inV6(words, r));
  }
  return true;
}

// Checks a URL once: http or https only, no localhost, and every address of its host public. Returns the URL and the
// checked addresses (IPv4 first), or null. A request must then connect to exactly that address (see pinnedLookup), so that a second
// DNS answer (DNS rebinding) cannot send it to a private address.
export async function resolveSafe(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost") return null;
  let answers;
  if (net.isIP(host)) answers = [{ address: host, family: net.isIP(host) }];
  else {
    try {
      answers = await dns.lookup(host, { all: true });
    } catch {
      return null;
    }
  }
  if (answers.length === 0 || answers.some((a) => isPrivateIp(a.address))) return null;
  const checked = [...answers.filter((a) => a.family === 4), ...answers.filter((a) => a.family !== 4)];
  return { url, answers: checked };
}

// A lookup function for an HTTP agent or request that answers only with the addresses that resolveSafe checked. It
// answers on the next tick: an immediate connect error (for example, no IPv6 route) must reach the request's error
// listener instead of crashing the process. Asked for all addresses, it gives all checked ones, so a failed connect
// moves on to the next checked address and never to an unchecked one.
export const pinnedLookup = (answers) => (hostname, options, callback) => {
  const cb = typeof options === "function" ? options : callback;
  const all = typeof options === "object" && options !== null && options.all;
  process.nextTick(() => (all ? cb(null, answers.map(({ address, family }) => ({ address, family }))) : cb(null, answers[0].address, answers[0].family)));
};
