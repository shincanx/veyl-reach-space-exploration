// Veyl Reach — A Starfall Survey
// main.js — game loop, physics, scanning, docking, flares, HUD, minimap.

import { WORLD, SHIP, FLARE, ASTEROID } from "./config.js";
import { buildWorld, siteById, inShadow, nearestSite, distToStation, log, toast } from "./world.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { createRenderer } from "./render.js";
import { applyShot } from "./shots.js";

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get("seed") || "7", 10) || 7;

const canvas = document.getElementById("game");
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

let world = buildWorld(seed);
let lastTime = performance.now();
let time = 0;
let scanTickAcc = 0;

const $ = (id) => document.getElementById(id);
const hud = {
  he3: $("he3"), fuel: $("fuel-fill"), fuelText: $("fuel-text"),
  hull: $("hull-fill"), hullText: $("hull-text"),
  clock: $("clock"), dots: $("dots"), logEl: $("log"),
  toastEl: $("toasts"), banner: $("banner"),
  scanBtn: $("scan-btn"), scanBar: $("scan-bar"), scanFill: $("scan-fill"),
  title: $("title-screen"), pause: $("pause-screen"), end: $("end-screen"),
  endTitle: $("end-title"), endText: $("end-text"),
  minimap: $("minimap"),
  flareWarn: $("flare-warn"),
};

// ---------- state transitions ----------

function startMission() {
  world.state = "playing";
  hud.title.classList.add("hidden");
  hud.end.classList.add("hidden");
  audio.ensure();
  audio.click();
  log(world, "SS Kestrel launched from Waystation Halcyon.", "info");
  toast(world, "Chart all 10 sites before the mission clock runs out.");
}

function restartMission() {
  world = buildWorld(seed);
  hud.end.classList.add("hidden");
  hud.pause.classList.add("hidden");
  hud.title.classList.add("hidden");
  startMission();
}

function endMission(won, reason) {
  world.state = won ? "won" : "lost";
  world.loseReason = reason || null;
  audio.setThrust(false);
  hud.endTitle.textContent = won ? "SURVEY COMPLETE" : "MISSION FAILED";
  hud.endTitle.className = won ? "win" : "lose";
  const mins = Math.floor(world.elapsed / 60);
  const secs = Math.floor(world.elapsed % 60);
  hud.endText.innerHTML = won
    ? `All 10 sites charted in ${mins}:${String(secs).padStart(2, "0")}.<br>` +
      `Helium-3 recovered: <b>${world.he3}</b> &nbsp;·&nbsp; Hull: <b>${Math.round(world.ship.hull)}%</b> &nbsp;·&nbsp; Fuel: <b>${Math.round(world.ship.fuel)}%</b>`
    : `${reason}<br>Helium-3 recovered: <b>${world.he3}</b> &nbsp;·&nbsp; Sites charted: <b>${world.surveyedCount}/10</b>`;
  hud.end.classList.remove("hidden");
  if (won) audio.win(); else audio.lose();
  log(world, won ? "Survey complete — all 10 sites charted." : `Mission failed: ${reason}`, won ? "good" : "bad");
}

function togglePause() {
  if (world.state === "playing") {
    world.state = "paused";
    audio.setThrust(false);
    hud.pause.classList.remove("hidden");
  } else if (world.state === "paused") {
    world.state = "playing";
    hud.pause.classList.add("hidden");
  }
}

// ---------- scanning ----------

function siteInRange() {
  if (world.state !== "playing" || world.docked) return null;
  for (const s of world.sites) {
    if (s.surveyed) continue;
    const d = Math.hypot(world.ship.x - s.x, world.ship.y - s.y);
    if (d <= s.radius + WORLD.scanRingPad) return s;
  }
  return null;
}

function tryScan() {
  if (world.state !== "playing" || world.scanning || world.docked) return;
  const site = siteInRange();
  if (!site) { toast(world, "No site in scan range — fly inside the dashed ring."); return; }
  world.scanning = site.id;
  // Station-keeping: hold the ship still for the whole scan.
  world.scanHold = { x: world.ship.x, y: world.ship.y };
  world.ship.vx = 0; world.ship.vy = 0;
  site.scanProgress = 0;
  audio.ensure();
  log(world, `Scanning ${site.name}…`, "info");
}

