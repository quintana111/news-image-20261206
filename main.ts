import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const W = 1024;
const H = 1024;
const CREAM = [247, 241, 222];
const INK = [26, 26, 26];
const NAVY = [20, 38, 77];
const RED = [163, 22, 33];
const WHITE = [255, 255, 255];
const SKY = [188, 216, 232];
const TAN = [210, 180, 140];
const SUN = [240, 200, 60];

const buf = new Uint8Array(W * H * 3);
function setPx(x: number, y: number, c: number[]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}
function fillRect(x: number, y: number, w: number, h: number, c: number[]): void {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) setPx(xx, yy, c);
}
function borderRect(x: number, y: number, w: number, h: number, c: number[], t: number): void {
  fillRect(x, y, w, t, c);
  fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c);
  fillRect(x + w - t, y, t, h, c);
}
for (let i = 0; i < W * H; i++) { buf[i * 3] = CREAM[0]; buf[i * 3 + 1] = CREAM[1]; buf[i * 3 + 2] = CREAM[2]; }

// 5x7 bitmap font: each glyph is 7 rows of 5 cells, # = ink pixel.
const FONT: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#..##", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: [".###.", "..#..", "..#..", "..#..", "..#..", "..#..", ".###."],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", ".#.#.", "..#..", "..#..", "..#..", ".#.#.", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
};

const DIGITS: Record<string, string[]> = {
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
};
const PUNCT: Record<string, string[]> = {
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  ",": [".....", ".....", ".....", ".....", ".....", ".##..", ".#..."],
  ";": [".....", ".....", ".##..", ".....", ".##..", ".##..", ".#..."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
  "(": ["...#.", "..#..", ".#...", ".#...", ".#...", "..#..", "...#."],
  ")": [".#...", "..#..", "...#.", "...#.", "...#.", "..#..", ".#..."],
  "/": ["....#", "...#.", "...#.", "..#..", ".#...", ".#...", "#...."],
  "%": ["#...#", "#..#.", "...#.", "..#..", ".#...", "#..#.", "#...#"],
  "$": ["..#..", ".####", "#.#.#", ".###.", "..#.#", "####.", "..#.."],
  "&": [".##..", "#..#.", "#..#.", ".#...", "#.#.#", "#..#.", ".##.#"],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
};
function glyph(ch: string): string[] {
  if (FONT[ch]) return FONT[ch];
  if (DIGITS[ch]) return DIGITS[ch];
  if (PUNCT[ch]) return PUNCT[ch];
  return PUNCT[" "];
}
function charW(scale: number): number { return 6 * scale; }
function measure(text: string, scale: number): number {
  return text.length * charW(scale) - scale;
}
function drawText(text: string, x: number, y: number, scale: number, color: number[], bold = false): void {
  let cx = x;
  for (const ch of text) {
    const g = glyph(ch.toUpperCase());
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
      if (g[r][c] === "#") {
        fillRect(cx + c * scale, y + r * scale, scale, scale, color);
        if (bold) fillRect(cx + c * scale + 1, y + r * scale, scale, scale, color);
      }
    }
    cx += charW(scale);
  }
}
function drawTextCentred(text: string, cx: number, y: number, scale: number, color: number[], bold = false): void {
  drawText(text, cx - Math.floor(measure(text, scale) / 2), y, scale, color, bold);
}
function wrap(text: string, maxWidth: number, scale: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const trial = cur ? cur + " " + w : w;
    if (measure(trial, scale) <= maxWidth) { cur = trial; continue; }
    if (cur) lines.push(cur);
    cur = w;
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawWrapped(text: string, x: number, y: number, maxWidth: number, scale: number, color: number[], pitch: number, maxLines: number): void {
  const lines = wrap(text, maxWidth, scale).slice(0, maxLines);
  lines.forEach((ln, i) => drawText(ln, x, y + i * pitch, scale, color));
}

const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePng(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    const src = Buffer.from(buf.buffer, buf.byteOffset + y * W * 3, W * 3);
    src.copy(raw, y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0)),
  ]);
}

// Masthead
fillRect(0, 0, W, 104, NAVY);
drawTextCentred("THE SUNDAY DESK", 512, 24, 8, WHITE, true);
fillRect(0, 106, W, 3, RED);
drawText("SUNDAY 6 DECEMBER 2026", 24, 116, 2, INK);
drawTextCentred("WORLD NEWS IN ONE IMAGE", 512, 116, 2, INK);
drawText("PRICE: ONE DAY", 1024 - 24 - measure("PRICE: ONE DAY", 2), 116, 2, INK);

// Lead story
drawText("FORT HOOD", 24, 150, 2, RED, true);
drawWrapped("HASAN EXECUTED BY FIRING SQUAD AT FORT HOOD", 24, 174, 616, 4, NAVY, 32, 2);
drawWrapped("Former US Army Major Nidal Hasan was executed by firing squad at Fort Hood in Texas, the same base where he fatally shot 13 people in 2009. The top court had declined to halt the execution. The Army said the sentence was carried out on Saturday morning.", 24, 252, 616, 2, INK, 18, 7);
// Illustration box x656..1000 y200..436
borderRect(656, 200, 344, 236, NAVY, 2);
fillRect(658, 202, 340, 206, SKY);
fillRect(946, 214, 30, 30, SUN);
fillRect(700, 226, 4, 182, INK);
for (let s = 0; s < 7; s++) fillRect(704, 248 + s * 5, 66, 5, s % 2 === 0 ? RED : WHITE);
fillRect(704, 248, 26, 15, NAVY);
fillRect(720, 340, 270, 68, TAN);
fillRect(720, 340, 270, 8, NAVY);
for (let i = 0; i < 5; i++) fillRect(736 + i * 52, 362, 28, 24, NAVY);
fillRect(658, 408, 340, 26, CREAM);
drawTextCentred("FORT HOOD, TEXAS", 828, 414, 2, INK, true);

