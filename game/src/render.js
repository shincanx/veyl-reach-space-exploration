// Veyl Reach — render.js — all art drawn on canvas. No images, no network.

import { WORLD, SHIP, FLARE } from "./config.js";

export function createRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  let cam = { x: 0, y: 0, zoom: 1 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(canvas.clientWidth * dpr);
    canvas.height = Math.floor(canvas.clientHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function viewSize() {
    return { w: canvas.clientWidth, h: canvas.clientHeight };
  }

  function focus(world, dt) {
    // Camera follows the ship smoothly; zoom out a little at speed.
    const { w, h } = viewSize();
    const speed = Math.hypot(world.ship.vx, world.ship.vy);
    const targetZoom = Math.max(0.55, Math.min(1, 1 - speed / 1400));
    cam.zoom += (targetZoom - cam.zoom) * Math.min(1, dt * 2);
    const tx = world.ship.x - w / 2 / cam.zoom;
    const ty = world.ship.y - h / 2 / cam.zoom;
    cam.x += (tx - cam.x) * Math.min(1, dt * 4);
    cam.y += (ty - cam.y) * Math.min(1, dt * 4);
  }

  function screenToWorld(sx, sy) {
    return { x: cam.x + sx / cam.zoom, y: cam.y + sy / cam.zoom };
  }

  function worldToScreen(wx, wy) {
    return { x: (wx - cam.x) * cam.zoom, y: (wy - cam.y) * cam.zoom };
  }

  function drawBackground(world, time) {
    const { w, h } = viewSize();
    ctx.fillStyle = "#04060f";
    ctx.fillRect(0, 0, w, h);
    // Nebula blobs, fixed in world space, faint.
    ctx.save();
    ctx.globalAlpha = 0.5;
    nebula(world.star.x - 900, world.star.y - 700, 900, "#1b2a5e");
    nebula(world.star.x + 1200, world.star.y + 900, 1100, "#3a1b4e");
    nebula(world.star.x - 300, world.star.y + 1400, 800, "#0e3a3a");
    ctx.restore();
    // Stars with parallax by layer.
    for (const s of world.stars) {
      const px = (s.x - cam.x * (0.25 + s.layer * 0.2)) * cam.zoom;
      const py = (s.y - cam.y * (0.25 + s.layer * 0.2)) * cam.zoom;
      if (px < -4 || py < -4 || px > w + 4 || py > h + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.5 + s.tw);
      ctx.globalAlpha = tw * (0.5 + s.layer * 0.2);
      ctx.fillStyle = s.layer === 2 ? "#cfe4ff" : "#ffffff";
      ctx.beginPath();
      ctx.arc(px, py, s.r * cam.zoom, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function nebula(x, y, r, color) {
    const sx = (x - cam.x) * cam.zoom, sy = (y - cam.y) * cam.zoom;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * cam.zoom);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r * cam.zoom, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawStar(world) {
    const s = world.star;
    const sx = (s.x - cam.x) * cam.zoom, sy = (s.y - cam.y) * cam.zoom;
    const r = s.r * cam.zoom;
    const g = ctx.createRadialGradient(sx, sy, r * 0.2, sx, sy, r * 3.2);
    g.addColorStop(0, "rgba(255, 214, 120, 0.55)");
    g.addColorStop(0.35, "rgba(255, 170, 60, 0.18)");
    g.addColorStop(1, "rgba(255, 140, 40, 0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, r * 3.2, 0, Math.PI * 2); ctx.fill();
    const core = ctx.createRadialGradient(sx - r * 0.2, sy - r * 0.2, 0, sx, sy, r);
    core.addColorStop(0, "#fff7d6");
    core.addColorStop(0.6, "#ffd76a");
    core.addColorStop(1, "#ff9a2e");
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffe9a8";
    ctx.font = `600 ${Math.max(12, 13 * cam.zoom)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("AURALIS", sx, sy + r + 20);
  }

  function drawSite(world, site, time) {
    const sx = (site.x - cam.x) * cam.zoom, sy = (site.y - cam.y) * cam.zoom;
    const r = site.radius * cam.zoom;
    const { w, h } = viewSize();
    if (sx < -r - 200 || sy < -r - 200 || sx > w + r + 200 || sy > h + r + 200) return;

    // Scan ring.
    const ringR = (site.radius + 70) * cam.zoom;
    ctx.save();
    ctx.strokeStyle = site.surveyed ? "rgba(126, 240, 193, 0.35)" : "rgba(255, 255, 255, 0.30)";
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(sx, sy, ringR, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    if (site.kind === "planet") {
      const g = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
      g.addColorStop(0, lighten(site.color));
      g.addColorStop(0.55, site.color);
      g.addColorStop(1, darken(site.color));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
      // Surface bands for flavour.
      ctx.save();
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.clip();
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = "#ffffff";
      for (let i = -2; i <= 2; i++) {
        ctx.fillRect(sx - r, sy + i * r * 0.42 - r * 0.08, r * 2, r * 0.16);
      }
      ctx.restore();
      if (site.ringed) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(-0.4);
        ctx.strokeStyle = "rgba(220, 200, 255, 0.75)";
        ctx.lineWidth = Math.max(2, r * 0.12);
        ctx.beginPath(); ctx.ellipse(0, 0, r * 1.9, r * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "rgba(220, 200, 255, 0.35)";
        ctx.lineWidth = Math.max(1, r * 0.06);
        ctx.beginPath(); ctx.ellipse(0, 0, r * 2.25, r * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    } else if (site.id === "hollow") {
      // Pulsing signal rings.
      for (let i = 0; i < 3; i++) {
        const p = ((time * 0.35 + i / 3) % 1);
        ctx.strokeStyle = `rgba(126, 240, 193, ${0.7 * (1 - p)})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(sx, sy, r * (0.4 + p * 1.6), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = "#7ef0c1";
      ctx.beginPath(); ctx.arc(sx, sy, r * 0.18, 0, Math.PI * 2); ctx.fill();
    } else if (site.id === "ark") {
      // Derelict hull: long dark hull with a broken spine.
      ctx.save();
      ctx.translate(sx, sy); ctx.rotate(0.5);
      ctx.fillStyle = "#5a5f6b";
      ctx.fillRect(-r * 1.4, -r * 0.22, r * 2.8, r * 0.44);
      ctx.fillStyle = "#3a3e48";
      ctx.fillRect(-r * 0.5, -r * 0.5, r * 0.5, r);
      ctx.fillStyle = "#e8d27a";
      ctx.fillRect(r * 0.9, -r * 0.1, r * 0.28, r * 0.2);
      ctx.restore();
    } else {
      // Crystal field: cluster of glowing shards.
      ctx.save();
      ctx.translate(sx, sy);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const px = Math.cos(a) * r * 0.6, py = Math.sin(a) * r * 0.6;
        ctx.fillStyle = i % 2 ? "#9fd8ff" : "#d8f0ff";
        ctx.beginPath();
        ctx.moveTo(px, py - r * 0.7);
        ctx.lineTo(px + r * 0.22, py + r * 0.3);
        ctx.lineTo(px - r * 0.22, py + r * 0.3);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    // Label + surveyed tick.
    ctx.fillStyle = site.surveyed ? "#7ef0c1" : "#e8ecff";
    ctx.font = `600 ${Math.max(11, 12 * cam.zoom)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText((site.surveyed ? "✓ " : "") + site.name.toUpperCase(), sx, sy - r - 12);
  }

  function drawStation(world, time) {
    const st = world.station;
    const sx = (st.x - cam.x) * cam.zoom, sy = (st.y - cam.y) * cam.zoom;
    const r = st.r * cam.zoom;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(time * 0.25);
    ctx.strokeStyle = "#8fd8ff";
    ctx.lineWidth = Math.max(2, r * 0.1);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#274b63";
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillRect(-r * 0.08, -r * 1.25, r * 0.16, r * 0.5);
    }
    ctx.restore();
    ctx.fillStyle = "#cfe9ff";
    ctx.beginPath(); ctx.arc(sx, sy, r * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#12303f";
    ctx.beginPath(); ctx.arc(sx, sy, r * 0.2, 0, Math.PI * 2); ctx.fill();
    // Dock ring.
    ctx.strokeStyle = world.docked ? "rgba(126,240,193,0.8)" : "rgba(143,216,255,0.4)";
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(sx, sy, WORLD.dockRadius * cam.zoom, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#e8ecff";
    ctx.font = `600 ${Math.max(11, 12 * cam.zoom)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("WAYSTATION HALCYON", sx, sy - r - 16);
  }

  function drawAsteroids(world) {
    ctx.fillStyle = "#8d929e";
    for (const a of world.asteroids) {
      const sx = (a.x - cam.x) * cam.zoom, sy = (a.y - cam.y) * cam.zoom;
      const { w, h } = viewSize();
      if (sx < -40 || sy < -40 || sx > w + 40 || sy > h + 40) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a.rot);
      ctx.beginPath();
      for (let i = 0; i < a.verts.length; i++) {
        const ang = (i / a.verts.length) * Math.PI * 2;
        const rr = a.r * a.verts[i] * cam.zoom;
        const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = "#7d8290";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.25)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawShip(world, time) {
    const sh = world.ship;
    const sx = (sh.x - cam.x) * cam.zoom, sy = (sh.y - cam.y) * cam.zoom;
    const r = SHIP.radius * cam.zoom;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(sh.angle + Math.PI / 2);
    // Engine flame.
    if (sh.thrusting) {
      const fl = r * (1.1 + Math.random() * 0.7) * (sh.boosting ? 1.5 : 1);
      const g = ctx.createLinearGradient(0, r * 0.6, 0, r * 0.6 + fl);
      g.addColorStop(0, "rgba(255, 220, 120, 0.95)");
      g.addColorStop(1, "rgba(255, 90, 40, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, r * 0.6);
      ctx.lineTo(0, r * 0.6 + fl);
      ctx.lineTo(r * 0.45, r * 0.6);
      ctx.closePath(); ctx.fill();
    }
    // Hull.
    ctx.fillStyle = "#dfe6f2";
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.3);
    ctx.lineTo(r * 0.85, r * 0.9);
    ctx.lineTo(0, r * 0.45);
    ctx.lineTo(-r * 0.85, r * 0.9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#3fa7c9";
    ctx.beginPath(); ctx.arc(0, -r * 0.25, r * 0.32, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Scan beam while surveying.
    if (world.scanning) {
      const site = world.sites.find((s) => s.id === world.scanning);
      if (site) {
        const tx = (site.x - cam.x) * cam.zoom, ty = (site.y - cam.y) * cam.zoom;
        const p = site.scanProgress;
        ctx.save();
        ctx.strokeStyle = `rgba(126, 240, 193, ${0.5 + 0.4 * Math.sin(time * 8)})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.strokeStyle = "rgba(126, 240, 193, 0.9)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tx, ty, (site.radius + 70) * cam.zoom * p, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#7ef0c1";
        ctx.font = "600 13px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`SCANNING ${site.name.toUpperCase()} — ${Math.floor(p * 100)}%`, tx, ty - (site.radius + 70) * cam.zoom - 10);
        ctx.restore();
      }
    }

    // Autopilot course line.
    if (world.autopilot && world.course) {
      const tx = (world.course.x - cam.x) * cam.zoom, ty = (world.course.y - cam.y) * cam.zoom;
      ctx.save();
      ctx.strokeStyle = "rgba(255, 214, 120, 0.55)";
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(255, 214, 120, 0.9)";
      ctx.beginPath(); ctx.arc(tx, ty, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  function drawFlareTint(world) {
    if (world.flare.phase === "active") {
      const { w, h } = viewSize();
      ctx.fillStyle = "rgba(255, 90, 40, 0.10)";
      ctx.fillRect(0, 0, w, h);
    }
  }

  function lighten(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, ((n >> 16) & 255) + 60);
    const g = Math.min(255, ((n >> 8) & 255) + 60);
    const b = Math.min(255, (n & 255) + 60);
    return `rgb(${r},${g},${b})`;
  }
  function darken(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, ((n >> 16) & 255) - 70);
    const g = Math.max(0, ((n >> 8) & 255) - 70);
    const b = Math.max(0, (n & 255) - 70);
    return `rgb(${r},${g},${b})`;
  }

  return {
    resize, focus, screenToWorld, worldToScreen, viewSize,
    render(world, time) {
      drawBackground(world, time);
      ctx.save();
      drawStar(world);
      for (const s of world.sites) drawSite(world, s, time);
      drawStation(world, time);
      drawAsteroids(world);
      drawShip(world, time);
      ctx.restore();
      drawFlareTint(world);
    },
  };
}
