// Packs app/skill/callbackd into dist-skill/callbackd-skill.zip, with the callbackd folder at the ZIP's root. One
// package serves claude.ai (upload), Cowork (through claude.ai), and Claude Code (unzip into a skills folder).
// The ZIP is stored (no compression) with fixed dates, so the same folder always gives the same bytes.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

export function skillZip(root = new URL("../skill/", import.meta.url).pathname, folder = "callbackd") {
  const walk = (dir) => readdirSync(dir).sort().flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
  const files = walk(join(root, folder)).map((p) => ({ name: relative(root, p).split("\\").join("/"), data: readFileSync(p) }));
  const parts = [], central = [];
  let offset = 0;
  const DOS_DATE = 0x0021; // 1980-01-01
  for (const f of files) {
    const name = Buffer.from(f.name, "utf8");
    const crc = crc32(f.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10); local.writeUInt16LE(DOS_DATE, 12); local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(f.data.length, 18); local.writeUInt32LE(f.data.length, 22); local.writeUInt16LE(name.length, 26); local.writeUInt16LE(0, 28);
    parts.push(local, name, f.data);
    const head = Buffer.alloc(46);
    head.writeUInt32LE(0x02014b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(20, 6); head.writeUInt16LE(0x0800, 8); head.writeUInt16LE(0, 10);
    head.writeUInt16LE(0, 12); head.writeUInt16LE(DOS_DATE, 14); head.writeUInt32LE(crc, 16); head.writeUInt32LE(f.data.length, 20);
    head.writeUInt32LE(f.data.length, 24); head.writeUInt16LE(name.length, 28); head.writeUInt16LE(0, 30); head.writeUInt16LE(0, 32);
    head.writeUInt16LE(0, 34); head.writeUInt16LE(0, 36); head.writeUInt32LE(0, 38); head.writeUInt32LE(offset, 42);
    central.push(head, name);
    offset += 30 + name.length + f.data.length;
  }
  const centralSize = central.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12); end.writeUInt32LE(offset, 16);
  return { zip: Buffer.concat([...parts, ...central, end]), files: files.map((f) => f.name) };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const out = new URL("../dist-skill/", import.meta.url).pathname;
  mkdirSync(out, { recursive: true });
  const { zip, files } = skillZip();
  writeFileSync(join(out, "callbackd-skill.zip"), zip);
  console.log(`dist-skill/callbackd-skill.zip: ${files.length} files, ${zip.length} bytes`);
}
