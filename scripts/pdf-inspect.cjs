// Minimal PDF inspector: lists pages and whether their content streams have
// any drawing/text operators (Chromium writes one content stream per page).
// Usage: node scripts/pdf-inspect.cjs <file.pdf>
const fs = require('fs');
const zlib = require('zlib');

const file = process.argv[2];
const buf = fs.readFileSync(file);
const raw = buf.toString('latin1');

// Map object number -> body
const objs = new Map();
const re = /(\d+) 0 obj\b/g;
let m;
while ((m = re.exec(raw)) !== null) {
  const num = Number(m[1]);
  const end = raw.indexOf('endobj', m.index);
  if (end !== -1) objs.set(num, raw.slice(m.index, end + 6));
}

// Map object number -> inflated stream bytes
function streamOf(num) {
  const body = objs.get(num);
  if (!body) return null;
  const s = body.indexOf('stream');
  if (s === -1) return null;
  let start = s + 6;
  if (body[start] === '\r') start++;
  if (body[start] === '\n') start++;
  const e = body.lastIndexOf('endstream');
  if (e === -1) return null;
  const bytes = buf.subarray(0, 0); // placeholder
  // Locate absolute offset of this object's body inside the file
  const absStart = raw.indexOf(body.slice(0, 80));
  const dataStart = absStart + start;
  const dataEnd = absStart + e;
  const slice = buf.subarray(dataStart, dataEnd);
  if (/FlateDecode/.test(body.slice(0, s))) {
    try {
      return zlib.inflateSync(slice).toString('latin1');
    } catch (err) {
      return `(inflate failed: ${err.message})`;
    }
  }
  return slice.toString('latin1');
}

const pages = [];
for (const [num, body] of objs) {
  if (/\/Type\s*\/Page\b/.test(body) && !/\/Type\s*\/Pages\b/.test(body)) {
    const refs = [...body.matchAll(/\/Contents\s+(\d+) 0 R/g)].map((x) => Number(x[1]));
    const media = (body.match(/\/MediaBox\s*\[([^\]]+)\]/) || [])[1] || '';
    pages.push({ num, refs, media: media.trim() });
  }
}

console.log(`file: ${file} (${buf.length} bytes), pages: ${pages.length}`);
pages.forEach((p, i) => {
  let total = 0;
  let ops = { text: 0, path: 0, image: 0 };
  for (const r of p.refs) {
    const content = streamOf(r);
    if (content == null) continue;
    total += content.length;
    ops.text += (content.match(/\bTj\b|\bTJ\b/g) || []).length;
    ops.path += (content.match(/\bre\b|\bm\b|\bl\b|\f\b/g) || []).length;
    ops.image += (content.match(/\bBI\b/g) || []).length;
  }
  console.log(
    `  page ${i + 1} (obj ${p.num}, MediaBox [${p.media}]): streamBytes=${total} textOps=${ops.text} pathOps=${ops.path} imageOps=${ops.image}`
  );
});
