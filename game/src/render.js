"use strict";
/* Stressforge Sandbox - canvas rendering.
   Dark canyon backdrop, neon stress veins on every beam,
   chunky joints, debris sparks and motion trails. */

var SF = SF || {};

SF.drawScene = function (ctx, w, view) {
  SF.drawBackdrop(ctx, w);
  if (view.buildMode) SF.drawGrid(ctx);
  SF.drawTrails(ctx, w);
  SF.drawLinks(ctx, w);
  SF.drawPoints(ctx, w);
  if (w.crate) SF.drawCrate(ctx, w.crate);
  if (w.ball) SF.drawBall(ctx, w.ball);
  if (w.cart) SF.drawCart(ctx, w.cart);
  SF.drawParticles(ctx, w);
  if (view.ghost) SF.drawGhost(ctx, view.ghost);
  SF.drawLabels(ctx, w, view);
};

SF.drawBackdrop = function (ctx, w) {
  var sky = ctx.createLinearGradient(0, 0, 0, SF.H);
  sky.addColorStop(0, "#141a3d");
  sky.addColorStop(0.55, "#241447");
  sky.addColorStop(1, "#3a1c4d");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SF.W, SF.H);
  // Stars.
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  var rng = SF.makeRng(77);
  for (var i = 0; i < 70; i++) {
    ctx.fillRect(rng() * SF.W, rng() * 200, 2, 2);
  }
  // Moon.
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath(); ctx.arc(1120, 70, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e8cf8a";
  ctx.beginPath(); ctx.arc(1110, 62, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1130, 80, 4, 0, Math.PI * 2); ctx.fill();
  // Distant mesas.
  ctx.fillStyle = "#3a2a72";
  ctx.beginPath();
  ctx.moveTo(0, 428); ctx.lineTo(0, 300); ctx.lineTo(150, 300); ctx.lineTo(210, 350);
  ctx.lineTo(330, 350); ctx.lineTo(390, 428); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1280, 428); ctx.lineTo(1280, 280); ctx.lineTo(1120, 280); ctx.lineTo(1050, 340);
  ctx.lineTo(920, 340); ctx.lineTo(880, 428); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#1d1440";
  ctx.beginPath();
  ctx.moveTo(430, 536); ctx.lineTo(520, 380); ctx.lineTo(700, 380); ctx.lineTo(790, 536);
  ctx.closePath(); ctx.fill();
  // Terrain.
  ctx.beginPath();
  ctx.moveTo(0, SF.H);
  for (var x = 0; x <= SF.W; x += 16) ctx.lineTo(x, SF.groundY(x));
  ctx.lineTo(SF.W, SF.H);
  ctx.closePath();
  var rock = ctx.createLinearGradient(0, 400, 0, SF.H);
  rock.addColorStop(0, "#4a2b3d");
  rock.addColorStop(1, "#221226");
  ctx.fillStyle = rock;
  ctx.fill();
  // Neon rim on the terrain edge.
  ctx.beginPath();
  for (var rx = 0; rx <= SF.W; rx += 16) {
    if (rx === 0) ctx.moveTo(rx, SF.groundY(rx));
    else ctx.lineTo(rx, SF.groundY(rx));
  }
  ctx.strokeStyle = "#ffb020";
  ctx.lineWidth = 4;
  ctx.stroke();
  // Anchor pads on both cliffs.
  SF.drawPad(ctx, 340, 428);
  SF.drawPad(ctx, 940, 428);
};

SF.drawPad = function (ctx, x, y) {
  ctx.fillStyle = "#39438f";
  ctx.fillRect(x - 26, y - 8, 52, 10);
  ctx.fillStyle = "#ffd75e";
  ctx.fillRect(x - 26, y - 12, 52, 4);
};

SF.drawGrid = function (ctx) {
  ctx.fillStyle = "rgba(160,180,255,0.35)";
  for (var x = SF.GRID; x < SF.W; x += SF.GRID) {
    for (var y = SF.GRID; y < 430; y += SF.GRID) {
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }
};

SF.drawLinks = function (ctx, w) {
  for (var i = 0; i < w.links.length; i++) {
    var l = w.links[i];
    if (l.broken) continue;
    var shown = Math.max(Math.abs(l.strain), (l.peak || 0) * 0.9) * 2.0;
    var col = SF.stressColor(shown, l.limit);
    // Beam body.
    ctx.beginPath();
    ctx.moveTo(l.a.x, l.a.y);
    ctx.lineTo(l.b.x, l.b.y);
    ctx.strokeStyle = l.kind === "plate" ? "#5a648f" : "#2c3568";
    ctx.lineWidth = l.kind === "plate" ? 13 : l.kind === "chain" ? 4 : 9;
    ctx.lineCap = "round";
    ctx.stroke();
    // Neon stress vein.
    ctx.beginPath();
    ctx.moveTo(l.a.x, l.a.y);
    ctx.lineTo(l.b.x, l.b.y);
    ctx.strokeStyle = col;
    ctx.lineWidth = l.kind === "plate" ? 5 : 3.5;
    ctx.stroke();
  }
};

SF.drawPoints = function (ctx, w) {
  for (var i = 0; i < w.points.length; i++) {
    var p = w.points[i];
    if (p.kind === "crate" || p.kind === "ball") continue;
    if (p.wheel) { SF.drawWheel(ctx, p); continue; }
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.pinned ? 8 : 6, 0, Math.PI * 2);
    ctx.fillStyle = p.pinned ? "#ffd75e" : "#dfe6ff";
    ctx.fill();
    ctx.strokeStyle = "#10142b";
    ctx.lineWidth = 2;
    ctx.stroke();
    if (p.thruster) SF.drawThruster(ctx, p);
  }
};

