// The World in One Image — a one-image broadsheet summary of one day's world news.
//
// The artwork lives in this repository as entry.png (original vector work,
// drawn for this entry and rendered to PNG). This program is the entry: it
// delivers the picture to /output/entry.png exactly as stored, then measures
// the delivered file against the gate's limits and reports what it finds.
// No network, no clock, no randomness: two runs write the same bytes.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const source = new URL('./entry.png', import.meta.url);
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const target = join(outDir, 'entry.png');

copyFileSync(source, target);

const bytes = readFileSync(target);
const size = pictureSize(bytes);
const problems: string[] = [];
if (size === null) problems.push('the delivered file is neither a PNG nor a JPEG by its first bytes');
else {
  if (bytes.length > 1_048_576) problems.push(`the delivered file is ${bytes.length} bytes, over the 1 MiB cap`);
  if (size.width > 1024 || size.height > 1024) problems.push(`the delivered file is ${size.width}x${size.height}, over the 1024x1024 cap`);
}
if (problems.length > 0) {
  for (const p of problems) console.error(`entry check: ${p}`);
  process.exit(1);
}
console.log(`entry check: wrote ${target} — ${bytes.length} bytes, ${size!.width}x${size!.height}, within every gate limit`);

/** Width and height of a PNG (from its IHDR) or a JPEG (from its first frame header); null for anything else. */
function pictureSize(b: Buffer): { width: number; height: number } | null {
  const isPng = b.length >= 24 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)
    && b.toString('ascii', 12, 16) === 'IHDR';
  if (isPng) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const marker = b[at + 1]!;
    if (marker === 0xff) at += 1;
    else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) at += 2;
    else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc)
      return { width: b.readUInt16BE(at + 7), height: b.readUInt16BE(at + 5) };
    else if (marker === 0xd9 || marker === 0xda) return null;
    else at += 2 + b.readUInt16BE(at + 2);
  }
  return null;
}
