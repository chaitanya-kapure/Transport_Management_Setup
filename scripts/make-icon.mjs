// Generates build/icon.ico (256x256) without any image tooling:
// draws a green rounded-square with a white truck glyph, encodes a PNG,
// then wraps it in a single-image ICO container (PNG-compressed, Vista+).
import zlib from 'zlib';
import fs from 'fs';
import path from 'path';
import pngToIco from 'png-to-ico';

const SIZE = 256;
const buf = Buffer.alloc(SIZE * SIZE * 4, 0); // RGBA

function px(x, y, r, g, b, a = 255) {
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
  const i = (y * SIZE + x) * 4;
  const na = a / 255;
  const oa = buf[i + 3] / 255;
  const outA = na + oa * (1 - na);
  if (outA === 0) return;
  buf[i] = Math.round((r * na + buf[i] * oa * (1 - na)) / outA);
  buf[i + 1] = Math.round((g * na + buf[i + 1] * oa * (1 - na)) / outA);
  buf[i + 2] = Math.round((b * na + buf[i + 2] * oa * (1 - na)) / outA);
  buf[i + 3] = Math.round(outA * 255);
}

function fillRect(x0, y0, w, h, [r, g, b]) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) px(x, y, r, g, b);
}

function fillCircle(cx, cy, rad, [r, g, b]) {
  for (let y = Math.floor(cy - rad); y <= cy + rad; y++)
    for (let x = Math.floor(cx - rad); x <= cx + rad; x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 <= rad * rad) px(x, y, r, g, b);
}

// Rounded-rect background
const GREEN = [22, 163, 74];
const DARK = [15, 23, 42];
const WHITE = [255, 255, 255];
const R = 44;
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const dx = x < R ? R - x : x >= SIZE - R ? x - (SIZE - R - 1) : 0;
    const dy = y < R ? R - y : y >= SIZE - R ? y - (SIZE - R - 1) : 0;
    if (dx === 0 && dy === 0) px(x, y, ...GREEN);
    else if (dx * dx + dy * dy <= R * R) px(x, y, ...GREEN);
  }
}

// Truck: cargo box, cabin, hood, wheels
fillRect(44, 92, 104, 76, WHITE); // cargo box
fillRect(152, 116, 56, 52, WHITE); // cabin
fillRect(208, 142, 24, 26, WHITE); // hood
fillRect(44, 92, 104, 10, [15, 23, 42]); // cargo top stripe
fillCircle(90, 176, 24, DARK); // rear wheel
fillCircle(190, 176, 24, DARK); // front wheel
fillCircle(90, 176, 10, WHITE);
fillCircle(190, 176, 10, WHITE);
fillRect(162, 126, 34, 24, [34, 197, 94]); // cabin window (green tint)

// PNG encode
function crc32(data) {
  let c;
  const table = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (const byte of data) crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0; // filter: none
  buf.copy(raw, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
}
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

const outDir = path.resolve('build');
fs.mkdirSync(outDir, { recursive: true });
const pngPath = path.join(outDir, 'icon.png');
fs.writeFileSync(pngPath, png);

const ico = await pngToIco([pngPath]);
fs.writeFileSync(path.join(outDir, 'icon.ico'), ico);
console.log(`Wrote ${pngPath} and build/icon.ico (${ico.length} bytes)`);
