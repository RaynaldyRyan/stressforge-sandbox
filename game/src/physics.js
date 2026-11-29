"use strict";
/* Stressforge Sandbox - Verlet physics core.
   Points + distance constraints. Strain = (len - rest) / rest.
   Beams break when strain passes their threshold; strain also
   drives the blue -> amber -> red stress-vein colors. */

var SF = SF || {};

SF.makeRng = function (seed) {
  var s = (seed >>> 0) || 1;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

SF.W = 1280;
SF.H = 556;
SF.GRAVITY = 980;
SF.GRID = 20;

SF.groundY = function (x) {
  // Left plateau, canyon floor, right plateau, with smooth ramps.
  if (x < 340) return 428;
  if (x < 420) return 428 + (x - 340) * 1.35;
  if (x < 860) return 536;
  if (x < 940) return 536 - (x - 860) * 1.35;
  return 428;
};

SF.createWorld = function (seed) {
  return {
    rng: SF.makeRng(seed),
    points: [],
    links: [],
    particles: [],
    trails: [],
    time: 0,
    breaks: 0,
    firstBreakAt: -1,
    massUsed: 0,
    loadHeld: 0,
    crate: null,
    ball: null,
    cart: null,
    failed: false
  };
};

SF.addPoint = function (w, x, y, opts) {
  opts = opts || {};
  var p = {
    x: x, y: y, px: x, py: y,
    mass: opts.mass || 1,
    pinned: !!opts.pinned,
    wheel: !!opts.wheel,
    radius: opts.radius || 5,
    thruster: opts.thruster || 0,
    kind: opts.kind || "node",
    trail: []
  };
  w.points.push(p);
  return p;
};

SF.findPoint = function (w, x, y, maxDist) {
  var best = null, bestD = maxDist;
  for (var i = 0; i < w.points.length; i++) {
    var p = w.points[i];
    var d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
};

SF.snap = function (v) { return Math.round(v / SF.GRID) * SF.GRID; };

SF.pointAt = function (w, x, y) {
  var sx = SF.snap(x), sy = SF.snap(y);
  var p = SF.findPoint(w, sx, sy, 13);
  if (!p) p = SF.addPoint(w, sx, sy, {});
  return p;
};

SF.addLink = function (w, a, b, kind) {
  if (a === b) return null;
  for (var i = 0; i < w.links.length; i++) {
    var l = w.links[i];
    if (!l.broken && ((l.a === a && l.b === b) || (l.a === b && l.b === a))) return l;
  }
  var rest = Math.hypot(b.x - a.x, b.y - a.y);
  var link = {
    a: a, b: b, rest: rest, kind: kind || "beam",
    strain: 0, broken: false,
    limit: kind === "plate" ? 0.14 : kind === "chain" ? 0.30 : 0.22
  };
  w.links.push(link);
  return link;
};

SF.spawnDebris = function (w, x, y, n, hot) {
  for (var i = 0; i < n; i++) {
    var a = w.rng() * Math.PI * 2;
    var sp = 40 + w.rng() * 220;
    w.particles.push({
      x: x, y: y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
      life: 0.7 + w.rng() * 0.9, maxLife: 1.6,
      size: 2 + w.rng() * 4, hot: !!hot
    });
  }
};

SF.stepPhysics = function (w, dt) {
  var i, p, l;
  // Integrate (Verlet).
  for (i = 0; i < w.points.length; i++) {
    p = w.points[i];
    if (p.pinned) { p.px = p.x; p.py = p.y; continue; }
    var vx = (p.x - p.px) * 0.999;
    var vy = (p.y - p.py) * 0.999;
    p.px = p.x; p.py = p.y;
    var ax = 0, ay = SF.GRAVITY;
    if (p.thruster) {
      ax += p.thruster * 2600;
      ay -= p.thruster * 900;
      if (w.rng() < 0.75) {
        w.particles.push({
          x: p.x - 10, y: p.y + 4,
          vx: -160 - w.rng() * 140, vy: 40 + w.rng() * 60,
          life: 0.35 + w.rng() * 0.3, maxLife: 0.65,
          size: 3 + w.rng() * 5, hot: true
        });
      }
    }
    p.x += vx + ax * dt * dt;
    p.y += vy + ay * dt * dt;
  }
  // Solve constraints first, then measure strain on the solved
  // positions so the settle transient cannot snap a healthy joint.
  // Body contact runs once per step: applying it inside the solver
  // loop pumps the crate upward a little on every iteration.
  for (var iter = 0; iter < 12; iter++) {
    SF.solveLinks(w);
    SF.collideGround(w);
  }
  SF.collideBodies(w);
  for (var iter2 = 0; iter2 < 8; iter2++) {
    SF.solveLinks(w);
    SF.collideGround(w);
  }
  // Measure strain on the solved positions; break overstressed links.
  for (i = 0; i < w.links.length; i++) {
    l = w.links[i];
    if (l.broken) continue;
    var dx = l.b.x - l.a.x, dy = l.b.y - l.a.y;
    var len = Math.hypot(dx, dy) || 0.0001;
    l.strain = (len - l.rest) / l.rest;
    l.peak = Math.max(l.peak || 0, Math.abs(l.strain));
    if (Math.abs(l.strain) > l.limit) {
      l.broken = true;
      w.breaks++;
      if (w.firstBreakAt < 0) w.firstBreakAt = w.time;
      SF.spawnDebris(w, (l.a.x + l.b.x) / 2, (l.a.y + l.b.y) / 2, 9, true);
    }
  }
  // Final strain refresh for coloring.
  for (i = 0; i < w.links.length; i++) {
    l = w.links[i];
    if (l.broken) continue;
    l.strain = (Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) - l.rest) / l.rest;
  }
  // Particles and trails.
  for (i = w.particles.length - 1; i >= 0; i--) {
    var pt = w.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) { w.particles.splice(i, 1); continue; }
    pt.vy += SF.GRAVITY * 0.55 * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
  }
  var tracked = [];
  if (w.ball) tracked.push(w.ball);
  if (w.cart) tracked.push(w.cart[0], w.cart[2]);
  if (w.crate) tracked.push(w.crate);
  for (i = 0; i < tracked.length; i++) {
    p = tracked[i];
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 42) p.trail.shift();
  }
  w.time += dt;
  SF.updateLoad(w);
};

