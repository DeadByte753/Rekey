import { crc32, deflateSync } from "node:zlib";
import type { Challenge, ChallengeContext } from "../types.ts";
import { pick } from "../derive.ts";
import { download, rejectPost } from "./html.ts";

const DAY = 86_400;
const LOG_LINES = 400;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) ExampleBrowser/12.1",
  "Mozilla/5.0 (X11; Linux x86_64) ExampleBrowser/11.8",
  "Mozilla/5.0 (Phone; Mobile) ExampleBrowser/12.0",
  "ExampleFeedReader/3.2",
];
const REQUESTS = [
  ["GET / HTTP/1.1", 200],
  ["GET /about HTTP/1.1", 200],
  ["GET /contact HTTP/1.1", 200],
  ["GET /news HTTP/1.1", 200],
  ["GET /news?page=2 HTTP/1.1", 200],
  ["GET /news?page=3 HTTP/1.1", 200],
  ["GET /search?q=opening+hours HTTP/1.1", 200],
  ["GET /search?q=parking HTTP/1.1", 200],
  ["GET /assets/site.css HTTP/1.1", 304],
  ["GET /assets/logo.png HTTP/1.1", 200],
  ["GET /assets/logo.png?v=7 HTTP/1.1", 304],
  ["GET /feed.xml HTTP/1.1", 200],
  ["GET /favicon.ico HTTP/1.1", 404],
  ["GET /old-page HTTP/1.1", 404],
  ["POST /contact HTTP/1.1", 302],
  ["GET /members HTTP/1.1", 403],
] as const;

