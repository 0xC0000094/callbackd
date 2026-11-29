// Run as a child process by ssrf-rebinding.test.js. A host whose only address is a public IPv6 address. On a machine
// with no IPv6 route, the connect fails at once; both guards must report that as an error, and the process must not
// crash. It prints one line per guard and exits 0.
import dns from "node:dns/promises";

dns.lookup = async () => [{ address: "2001:4860:4860::8888", family: 6 }];
const site = await import("../../api/_lib.js");
const skill = await import("../../skill/callbackd/scripts/lookups.mjs");

try {
  await site.safeFetch("http://v6only.example/", { method: "head", timeout: 3000 });
  console.log("website: connected");
} catch (e) {
  console.log(`website: handled ${e.code || e.message}`);
}
console.log(`skill: ${JSON.stringify(await skill.LOOKUPS.fetch_url_headers({ url: "http://v6only.example/" }))}`);