function completeScan(site) {
  site.surveyed = true;
  site.scanProgress = 1;
  world.he3 += site.he3;
  world.surveyedCount += 1;
  world.stats.scansDone += 1;
  world.scanning = null;
  world.scanHold = null;
  audio.scanDone();
  log(world, `${site.name} charted — +${site.he3} He-3. ${site.desc}`, "good");
  toast(world, `${site.name} charted! +${site.he3} Helium-3`);
  if (world.surveyedCount >= 10) endMission(true);
}

// ---------- docking ----------

function tryDock(dt) {
  const d = distToStation(world);
  const speed = Math.hypot(world.ship.vx, world.ship.vy);
  world.dockCooldown = Math.max(0, world.dockCooldown - dt);
  if (world.docked) {
    // Refuel + repair over a few seconds while docked.
    const rate = 40 * dt;
    const before = world.ship.fuel;
    world.ship.fuel = Math.min(SHIP.fuelMax, world.ship.fuel + rate);
    world.ship.hull = Math.min(SHIP.hullMax, world.ship.hull + rate * 0.8);
    if (before < SHIP.fuelMax && world.ship.fuel >= SHIP.fuelMax) {
      toast(world, "Tanks full, hull patched. Safe travels, Kestrel.");
    }
    return;
  }
  // Auto-brake as the ship approaches the station so a fast approach
  // still docks instead of overshooting forever.
  if (d < WORLD.autoBrakeRadius && !world.scanning) {
    const brake = Math.min(1, (WORLD.autoBrakeRadius - d) / WORLD.autoBrakeRadius);
    world.ship.vx *= Math.max(0, 1 - brake * 3 * dt);
    world.ship.vy *= Math.max(0, 1 - brake * 3 * dt);
  }
  if (d < WORLD.dockRadius && speed < WORLD.dockSpeed && world.dockCooldown <= 0) {
    world.docked = true;
    world.autopilot = false;
    world.course = null;
    world.ship.vx = 0; world.ship.vy = 0;
    world.stats.dockings += 1;
    audio.dock();
    log(world, "Docked at Waystation Halcyon — refuelling and repairs underway.", "good");
    toast(world, "Docked at Halcyon — refuel + repair free.");
  }
}

function undock() {
  if (!world.docked) return;
  world.docked = false;
  world.dockCooldown = 2; // grace: drift clear before re-docking is possible
  world.ship.x = world.station.x;
  world.ship.y = world.station.y + world.station.r + 130;
  world.ship.vy = 30;
  world.ship.angle = Math.PI / 2;
  log(world, "Undocked from Halcyon.", "info");
}

// ---------- autopilot / clicks ----------

function onCanvasClick(sx, sy) {
  if (world.state !== "playing") return;
  audio.ensure();
  const p = renderer.screenToWorld(sx, sy);
  const site = nearestSite(world, p.x, p.y, 90);
  if (site) {
    // Fly to the site's scan ring and stop at its edge.
    const dx = world.ship.x - site.x, dy = world.ship.y - site.y;
    const d = Math.hypot(dx, dy) || 1;
    const stop = site.radius + WORLD.scanRingPad - 15;
    world.course = { x: site.x + (dx / d) * stop, y: site.y + (dy / d) * stop, siteId: site.id };
    world.autopilot = true;
    world.target = site;
    toast(world, `Course set: ${site.name}. Autopilot engaged.`);
    log(world, `Autopilot: course set for ${site.name}.`, "info");
  } else {
    world.course = { x: p.x, y: p.y, siteId: null };
    world.autopilot = true;
    world.target = null;
    toast(world, "Course set. Autopilot engaged.");
  }
  audio.click();
}

function autopilotStep(dt) {
  if (!world.autopilot || !world.course || world.docked || world.scanning) return;
  const sh = world.ship;
  const dx = world.course.x - sh.x, dy = world.course.y - sh.y;
  const d = Math.hypot(dx, dy);
  if (d < 12) {
    world.autopilot = false;
    world.course = null;
    if (world.target) {
      toast(world, `Arrived at ${world.target.name} — press E or SCAN to survey.`);
    }
    return;
  }
  const desired = Math.atan2(dy, dx);
  let diff = desired - sh.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = Math.max(-1, Math.min(1, diff * 2.5));
  sh.angle += turn * SHIP.turnRate * dt;
  const thrust = Math.abs(diff) < 0.9 && sh.fuel > 0;
  if (thrust) {
    const a = SHIP.thrust * (d < 200 ? d / 200 : 1);
    sh.vx += Math.cos(sh.angle) * a * dt;
    sh.vy += Math.sin(sh.angle) * a * dt;
    sh.fuel = Math.max(0, sh.fuel - SHIP.fuelBurn * dt);
    sh.thrusting = true;
  } else {
    sh.thrusting = false;
  }
}