SF.drawWheel = function (ctx, p) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
  ctx.fillStyle = "#14142b";
  ctx.fill();
  ctx.strokeStyle = "#7df0c0";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#dfe6ff";
  ctx.fill();
};

SF.drawThruster = function (ctx, p) {
  ctx.fillStyle = "#ff7a3c";
  ctx.beginPath();
  ctx.moveTo(p.x - 6, p.y - 7);
  ctx.lineTo(p.x - 20, p.y);
  ctx.lineTo(p.x - 6, p.y + 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffd75e";
  ctx.beginPath();
  ctx.moveTo(p.x - 14, p.y - 4);
  ctx.lineTo(p.x - 30, p.y);
  ctx.lineTo(p.x - 14, p.y + 4);
  ctx.closePath();
  ctx.fill();
};

SF.drawCrate = function (ctx, c) {
  var s = c.radius * 1.7;
  ctx.fillStyle = "#8a5a24";
  ctx.fillRect(c.x - s / 2, c.y - s / 2, s, s);
  ctx.strokeStyle = "#ffd75e";
  ctx.lineWidth = 4;
  ctx.strokeRect(c.x - s / 2, c.y - s / 2, s, s);
  ctx.beginPath();
  ctx.moveTo(c.x - s / 2, c.y - s / 2); ctx.lineTo(c.x + s / 2, c.y + s / 2);
  ctx.moveTo(c.x + s / 2, c.y - s / 2); ctx.lineTo(c.x - s / 2, c.y + s / 2);
  ctx.strokeStyle = "#5e3d16";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 15px Arial";
  ctx.textAlign = "center";
  ctx.fillText(Math.round(c.mass * 60) + " kg", c.x, c.y - s / 2 - 8);
};

SF.drawBall = function (ctx, b) {
  var g = ctx.createRadialGradient(b.x - 10, b.y - 12, 4, b.x, b.y, b.radius);
  g.addColorStop(0, "#cfd8ff");
  g.addColorStop(0.5, "#5a648f");
  g.addColorStop(1, "#232a4d");
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "#ffb020";
  ctx.lineWidth = 3;
  ctx.stroke();
};

SF.drawCart = function (ctx, cart) {
  var a = cart[0], b = cart[1], c = cart[2], d = cart[3];
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fillStyle = "#e04d6b";
  ctx.fill();
  ctx.strokeStyle = "#ffd75e";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 16px Arial";
  ctx.textAlign = "center";
  ctx.fillText("SLED", (a.x + c.x) / 2, (a.y + c.y) / 2 + 6);
};

SF.drawTrails = function (ctx, w) {
  var tracked = [];
  if (w.ball) tracked.push(w.ball);
  if (w.cart) tracked.push(w.cart[0], w.cart[2]);
  if (w.crate) tracked.push(w.crate);
  for (var i = 0; i < tracked.length; i++) {
    var t = tracked[i].trail;
    if (t.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(t[0].x, t[0].y);
    for (var j = 1; j < t.length; j++) ctx.lineTo(t[j].x, t[j].y);
    ctx.strokeStyle = "rgba(125,240,192,0.5)";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
};

SF.drawParticles = function (ctx, w) {
  for (var i = 0; i < w.particles.length; i++) {
    var p = w.particles[i];
    var f = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = f;
    ctx.fillStyle = p.hot ? "#ffb020" : "#aeb8ff";
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
};

SF.drawGhost = function (ctx, ghost) {
  ctx.beginPath();
  ctx.moveTo(ghost.x1, ghost.y1);
  ctx.lineTo(ghost.x2, ghost.y2);
  ctx.strokeStyle = "#7df0c0";
  ctx.lineWidth = 7;
  ctx.setLineDash([12, 8]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(ghost.x1, ghost.y1, 8, 0, Math.PI * 2);
  ctx.arc(ghost.x2, ghost.y2, 8, 0, Math.PI * 2);
  ctx.fillStyle = "#7df0c0";
  ctx.fill();
  var len = Math.round(Math.hypot(ghost.x2 - ghost.x1, ghost.y2 - ghost.y1));
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 18px Arial";
  ctx.textAlign = "center";
  ctx.fillText(len + " px beam", (ghost.x1 + ghost.x2) / 2, (ghost.y1 + ghost.y2) / 2 - 16);
};

SF.drawLabels = function (ctx, w, view) {
  ctx.textAlign = "left";
  ctx.font = "900 22px Arial";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(view.challengeName, 18, 34);
  ctx.font = "700 15px Arial";
  ctx.fillStyle = "#aeb8ff";
  ctx.fillText(view.modeLabel, 18, 56);
  if (w.breaks > 0) {
    ctx.font = "900 19px Arial";
    ctx.fillStyle = "#ff8a8a";
    ctx.fillText(w.breaks === 1 ? "1 joint broken" : w.breaks + " joints broken", 18, 82);
  }
};
