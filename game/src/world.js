// Veyl Reach — world.js — builds the star system, ship, asteroids,
// flare schedule and mission state from a seed.

import { WORLD, SITES, SHIP, FLARE, ASTEROID } from "./config.js";
import { mulberry32, range } from "./random.js";

export function buildWorld(seed) {
  const rng = mulberry32(seed);

  const star = { ...WORLD.star };

  const sites = SITES.map((s) => {
    const x = star.x + Math.cos(s.angle) * s.orbit;
    const y = star.y + Math.sin(s.angle) * s.orbit;
    return { ...s, x, y, surveyed: false, scanProgress: 0 };
  });

  // Starfield: three parallax layers, fixed in world space.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [260, 170, 90][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * WORLD.width,
        y: rng() * WORLD.height,
        r: range(rng, 0.5, 1.1 + layer * 0.6),
        tw: range(rng, 0, Math.PI * 2),
        layer,
      });
    }
  }

  // Asteroid belt between Kessho and Nimbara orbits.
  const asteroids = [];
  for (let i = 0; i < WORLD.asteroidBelt.count; i++) {
    const a = rng() * Math.PI * 2;
    const d = range(rng, WORLD.asteroidBelt.inner, WORLD.asteroidBelt.outer);
    const r = range(rng, ASTEROID.minR, ASTEROID.maxR);
    asteroids.push({
      x: star.x + Math.cos(a) * d,
      y: star.y + Math.sin(a) * d,
      r,
      rot: rng() * Math.PI * 2,
      rotV: range(rng, -0.3, 0.3),
      vx: range(rng, -6, 6),
      vy: range(rng, -6, 6),
      verts: Array.from({ length: 7 }, () => range(rng, 0.7, 1.15)),
    });
  }

  // Flare schedule: first flare, then a gap, then repeat.
  const flares = [];
  let t = FLARE.firstAt;
  while (t < WORLD.missionSeconds) {
    flares.push({ start: t, warn: t - FLARE.warnSeconds, end: t + FLARE.duration });
    t += range(rng, FLARE.gapMin, FLARE.gapMax);
  }

  const ship = {
    x: WORLD.shipStart.x,
    y: WORLD.shipStart.y,
    vx: 0,
    vy: 0,
    angle: WORLD.shipStart.angle,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    boosting: false,
  };

  return {
    seed,
    star,
    sites,
    stars,
    asteroids,
    flares,
    ship,
    station: { ...WORLD.station, angle: 0 },
    he3: 0,
    surveyedCount: 0,
    clock: WORLD.missionSeconds,
    elapsed: 0,
    state: "title", // title | playing | paused | won | lost
    loseReason: null,
    docked: false,
    dockProgress: 0,
    dockCooldown: 0, // seconds after undocking during which re-docking is blocked
    scanning: null, // site id while scanning
    scanHold: null, // {x,y} position held during scan
    target: null,   // autopilot target {x, y, siteId?}
    course: null,   // click-to-fly point {x, y}
    autopilot: false,
    log: [],
    toasts: [],
    flare: { phase: "none", active: null }, // none | warning | active
    strandedTimer: 0,
    impactCooldown: 0,
    stats: { thrustTime: 0, scansDone: 0, dockings: 0, flaresSurvived: 0 },
  };
}

export function siteById(world, id) {
  return world.sites.find((s) => s.id === id);
}

// Is the ship sheltered from a solar flare? True when docked, or in the
// shadow cone behind a planet (away from the star), within shadow reach.
export function inShadow(world) {
  const { ship, star } = world;
  if (world.docked) return true;
  for (const s of world.sites) {
    if (s.kind !== "planet") continue;
    const dx = ship.x - s.x, dy = ship.y - s.y;
    const dist = Math.hypot(dx, dy);
    const reach = s.radius * FLARE.shadowMult;
    if (dist > reach) continue;
    // Ship must be on the far side of the planet from the star.
    const toShip = Math.atan2(dy, dx);
    const toStar = Math.atan2(star.y - s.y, star.x - s.x);
    let diff = Math.abs(toShip - toStar);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < 0.9) return true;
  }
  return false;
}

export function nearestSite(world, x, y, maxDist) {
  let best = null, bestD = maxDist;
  for (const s of world.sites) {
    const d = Math.hypot(s.x - x, s.y - y) - s.radius;
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

export function distToStation(world) {
  return Math.hypot(world.ship.x - world.station.x, world.ship.y - world.station.y);
}

export function log(world, text, kind = "info") {
  world.log.unshift({ text, kind, at: world.elapsed });
  if (world.log.length > 40) world.log.length = 40;
}

export function toast(world, text, ms = 3200) {
  world.toasts.push({ text, until: world.elapsed + ms / 1000 });
  if (world.toasts.length > 3) world.toasts.shift();
}