// ---------- physics + hazards ----------

function physicsStep(dt) {
  const sh = world.ship;
  const keys = input.keys;

  if (world.docked) {
    sh.thrusting = false;
    if (keys.has("thrust")) undock();
    return;
  }

  if (world.scanning) {
    // Station-keeping: pinned in place until the scan finishes or is broken.
    sh.x = world.scanHold.x; sh.y = world.scanHold.y;
    sh.vx = 0; sh.vy = 0; sh.thrusting = false;
    return;
  }

  const manual = keys.has("thrust") || keys.has("left") || keys.has("right") || keys.has("brake");
  if (manual) { world.autopilot = false; world.course = null; }

  if (keys.has("left")) sh.angle -= SHIP.turnRate * dt;
  if (keys.has("right")) sh.angle += SHIP.turnRate * dt;

  const boosting = keys.has("boost") && sh.fuel > 0;
  sh.boosting = boosting;
  if (keys.has("thrust") && sh.fuel > 0) {
    const a = SHIP.thrust * (boosting ? SHIP.boostMult : 1);
    sh.vx += Math.cos(sh.angle) * a * dt;
    sh.vy += Math.sin(sh.angle) * a * dt;
    sh.fuel = Math.max(0, sh.fuel - (boosting ? SHIP.fuelBurnBoost : SHIP.fuelBurn) * dt);
    sh.thrusting = true;
    world.stats.thrustTime += dt;
  } else {
    sh.thrusting = false;
  }
  if (keys.has("brake")) {
    const sp = Math.hypot(sh.vx, sh.vy);
    if (sp > 0) {
      const dec = Math.min(sp, SHIP.brake * dt);
      sh.vx -= (sh.vx / sp) * dec;
      sh.vy -= (sh.vy / sp) * dec;
    }
  }

  // Drag + speed cap.
  const dragF = Math.max(0, 1 - SHIP.drag * dt);
  sh.vx *= dragF; sh.vy *= dragF;
  const sp = Math.hypot(sh.vx, sh.vy);
  const max = boosting ? SHIP.boostMaxSpeed : SHIP.maxSpeed;
  if (sp > max) { sh.vx *= max / sp; sh.vy *= max / sp; }

  sh.x += sh.vx * dt;
  sh.y += sh.vy * dt;
  // World bounds: soft bounce.
  if (sh.x < 60) { sh.x = 60; sh.vx = Math.abs(sh.vx) * 0.5; }
  if (sh.x > WORLD.width - 60) { sh.x = WORLD.width - 60; sh.vx = -Math.abs(sh.vx) * 0.5; }
  if (sh.y < 60) { sh.y = 60; sh.vy = Math.abs(sh.vy) * 0.5; }
  if (sh.y > WORLD.height - 60) { sh.y = WORLD.height - 60; sh.vy = -Math.abs(sh.vy) * 0.5; }

  audio.setThrust(sh.thrusting, boosting);

  // Asteroid collisions.
  world.impactCooldown = Math.max(0, world.impactCooldown - dt);
  for (const a of world.asteroids) {
    a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.rotV * dt;
    const d = Math.hypot(sh.x - a.x, sh.y - a.y);
    if (d < a.r + SHIP.radius && world.impactCooldown <= 0) {
      world.impactCooldown = 0.8;
      sh.hull = Math.max(0, sh.hull - ASTEROID.damage);
      audio.impact();
      const nx = (sh.x - a.x) / (d || 1), ny = (sh.y - a.y) / (d || 1);
      sh.vx = nx * 120 + sh.vx * ASTEROID.bounce;
      sh.vy = ny * 120 + sh.vy * ASTEROID.bounce;
      toast(world, "Hull impact! Asteroid strike — hull -5.");
      log(world, "Asteroid strike in the belt — hull damaged.", "bad");
      if (sh.hull <= 0) { endMission(false, "Hull breach — the Kestrel broke apart in the asteroid belt."); return; }
    }
  }

  // Star proximity burn.
  const ds = Math.hypot(sh.x - world.star.x, sh.y - world.star.y);
  if (ds < world.star.r + 90) {
    sh.hull = Math.max(0, sh.hull - 12 * dt);
    if (Math.random() < dt * 2) toast(world, "Too close to Auralis! Pull away!");
    if (sh.hull <= 0) { endMission(false, "Hull breach — the Kestrel burned in Auralis' corona."); return; }
  }
}