function logTime(seconds: number): string {
  const d = new Date(seconds * 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(d.getUTCDate())}/${MONTHS[d.getUTCMonth()]}/${d.getUTCFullYear()}:${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())} +0000`;
}

function buildLog({ seed, flag }: ChallengeContext): string {
  // The seven days before this week began.
  const start = Date.parse(seed.week) / 1000 - 7 * DAY;
  const entries: { time: number; line: string }[] = [];
  const add = (time: number, ip: string, request: string, status: number, size: number, agent: string) =>
    entries.push({ time, line: `${ip} - - [${logTime(time)}] "${request}" ${status} ${size} "-" "${agent}"` });

  // Addresses come from the ranges reserved for documentation (RFC 5737).
  const visitors = Array.from({ length: 18 }, (_, i) => {
    const network = ["192.0.2", "198.51.100", "203.0.113"][i % 3];
    return `${network}.${1 + pick(seed, `visitor:${i}`, 190)}`;
  });

  const chunks = flag.match(/.{1,3}/g) ?? [];
  const order = chunks.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = pick(seed, `shuffle:${i}`, i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const leaker = `203.0.113.${200 + pick(seed, "leaker", 50)}`;
  let time = start + pick(seed, "leak-start", 6 * DAY);
  for (const i of order) {
    time += 60 + pick(seed, `leak-gap:${i}`, 1800);
    const query = `part=${i + 1}&of=${chunks.length}&data=${encodeURIComponent(chunks[i])}`;
    add(time, leaker, `GET /pixel.gif?${query} HTTP/1.1`, 200, 43, "sync-agent/0.4");
  }

  for (let i = entries.length; i < LOG_LINES; i++) {
    const visitor = pick(seed, `who:${i}`, visitors.length);
    const [request, status] = REQUESTS[pick(seed, `request:${i}`, REQUESTS.length)];
    add(
      start + pick(seed, `time:${i}`, 7 * DAY),
      visitors[visitor],
      request,
      status,
      status === 304 ? 0 : 300 + pick(seed, `size:${i}`, 24_000),
      AGENTS[visitor % AGENTS.length],
    );
  }
  return entries.sort((a, b) => a.time - b.time).map((e) => e.line + "\n").join("");
}

export const accessLog: Challenge = {
  slug: "access-log",
  title: "Reading the logs",
  category: "forensics",
  difficulty: "medium",
  points: 150,
  brief: [
    "Here is a week of requests to a small website, about 400 lines. Each line shows who made a request, when, and what they asked for. Most of it is ordinary traffic.",
    "One visitor was quietly sending something out in small numbered pieces, hidden in the addresses they requested. The pieces were not sent in order. Find them, put them in the right order and you will have the flag.",
  ],
  hint: "The first item on each line is the visitor's IP address. Look at the part of each address after the question mark and search for one that keeps changing in an odd way. In web addresses %7B stands for { and %7D stands for }.",
  lesson:
    "Data can leave a network inside requests that look harmless, and the server log keeps a record of each one. Defenders look for a single client making repeated requests with unusual parameters, limit which outside servers their systems can reach, and keep secrets out of web addresses because those end up in logs.",
  lab: {
    label: "Download access.log",
    handle: (req, ctx) =>
      rejectPost(req) ?? download(buildLog(ctx), "access.log", "text/plain; charset=utf-8"),
  },
};

const WIDTH = 160;
const HEIGHT = 120;
type Colour = [number, number, number];
// Each palette: sky top, sky bottom, sun, far hill, near hill.
const PALETTES: Colour[][] = [
  [[38, 52, 96], [238, 164, 122], [252, 226, 170], [104, 84, 122], [44, 42, 74]],
  [[70, 128, 160], [226, 232, 214], [250, 214, 120], [98, 146, 132], [36, 84, 84]],
  [[92, 58, 104], [244, 190, 170], [250, 240, 214], [168, 92, 110], [80, 44, 74]],
];

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

function buildPicture({ seed, flag }: ChallengeContext): Buffer<ArrayBuffer> {
  const [skyTop, skyBottom, sun, farHill, nearHill] = PALETTES[pick(seed, "palette", PALETTES.length)];
  const sunX = 30 + pick(seed, "sun-x", 100);
  const sunY = 34 + pick(seed, "sun-y", 24);
  const phase = pick(seed, "phase", 628) / 100;
  const message = Buffer.from(flag + "\0", "latin1");

  const rows = Buffer.alloc(HEIGHT * (1 + WIDTH * 3)); // each row starts with filter type 0
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const t = y / HEIGHT + 0.06 * Math.sin(x / 26 + phase);
      const glow = Math.max(0, 1 - Math.hypot(x - sunX, y - sunY) / 60) * 0.5;
      let colour: number[] = skyTop.map((c, i) => {
        const sky = c + (skyBottom[i] - c) * Math.min(1, Math.max(0, t * 1.3));
        return sky + (sun[i] - sky) * glow;
      });
      if (Math.hypot(x - sunX, y - sunY) < 13) colour = sun;
      const shade = (hill: Colour, top: number) => hill.map((c) => c + (y - top) * 0.35);
      const far = 74 + 9 * Math.sin(x / 19 + phase) + 4 * Math.sin(x / 7);
      const near = 92 + 8 * Math.sin(x / 31 + phase * 2);
      if (y > far) colour = shade(farHill, far);
      if (y > near) colour = shade(nearHill, near);

      const at = y * (1 + WIDTH * 3) + 1 + x * 3;
      colour.forEach((c, i) => (rows[at + i] = Math.min(255, Math.max(0, Math.round(c)))));

      const bit = y * WIDTH + x;
      if (bit < message.length * 8) {
        const value = (message[bit >> 3] >> (7 - (bit & 7))) & 1;
        rows[at] = (rows[at] & 0xfe) | value;
      }
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(WIDTH, 0);
  header.writeUInt32BE(HEIGHT, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8 bits per channel, truecolour, no interlace
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

export const pixels: Challenge = {
  slug: "pixels",
  title: "Quiet pixels",
  category: "forensics",
  difficulty: "hard",
  points: 250,
  brief: [
    "This looks like an ordinary picture of some hills. Every pixel is stored as three numbers from 0 to 255: how much red, green and blue it has. Changing one of those numbers by 1 makes a difference no eye can see.",
    "Somebody used that to hide a line of text in the picture. Download it and read the text back out. A short script or a steganography tool will help.",
  ],
  hint: "Look at the last bit of each red value, which is whether the number is odd (1) or even (0). Start at the top left and read along each row. Every 8 bits make one character, with the first bit being the most significant, and the text ends at a byte that is all zeros. In CyberChef, Extract LSB with only R selected does the same thing.",
  lesson:
    "The lowest bit of a colour barely affects how it looks, so it can carry other data without anyone noticing. This hides a message but does not protect it, since anyone who knows where to look can read it. Sites that accept images can re-encode or resize them on upload, which usually destroys hidden data like this.",
  lab: {
    label: "Download picture.png",
    handle: (req, ctx) => rejectPost(req) ?? download(buildPicture(ctx), "picture.png", "image/png"),
  },
};