SF.solveLinks = function (w) {
  for (var i = 0; i < w.links.length; i++) {
    var l = w.links[i];
    if (l.broken) continue;
    var ddx = l.b.x - l.a.x, ddy = l.b.y - l.a.y;
    var d = Math.hypot(ddx, ddy) || 0.0001;
    var diff = (d - l.rest) / d;
    var wa = l.a.pinned ? 0 : 1 / l.a.mass;
    var wb = l.b.pinned ? 0 : 1 / l.b.mass;
    var sum = wa + wb;
    if (sum === 0) continue;
    l.a.x += ddx * diff * (wa / sum);
    l.a.y += ddy * diff * (wa / sum);
    l.b.x -= ddx * diff * (wb / sum);
    l.b.y -= ddy * diff * (wb / sum);
  }
};

SF.collideGround = function (w) {
  for (var i = 0; i < w.points.length; i++) {
    var p = w.points[i];
    if (p.pinned) continue;
    var gy = SF.groundY(p.x) - p.radius;
    if (p.y > gy) {
      p.y = gy;
      p.px += (p.x - p.px) * 0.35; // ground friction
    }
    if (p.x < p.radius) p.x = p.radius;
    if (p.x > SF.W - p.radius) p.x = SF.W - p.radius;
  }
};

SF.collideBodies = function (w) {
  // Heavy bodies (crate, wrecking ball) push on beam segments.
  var bodies = [];
  if (w.crate) bodies.push(w.crate);
  if (w.ball) bodies.push(w.ball);
  for (var b = 0; b < bodies.length; b++) {
    var body = bodies[b];
    for (var i = 0; i < w.links.length; i++) {
      var l = w.links[i];
      if (l.broken || l.kind === "chain") continue;
      SF.pushBodyOnSegment(body, l);
    }
  }
};

SF.pushBodyOnSegment = function (body, l) {
  var ax = l.a.x, ay = l.a.y, bx = l.b.x, by = l.b.y;
  var abx = bx - ax, aby = by - ay;
  var len2 = abx * abx + aby * aby || 0.0001;
  var t = ((body.x - ax) * abx + (body.y - ay) * aby) / len2;
  t = Math.max(0, Math.min(1, t));
  var cx = ax + abx * t, cy = ay + aby * t;
  var dx = body.x - cx, dy = body.y - cy;
  var d = Math.hypot(dx, dy);
  var minD = body.radius + 5;
  if (d >= minD || d === 0) return;
  var nx = dx / d, ny = dy / d;
  var push = minD - d;
  var bodyShare = 0.25, segShare = 0.75;
  body.x += nx * push * bodyShare;
  body.y += ny * push * bodyShare;
  // Inelastic contact: damp the body's velocity so a resting crate
  // settles instead of bouncing or skating along the deck.
  body.px = body.x - (body.x - body.px) * 0.55;
  body.py = body.y - (body.y - body.py) * 0.55;
  if (!l.a.pinned) {
    l.a.x -= nx * push * segShare * (1 - t); l.a.y -= ny * push * segShare * (1 - t);
    l.a.px -= nx * push * segShare * (1 - t); l.a.py -= ny * push * segShare * (1 - t);
  }
  if (!l.b.pinned) {
    l.b.x -= nx * push * segShare * t; l.b.y -= ny * push * segShare * t;
    l.b.px -= nx * push * segShare * t; l.b.py -= ny * push * segShare * t;
  }
};

SF.updateLoad = function (w) {
  // Load held = crate weight while it rests above the canyon floor.
  if (!w.crate) { w.loadHeld = 0; return; }
  var floor = SF.groundY(w.crate.x) - w.crate.radius;
  var resting = w.crate.y < floor - 4;
  w.loadHeld = resting ? Math.round(w.crate.mass * 60) : 0;
  if (!resting && w.time > 1 && !w.failed && w.crate.y > 470) w.failed = true;
};

SF.stressColor = function (strain, limit) {
  var t = Math.min(1, Math.abs(strain) / (limit || 0.16));
  // blue -> cyan -> amber -> red -> white-hot
  var stops = [
    [0.0, 70, 130, 255],
    [0.35, 40, 220, 255],
    [0.6, 255, 190, 40],
    [0.85, 255, 70, 40],
    [1.0, 255, 240, 220]
  ];
  for (var i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      var a = stops[i - 1], b = stops[i];
      var f = (t - a[0]) / (b[0] - a[0]);
      var r = Math.round(a[1] + (b[1] - a[1]) * f);
      var g = Math.round(a[2] + (b[2] - a[2]) * f);
      var bl = Math.round(a[3] + (b[3] - a[3]) * f);
      return "rgb(" + r + "," + g + "," + bl + ")";
    }
  }
  return "rgb(255,240,220)";
};