function flareStep(dt) {
  let phase = "none", active = null;
  for (const f of world.flares) {
    if (world.elapsed >= f.warn && world.elapsed < f.start) { phase = "warning"; active = f; }
    if (world.elapsed >= f.start && world.elapsed < f.end) { phase = "active"; active = f; }
  }
  if (phase !== world.flare.phase) {
    world.flare.phase = phase;
    world.flare.active = active;
    if (phase === "warning") {
      audio.alarm();
      toast(world, "⚠ SOLAR FLARE INBOUND — shelter in a planet's shadow!", 6000);
      log(world, "Solar flare warning — find a planet's shadow.", "bad");
    } else if (phase === "active") {
      log(world, "Solar flare active — hull burning in open space!", "bad");
    } else if (active === null && world.flare.phase === "none") {
      // flare ended
    }
  }
  if (phase === "active" && !inShadow(world)) {
    world.ship.hull = Math.max(0, world.ship.hull - FLARE.hullDps * dt);
    if (world.ship.hull <= 0) {
      endMission(false, "Hull breach — caught in open space during a solar flare.");
    }
  }
}

function clockStep(dt) {
  world.clock -= dt;
  world.elapsed += dt;
  if (world.clock <= 0) {
    world.clock = 0;
    endMission(false, "Mission clock expired — the survey window closed.");
    return;
  }
  // Stranded: no fuel, barely moving, not docked.
  const sp = Math.hypot(world.ship.vx, world.ship.vy);
  if (world.ship.fuel <= 0 && !world.docked && sp < 3 && !world.scanning) {
    world.strandedTimer += dt;
    if (world.strandedTimer > 1) toast(world, "STRANDED — no fuel and adrift!", 1500);
    if (world.strandedTimer > 8) {
      endMission(false, "Stranded — out of fuel, adrift far from Halcyon.");
      return;
    }
  } else {
    world.strandedTimer = 0;
  }
}

function scanStep(dt) {
  if (!world.scanning) return;
  const site = siteById(world, world.scanning);
  if (!site) { world.scanning = null; return; }
  site.scanProgress += dt / WORLD.scanSeconds;
  scanTickAcc += dt;
  if (scanTickAcc > 0.5) { scanTickAcc = 0; audio.scanTick(site.scanProgress); }
  if (site.scanProgress >= 1) completeScan(site);
}

// ---------- HUD ----------