// Mid row y452..640
borderRect(24, 452, 476, 188, NAVY, 2);
borderRect(524, 452, 476, 188, NAVY, 2);
drawText("STRAIT OF HORMUZ", 34, 464, 2, RED, true);
drawWrapped("US PROBES WHETHER FRIENDLY FIRE DOWNED F-16", 34, 488, 456, 3, NAVY, 24, 2);
drawWrapped("The US is probing whether friendly fire downed an F-16 near Hormuz. The pilot ejected off Oman and was rescued. Trump said the pilot is in great shape.", 34, 548, 456, 2, INK, 16, 5);
drawText("RIYADH", 534, 464, 2, RED, true);
drawWrapped("SAUDI COALITION HITS HOUTHIS AS RIYADH THREATENED", 534, 488, 456, 3, NAVY, 24, 3);
drawWrapped("The Saudi-led coalition launched a decisive response after Houthi attacks. It said it destroyed assets at Ras Isa and thwarted an attack.", 534, 560, 456, 2, INK, 16, 5);

// Small row y656..800
borderRect(24, 656, 316, 144, NAVY, 2);
borderRect(356, 656, 312, 144, NAVY, 2);
borderRect(684, 656, 316, 144, NAVY, 2);
drawWrapped("EIGHT HOSTAGES KILLED IN PAKISTAN MINE ATTACK", 32, 668, 300, 2, NAVY, 18, 3);
drawWrapped("Eight hostages were killed at the Reko Diq mine in Pakistan. All the gunmen were killed.", 32, 716, 300, 2, INK, 16, 4);
drawWrapped("TUNNEL FIRE IN CHINA KILLS 26", 364, 668, 296, 2, NAVY, 18, 3);
drawWrapped("A blaze in an expressway tunnel in China killed 26 people after a truck caught fire.", 364, 716, 296, 2, INK, 16, 4);
drawWrapped("MI6 CHIEF: 600,000 RUSSIAN TROOPS KILLED", 692, 668, 300, 2, NAVY, 18, 3);
drawWrapped("MI6 said 600,000 Russian troops died in Ukraine. She warned leaders to act on AI risks.", 692, 716, 300, 2, INK, 16, 4);

// ALSO TODAY band y808..996
borderRect(24, 808, 976, 188, NAVY, 2);
drawText("ALSO TODAY", 40, 818, 3, NAVY, true);
fillRect(40, 850, 160, 3, RED);
const TODAY: string[] = [
  "China tested satellite-based missile interception, Reuters reports",
  "Russian strikes kill 12 across Ukraine; Nizhyn plant hit, 7 dead",
  "Trump names Mike Waltz White House press secretary",
  "TSMC breaks ground on fifth Arizona fab; Trump attends",
  "Trump warns firms not building in US face 300% tariffs",
  "US jobs: November payrolls fall 6,000; S&P 500 drops 1.47%",
  "Bitcoin falls below $41,000 on AI encryption fears",
  "Christine Lagarde elected chair of World Economic Forum",
  "Chelsea rout Liverpool 3-0; Barcola sent off",
  "Man Utd fans block team bus; kickoff delayed 95 minutes, then 3-1 win",
  "Mangione lawyers ask judge for 25-year maximum sentence",
  "Five killed in incident at Russian nuclear centre",
  "Greece tax site taken offline by cyber-attack",
  "Cuba condemns plane dropping leaflets over Havana",
  "Hezbollah launches political movement to defend existence",
  "US stocks to trade 23 hours a day from Sunday",
  "Budanov: Ukraine needs peace backed by force",
  "Estonia warns it will close Baltic Sea if NATO attacked",
  "Yemeni army reports 553 operations against Houthis",
  "Trump firm WLFI token down nearly 70% in a week",
  "OpenAI revenue stalled 20% below target, WSJ reports",
  "Oracle credit-default swaps hit record high",
  "Fed seen raising rates 25 points on 9 December",
  "Trump renames California forest after John Wayne",
  "ICE officers shoot and critically injure Texas man",
  "AI pioneer Jaan Tallinn urges governments to act now",
  "Tata Sons board pushes ahead with IPO plans",
  "Democrats seek leverage over Iran war in shutdown talks",
  "Guterres: Hormuz could reopen if US respects Iran nuclear rights",
  "Iran says seven Hormuz reopening terms non-negotiable",
  "Money funds take in $115bn in a week",
  "Arsenal face Tottenham in north London derby on Sunday",
];
for (let i = 0; i < 16; i++) {
  drawText(TODAY[i], 40, 860 + i * 8, 1, INK);
  drawText(TODAY[i + 16], 524, 860 + i * 8, 1, INK);
}
fillRect(512, 860, 1, 128, NAVY);

// Footer
drawTextCentred("THE SUNDAY DESK - All stories first reported Sunday 6 December 2026 - Compiled from wire reports", 512, 1010, 1, INK);

const here = path.dirname(fileURLToPath(import.meta.url));
function outPath(): string {
  if (process.env.MAKEFUN_OUTPUT_DIR) return path.join(process.env.MAKEFUN_OUTPUT_DIR, "entry.png");
  if (process.env.OUTPUT_PATH) return process.env.OUTPUT_PATH;
  if (process.argv[2]) return path.resolve(here, process.argv[2]);
  return "/output/entry.png";
}
const out = outPath();
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, encodePng());
