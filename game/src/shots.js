// Veyl Reach — shots.js — deterministic screenshot setups (?shot= + seed).
// Each mode stages the game into a composed, readable frame for the
// dossier screenshots. All state is set from the live game code.

import { WORLD } from "./config.js";
import { siteById, log, toast } from "./world.js";

function sitePos(world, id) {
  const s = siteById(world, id);
  return { x: s.x, y: s.y, site: s };
}

export function applyShot(world, mode, seed, hooks) {
  const { startMission, endMission } = hooks;
  const sh = world.ship;

  if (mode === "start") {
    // Title screen over a vista: ship near Halcyon, Auralis glowing.
    sh.x = WORLD.station.x + 260;
    sh.y = WORLD.station.y + 120;
    sh.angle = -0.9;
    world.state = "title";
    return;
  }

  // All other modes start the mission.
  startMission();

  if (mode === "cover") {
    // Ship cruising toward ringed Veyl Prime, HUD rich: He-3 banked,
    // four sites already logged, four survey dots filled.
    const veyl = sitePos(world, "veyl");
    const surveyed = ["cindral", "mirell", "tarsis", "kessho"];
    for (const id of surveyed) {
      const s = siteById(world, id);
      s.surveyed = true;
      s.scanProgress = 1;
      world.surveyedCount += 1;
      world.he3 += s.he3;
      log(world, `${s.name} charted — +${s.he3} He-3. ${s.desc}`, "good");
    }
    sh.x = veyl.x - 620; sh.y = veyl.y + 260;
    sh.vx = 150; sh.vy = -60;
    sh.angle = Math.atan2(veyl.y - sh.y, veyl.x - sh.x);
    sh.thrusting = true;
    sh.fuel = 78;
    world.clock = 8 * 60 + 24;
    toast(world, "Course set: Veyl Prime. Autopilot engaged.");
    return;
  }

  if (mode === "scan") {
    // Mid-scan on Mirell: beam live, ring closing, SCAN progress ~60%.
    const m = sitePos(world, "mirell");
    const c = siteById(world, "cindral");
    c.surveyed = true; c.scanProgress = 1;
    world.surveyedCount = 1; world.he3 = c.he3;
    log(world, `Cindral charted — +${c.he3} He-3. ${c.desc}`, "good");
    sh.x = m.x + m.site.radius + 40; sh.y = m.y + 20;
    sh.vx = 0; sh.vy = 0;
    world.scanning = "mirell";
    world.scanHold = { x: sh.x, y: sh.y };
    m.site.scanProgress = 0.6;
    world.clock = 9 * 60 + 41;
    return;
  }

  if (mode === "end") {
    // Final frame: all 10 charted, Survey Complete overlay.
    for (const s of world.sites) {
      s.surveyed = true;
      s.scanProgress = 1;
      world.he3 += s.he3;
    }
    world.surveyedCount = 10;
    const crystal = sitePos(world, "crystal");
    sh.x = crystal.x - 300; sh.y = crystal.y + 180;
    sh.angle = -0.6;
    world.clock = 2 * 60 + 17;
    world.elapsed = 9 * 60 + 43;
    endMission(true);
    return;
  }
}