function fmtClock(s) {
  const m = Math.floor(s / 60), ss = Math.floor(s % 60);
  return `${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

function updateHUD() {
  hud.he3.textContent = world.he3;
  hud.fuel.style.width = `${world.ship.fuel}%`;
  hud.fuelText.textContent = `${Math.round(world.ship.fuel)}%`;
  hud.hull.style.width = `${world.ship.hull}%`;
  hud.hullText.textContent = `${Math.round(world.ship.hull)}%`;
  hud.hull.className = world.ship.hull < 30 ? "fill hull low" : "fill hull";
  hud.clock.textContent = fmtClock(Math.max(0, world.clock));
  hud.clock.className = world.clock < 120 ? "low" : "";
  $("survey-count").textContent = `${world.surveyedCount}/10`;
  hud.dots.innerHTML = world.sites.map((s) =>
    `<span class="dot${s.surveyed ? " done" : ""}" title="${s.name}">${s.surveyed ? "●" : "○"}</span>`
  ).join("");
  hud.logEl.innerHTML = world.log.slice(0, 8).map((e) =>
    `<div class="log-line ${e.kind}">${e.text}</div>`
  ).join("");
  hud.toastEl.innerHTML = world.toasts
    .filter((t) => t.until > world.elapsed)
    .map((t) => `<div class="toast">${t.text}</div>`).join("");
  const inRange = siteInRange();
  hud.scanBtn.classList.toggle("hidden", !inRange);
  if (world.scanning) {
    const site = siteById(world, world.scanning);
    hud.scanBar.classList.remove("hidden");
    hud.scanFill.style.width = `${Math.floor(site.scanProgress * 100)}%`;
  } else {
    hud.scanBar.classList.add("hidden");
  }
  hud.flareWarn.classList.toggle("hidden", world.flare.phase === "none");
  hud.flareWarn.textContent = world.flare.phase === "warning"
    ? "⚠ SOLAR FLARE INBOUND — SHELTER IN A PLANET'S SHADOW"
    : world.flare.phase === "active"
      ? "☀ SOLAR FLARE ACTIVE — HULL BURNING IN OPEN SPACE"
      : "";
  drawMinimap();
}

function drawMinimap() {
  const mm = hud.minimap;
  const ctx = mm.getContext("2d");
  const W = mm.width, H = mm.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "rgba(4, 8, 20, 0.85)";
  ctx.fillRect(0, 0, W, H);
  const sx = W / WORLD.width, sy = H / WORLD.height;
  // Star.
  ctx.fillStyle = "#ffd76a";
  ctx.beginPath(); ctx.arc(world.star.x * sx, world.star.y * sy, 5, 0, Math.PI * 2); ctx.fill();
  // Asteroid belt ring.
  ctx.strokeStyle = "rgba(141,146,158,0.4)";
  ctx.beginPath(); ctx.arc(world.star.x * sx, world.star.y * sy, 2165 * sx, 0, Math.PI * 2); ctx.stroke();
  // Station.
  ctx.fillStyle = "#8fd8ff";
  ctx.fillRect(world.station.x * sx - 2, world.station.y * sy - 2, 4, 4);
  // Sites.
  for (const s of world.sites) {
    ctx.fillStyle = s.surveyed ? "#7ef0c1" : s.color;
    ctx.beginPath(); ctx.arc(s.x * sx, s.y * sy, s.surveyed ? 2.5 : 3.5, 0, Math.PI * 2); ctx.fill();
  }
  // Ship.
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(world.ship.x * sx, world.ship.y * sy, 3, 0, Math.PI * 2); ctx.fill();
  // Viewport box.
  const vw = (renderer.viewSize().w) * sx, vh = (renderer.viewSize().h) * sy;
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.strokeRect(world.ship.x * sx - vw / 2, world.ship.y * sy - vh / 2, vw, vh);
}

// ---------- main loop ----------

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  time += dt;

  if (world.state === "playing") {
    autopilotStep(dt);
    physicsStep(dt);
    if (world.state === "playing") {
      scanStep(dt);
      tryDock(dt);
      flareStep(dt);
      clockStep(dt);
      world.station.angle += dt * 0.3;
    }
  }
  renderer.focus(world, dt);
  renderer.render(world, time);
  updateHUD();
  requestAnimationFrame(frame);
}

// ---------- wiring ----------

input.onClick = onCanvasClick;
input.onScan = tryScan;
input.onPause = togglePause;
input.onSound = () => {
  const m = audio.toggleMute();
  toast(world, m ? "Sound muted." : "Sound on.");
};
input.onRestart = () => { if (world.state !== "title") restartMission(); };
input.onStart = () => { if (world.state === "title") startMission(); };

$("start-btn").addEventListener("click", startMission);
$("resume-btn").addEventListener("click", togglePause);
$("restart-btn").addEventListener("click", restartMission);
$("end-restart-btn").addEventListener("click", restartMission);
hud.scanBtn.addEventListener("click", tryScan);
$("sound-btn").addEventListener("click", () => {
  const m = audio.toggleMute();
  $("sound-btn").textContent = m ? "🔇" : "🔊";
});
$("pause-btn").addEventListener("click", togglePause);
$("help-btn").addEventListener("click", () => {
  hud.title.classList.toggle("hidden");
  if (world.state === "playing") togglePause();
});

window.addEventListener("resize", renderer.resize);
renderer.resize();

// Deterministic screenshot modes (?shot=start|cover|scan|end&seed=N).
if (params.get("shot")) {
  applyShot(world, params.get("shot"), seed, { startMission, endMission, log, toast });
} else {
  log(world, "Welcome aboard, Surveyor. Chart all 10 sites of the Veyl Reach.", "info");
  log(world, "Waystation Halcyon refuels and repairs — free. Mind the flares.", "info");
}

// Debug / playtest handle.
window.__veyl = {
  get world() { return world; },
  start: startMission,
  restart: restartMission,
  scan: tryScan,
  clickAt: (wx, wy) => {
    // Simulate a click at world coordinates.
    const p = renderer.worldToScreen(wx, wy);
    onCanvasClick(p.x, p.y);
  },
  warpTo: (x, y) => { world.ship.x = x; world.ship.y = y; world.ship.vx = 0; world.ship.vy = 0; },
  setFuel: (v) => { world.ship.fuel = v; },
  setHull: (v) => { world.ship.hull = v; },
};

requestAnimationFrame(frame);
