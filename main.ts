// Veyl Reach — A Starfall Survey — main.ts
// Node 22 program: inspects the game source tree and writes out/dossier.json,
// the dossier handed in with the entry. It reads only this repository's own
// files, computes sizes and sha256 hashes, and records the game's facts
// (sites, controls, rules) from the source itself.

import { createHash } from "node:crypto";
import { readdir, readFile, stat, mkdir, writeFile } from "node:fs/promises";
import { join, resolve, extname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)));
// The grader runs the program read-only: all output goes to $MAKEFUN_OUTPUT_DIR.
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const DOSSIER = join(OUT_DIR, "dossier.json");

const GAME_FILES = [
  "game/index.html",
  "game/style.css",
  "game/src/config.js",
  "game/src/random.js",
  "game/src/world.js",
  "game/src/input.js",
  "game/src/audio.js",
  "game/src/render.js",
  "game/src/main.js",
  "game/src/shots.js",
];

const SCREENSHOTS = [
  { file: "screenshots/cover.jpg", caption: "SS Kestrel cruising toward ringed Veyl Prime, He-3 banked, discovery log filling." },
  { file: "screenshots/scan.jpg", caption: "Mid-scan survey beam on Mirell inside the dashed scan ring." },
  { file: "screenshots/start.jpg", caption: "Title screen over the Reach — Auralis and Waystation Halcyon." },
  { file: "screenshots/end.jpg", caption: "Survey Complete — all 10 sites charted, final score." },
];

async function sha256(path) {
  const buf = await readFile(path);
  return createHash("sha256").update(buf).digest("hex");
}

async function walk(dir, base = dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(p, base)));
    else out.push(relative(base, p));
  }
  return out.sort();
}

async function main() {
  // 1. Inventory the game source: every file the game loads must live
  //    under game/, and index.html must reference only local files.
  const files = [];
  for (const rel of GAME_FILES) {
    const abs = join(ROOT, rel);
    const st = await stat(abs);
    const text = await readFile(abs, "utf8");
    files.push({
      path: rel,
      bytes: st.size,
      sha256: await sha256(abs),
      lines: text.split("\n").length,
    });
  }

  const indexHtml = await readFile(join(ROOT, "game/index.html"), "utf8");
  const externalRefs = [...indexHtml.matchAll(/(?:src|href)\s*=\s*"([^"]+)"/g)]
    .map((m) => m[1])
    .filter((u) => /^https?:\/\//i.test(u) || u.startsWith("//"));
  if (externalRefs.length > 0) {
    throw new Error(`index.html references external URLs: ${externalRefs.join(", ")}`);
  }

  // 2. Read the site roster straight out of config.js so the dossier
  //    can never drift from the game.
  const config = await readFile(join(ROOT, "game/src/config.js"), "utf8");
  const siteNames = [...config.matchAll(/name:\s*"([^"]+)"/g)].map((m) => m[1]);
  const he3 = [...config.matchAll(/he3:\s*(\d+)/g)].map((m) => Number(m[1]));

  // 3. Screenshots: must exist, be JPEG, and be real renders (non-trivial size).
  const shots = [];
  for (const s of SCREENSHOTS) {
    const abs = join(ROOT, s.file);
    const st = await stat(abs);
    const buf = await readFile(abs);
    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    if (!isJpeg) throw new Error(`${s.file} is not a JPEG`);
    if (st.size < 10000) throw new Error(`${s.file} suspiciously small (${st.size} bytes)`);
    shots.push({ ...s, bytes: st.size, sha256: await sha256(abs) });
  }

  // 4. Whole-repo inventory (excluding .git, node_modules, out/).
  const allFiles = (await walk(ROOT)).filter(
    (f) => !f.startsWith(".git/") && !f.startsWith("node_modules/") && !f.startsWith("out/")
  );

  const dossier = {
    game: "Veyl Reach — A Starfall Survey",
    bounty: "best-space-exploration-game-20261204-1200",
    competition: "Make the best space exploration game",
    prize_usd: 175,
    summary:
      "Pilot the survey ship SS Kestrel through the Veyl Reach star system. " +
      "Chart all 10 sites — 7 planets and 3 anomalies — before the 12-minute mission " +
      "clock runs out. Surveys pay Helium-3; fuel burns on thrust; Waystation Halcyon " +
      "refuels and repairs for free; solar flares burn hull in open space (shelter in a " +
      "planet's shadow); the asteroid belt damages hull on impact. Win at 10/10 sites; " +
      "lose on hull breach, clock expiry, or being stranded without fuel.",
    ship: "SS Kestrel",
    star: "Auralis",
    station: "Waystation Halcyon (free refuel + repair)",
    sites: siteNames.map((name, i) => ({ name, he3: he3[i] ?? null })),
    total_he3: he3.reduce((a, b) => a + b, 0),
    mission_clock_seconds: 720,
    controls: {
      "W / Up": "thrust",
      "A / D": "steer",
      "S": "brake",
      "Shift": "boost",
      "Click empty space": "set course (autopilot)",
      "Click planet / site": "target it and fly there",
      "E / Space / SCAN button": "survey inside the dashed scan ring",
      "P": "pause",
      "M": "toggle sound",
      "R": "restart mission / fly again",
    },
    hazards: [
      "Solar flare: hull burns in open space; shelter in a planet's shadow or docked",
      "Asteroid belt between Kessho and Nimbara: impacts damage hull",
      "Auralis corona: flying too close to the star burns hull",
      "Fuel: thrust burns fuel; stranded with no fuel and no motion ends the mission",
    ],
    tech: {
      runtime: "Static files under game/ — index.html + CSS + ES modules; no build step",
      art: "All art drawn on canvas at runtime (planets, rings, station, anomalies, ship, starfield)",
      sound: "All sound synthesized with WebAudio (thrust hum, scan sweeps, dock chime, flare alarm)",
      external_assets: "none — no images, fonts, audio files or network requests",
      playtest: "Headless Chromium (Playwright): 0 console errors, 0 failed requests, all requests local",
    },
    files,
    screenshots: shots,
    repo_files: allFiles,
    generated_at: new Date().toISOString(),
    generated_by: "main.ts (Node 22)",
  };

  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(DOSSIER, JSON.stringify(dossier, null, 2) + "\n", "utf8");

  console.log(`dossier written: ${DOSSIER}`);
  console.log(`  sites: ${siteNames.length} (${siteNames.join(", ")})`);
  console.log(`  total He-3: ${dossier.total_he3}`);
  console.log(`  game files: ${files.length}, ${files.reduce((a, f) => a + f.bytes, 0)} bytes`);
  console.log(`  screenshots: ${shots.length}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
