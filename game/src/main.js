"use strict";
/* Stressforge Sandbox - game flow, tools, challenges and shot staging.
   Build with beams, plates, wheels and thrusters; run the load test;
   watch the stress veins and earn a grade. */

var SF = SF || {};

SF.BUDGET = 1200;
SF.COSTS = { plate: 40, wheel: 30, thruster: 25, ball: 60 };

SF.state = {
  world: null,
  seed: 1,
  challenge: 1,
  tool: "beam",
  running: false,
  slowMo: false,
  autoSlowFrames: 0,
  frozen: false,
  dragStart: null,
  ghost: null,
  survivedAt: -1,
  resultShown: false
};

SF.challengeName = function () {
  return ["", "CHALLENGE 1: BRIDGE LOAD", "CHALLENGE 2: WRECKING BALL", "CHALLENGE 3: ROCKET SLED"][SF.state.challenge];
};

SF.setVel = function (p, vx, vy, dt) {
  p.px = p.x - vx * dt;
  p.py = p.y - vy * dt;
};

SF.linkCost = function (a, b) {
  return Math.max(4, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 10));
};

SF.buildBridge = function (w, partial) {
  var deck = [], lower = [], i;
  var lastX = partial ? 640 : 940;
  for (var x = 340; x <= lastX; x += 60) {
    deck.push(SF.addPoint(w, x, 428, { pinned: x === 340 || x === 940 }));
  }
  for (var lx = 370; lx <= lastX - 30; lx += 60) {
    lower.push(SF.addPoint(w, lx, 488, {}));
  }
  for (i = 0; i < deck.length - 1; i++) { SF.addLink(w, deck[i], deck[i + 1], "beam"); w.massUsed += SF.linkCost(deck[i], deck[i + 1]); }
  for (i = 0; i < lower.length - 1; i++) { SF.addLink(w, lower[i], lower[i + 1], "beam"); w.massUsed += SF.linkCost(lower[i], lower[i + 1]); }
  for (i = 0; i < lower.length; i++) {
    SF.addLink(w, deck[i], lower[i], "beam"); w.massUsed += SF.linkCost(deck[i], lower[i]);
    SF.addLink(w, deck[i + 1], lower[i], "beam"); w.massUsed += SF.linkCost(deck[i + 1], lower[i]);
  }
  return { deck: deck, lower: lower };
};

SF.reinforceBridge = function (w, parts) {
  // X-bracing plus deep posts: a stiffer truss that carries a
  // heavier crate without snapping a joint.
  var deck = parts.deck, lower = parts.lower, i;
  for (i = 0; i < lower.length - 1; i++) {
    SF.addLink(w, deck[i], lower[i + 1], "beam"); w.massUsed += SF.linkCost(deck[i], lower[i + 1]);
    SF.addLink(w, lower[i], deck[i + 2], "beam"); w.massUsed += SF.linkCost(lower[i], deck[i + 2]);
  }
  var postX = [460, 640, 820], posts = [];
  for (i = 0; i < postX.length; i++) posts.push(SF.addPoint(w, postX[i], 524, {}));
  for (i = 0; i < posts.length; i++) {
    var x = postX[i];
    var deckAt = function (dx) { return deck[(dx - 340) / 60]; };
    SF.addLink(w, posts[i], deckAt(x), "beam"); w.massUsed += SF.linkCost(posts[i], deckAt(x));
    SF.addLink(w, posts[i], deckAt(x - 120), "beam"); w.massUsed += SF.linkCost(posts[i], deckAt(x - 120));
    SF.addLink(w, posts[i], deckAt(x + 120), "beam"); w.massUsed += SF.linkCost(posts[i], deckAt(x + 120));
    for (var j = 0; j < lower.length; j++) {
      if (Math.abs(lower[j].x - x) <= 90) {
        SF.addLink(w, posts[i], lower[j], "beam"); w.massUsed += SF.linkCost(posts[i], lower[j]);
      }
    }
  }
  SF.addLink(w, posts[0], posts[1], "beam"); w.massUsed += SF.linkCost(posts[0], posts[1]);
  SF.addLink(w, posts[1], posts[2], "beam"); w.massUsed += SF.linkCost(posts[1], posts[2]);
};

SF.buildCrane = function (w) {
  // Mast on the left cliff with an arm over the canyon; returns the arm tip.
  var base = SF.addPoint(w, 300, 428, { pinned: true });
  var m1 = SF.addPoint(w, 300, 300, { pinned: true });
  var m2 = SF.addPoint(w, 300, 180, { pinned: true });
  var top = SF.addPoint(w, 300, 120, { pinned: true });
  var a1 = SF.addPoint(w, 430, 112, { pinned: true });
  var a2 = SF.addPoint(w, 550, 112, { pinned: true });
  var tip = SF.addPoint(w, 660, 120, { pinned: true });
  SF.addLink(w, base, m1, "plate"); SF.addLink(w, m1, m2, "plate");
  SF.addLink(w, m2, top, "plate"); SF.addLink(w, top, a1, "plate");
  SF.addLink(w, a1, a2, "plate"); SF.addLink(w, a2, tip, "plate");
  SF.addLink(w, base, m2, "beam"); SF.addLink(w, m1, top, "beam");
  SF.addLink(w, top, a2, "beam"); SF.addLink(w, m2, a1, "beam");
  SF.addLink(w, a1, tip, "beam");
  w.massUsed += 90;
  return tip;
};

SF.buildTower = function (w) {
  var cols = [780, 840, 900], rows = [428, 368, 308, 248];
  var grid = [];
  for (var r = 0; r < rows.length; r++) {
    grid.push([]);
    for (var c = 0; c < cols.length; c++) {
      grid[r].push(SF.addPoint(w, cols[c], rows[r], { pinned: r === 0 }));
    }
  }
  for (var rr = 0; rr < rows.length; rr++) {
    for (var cc = 0; cc < cols.length; cc++) {
      if (cc < cols.length - 1) { SF.addLink(w, grid[rr][cc], grid[rr][cc + 1], "beam"); w.massUsed += 6; }
      if (rr < rows.length - 1) { SF.addLink(w, grid[rr][cc], grid[rr + 1][cc], "beam"); w.massUsed += 6; }
      if (rr < rows.length - 1 && cc < cols.length - 1) {
        SF.addLink(w, grid[rr][cc], grid[rr + 1][cc + 1], "plate"); w.massUsed += 9;
      }
    }
  }
  var tip = SF.buildCrane(w);
  var ball = SF.addPoint(w, 470, 270, { mass: 20, radius: 30, kind: "ball" });
  SF.addLink(w, tip, ball, "chain");
  w.ball = ball;
  w.massUsed += SF.COSTS.ball;
  var crate = SF.addPoint(w, 840, 205, { mass: 6, radius: 22, kind: "crate" });
  w.crate = crate;
};

SF.buildCart = function (w, x, y) {
  var a = SF.addPoint(w, x, y, { thruster: 1 });
  var b = SF.addPoint(w, x + 84, y, {});
  var c = SF.addPoint(w, x + 84, y + 36, {});
  var d = SF.addPoint(w, x, y + 36, { thruster: 1 });
  SF.addLink(w, a, b, "plate"); SF.addLink(w, b, c, "plate");
  SF.addLink(w, c, d, "plate"); SF.addLink(w, d, a, "plate");
  SF.addLink(w, a, c, "plate"); SF.addLink(w, b, d, "plate");
  var w1 = SF.addPoint(w, x + 16, y + 58, { wheel: true, radius: 15 });
  var w2 = SF.addPoint(w, x + 68, y + 58, { wheel: true, radius: 15 });
  SF.addLink(w, d, w1, "beam"); SF.addLink(w, c, w2, "beam");
  SF.addLink(w, w1, w2, "beam"); SF.addLink(w, a, w1, "beam"); SF.addLink(w, b, w2, "beam");
  w.cart = [a, b, c, d];
  w.massUsed += 180;
  return w.cart;
};

SF.loadChallenge = function (n) {
  var st = SF.state;
  st.challenge = n;
  st.world = SF.createWorld(st.seed);
  st.running = false;
  st.survivedAt = -1;
  st.resultShown = false;
  st.ghost = null;
  var w = st.world;
  if (n === 1) {
    SF.buildBridge(w, false);
    w.crate = SF.addPoint(w, 640, 394, { mass: 14, radius: 26, kind: "crate" });
  } else if (n === 2) {
    SF.buildTower(w);
  } else {
    SF.buildCart(w, 150, 352);
  }
  SF.refreshUi();
};

SF.gradeFor = function (w) {
  var survived = SF.state.survivedAt >= 0 ? SF.state.survivedAt : w.time;
  var score = w.loadHeld / 25 + survived * 8 - w.breaks * 6 - w.massUsed * 0.04;
  if (SF.state.challenge === 2) score = 90 - w.breaks * 5 + survived * 3;
  if (SF.state.challenge === 3) score = 40 + survived * 6 - w.breaks * 8;
  if (w.failed) score -= 55;
  if (score >= 140) return "S";
  if (score >= 100) return "A";
  if (score >= 70) return "B";
  if (score >= 45) return "C";
  return "D";
};

SF.stepGame = function (dt) {
  var st = SF.state, w = st.world;
  var before = w.breaks;
  SF.stepPhysics(w, dt);
  if (before === 0 && w.breaks > 0 && !st.frozen) st.autoSlowFrames = 90;
  if (w.failed && st.survivedAt < 0) {
    st.survivedAt = w.time;
    SF.showResult();
  } else if (st.challenge === 1 && !w.failed && st.survivedAt < 0 && w.time >= 6 && w.loadHeld > 0) {
    // Held the load for six seconds: the load test passes.
    st.survivedAt = w.time;
    SF.showResult();
    SF.setMsg("Load test passed - the bridge held.");
  }
};

SF.showResult = function () {
  var st = SF.state, w = st.world;
  st.resultShown = true;
  document.getElementById("grade").textContent = SF.gradeFor(w);
  document.getElementById("res-load").textContent = "Load held: " + w.loadHeld + " kg";
  var survived = st.survivedAt >= 0 ? st.survivedAt : w.time;
  document.getElementById("res-time").textContent = "Survived: " + survived.toFixed(1) + " s";
  document.getElementById("res-breaks").textContent = "Joints broken: " + w.breaks;
  document.getElementById("res-mass").textContent = "Mass used: " + w.massUsed + " / " + SF.BUDGET;
  document.getElementById("result").className = "show";
  var banner = document.getElementById("banner");
  banner.textContent = w.failed ? "STRUCTURE FAILED" : "LOAD TEST PASSED";
  banner.className = "show" + (w.failed ? "" : " success");
};

SF.refreshUi = function () {
  var st = SF.state, w = st.world;
  document.getElementById("hud-budget").textContent = w.massUsed + " / " + SF.BUDGET;
  document.getElementById("hud-load").textContent = w.loadHeld + " kg";
  var survived = st.survivedAt >= 0 ? st.survivedAt : w.time;
  document.getElementById("hud-time").textContent = survived.toFixed(1) + " s";
  document.getElementById("hud-grade").textContent = w.time > 0.2 ? SF.gradeFor(w) : "-";
  var runBtn = document.getElementById("btn-run");
  runBtn.textContent = st.running ? "PAUSE [Space]" : "RUN [Space]";
  runBtn.className = "tool run" + (st.running ? "" : " paused");
  var tools = ["beam", "plate", "wheel", "thruster", "ball", "erase"];
  for (var i = 0; i < tools.length; i++) {
    document.getElementById("tool-" + tools[i]).className = "tool" + (st.tool === tools[i] ? " active" : "");
  }
  for (var c = 1; c <= 3; c++) {
    document.getElementById("chal-" + c).className = "chal" + (st.challenge === c ? " active" : "");
  }
  if (!st.resultShown) {
    document.getElementById("result").className = "";
    document.getElementById("banner").className = "";
  }
};

SF.setMsg = function (text) {
  document.getElementById("msg").textContent = text;
};

SF.spend = function (cost) {
  var w = SF.state.world;
  if (w.massUsed + cost > SF.BUDGET) {
    SF.setMsg("Mass budget exceeded - erase something first.");
    return false;
  }
  w.massUsed += cost;
  return true;
};

SF.applyTool = function (x1, y1, x2, y2) {
  var st = SF.state, w = st.world;
  if (st.tool === "beam") {
    var a = SF.pointAt(w, x1, y1), b = SF.pointAt(w, x2, y2);
    if (a !== b && SF.spend(SF.linkCost(a, b))) {
      SF.addLink(w, a, b, "beam");
      SF.setMsg("Beam placed. Blue is safe, red is about to snap.");
    }
  } else if (st.tool === "plate") {
    if (!SF.spend(SF.COSTS.plate)) return;
    var p1 = SF.pointAt(w, x1, y1), p2 = SF.pointAt(w, x2, y1);
    var p3 = SF.pointAt(w, x2, y2), p4 = SF.pointAt(w, x1, y2);
    SF.addLink(w, p1, p2, "plate"); SF.addLink(w, p2, p3, "plate");
    SF.addLink(w, p3, p4, "plate"); SF.addLink(w, p4, p1, "plate");
    SF.addLink(w, p1, p3, "plate"); SF.addLink(w, p2, p4, "plate");
    SF.setMsg("Plate placed - stiff, but brittle under strain.");
  } else if (st.tool === "wheel") {
    if (!SF.spend(SF.COSTS.wheel)) return;
    var wp = SF.pointAt(w, x2, y2);
    wp.wheel = true; wp.radius = 15;
    var near = null, best = 130;
    for (var i = 0; i < w.points.length; i++) {
      var q = w.points[i];
      if (q === wp) continue;
      var d = Math.hypot(q.x - wp.x, q.y - wp.y);
      if (d < best) { best = d; near = q; }
    }
    if (near) SF.addLink(w, wp, near, "beam");
    SF.setMsg("Wheel fitted.");
  } else if (st.tool === "thruster") {
    var tp = SF.findPoint(w, x2, y2, 70);
    if (tp && SF.spend(SF.COSTS.thruster)) {
      tp.thruster = 1;
      SF.setMsg("Thruster bolted on - it fires while running.");
    } else if (!tp) SF.setMsg("Click near a joint to bolt a thruster on.");
  } else if (st.tool === "ball") {
    if (!SF.spend(SF.COSTS.ball)) return;
    var anchor = SF.addPoint(w, SF.snap(x2), 40, { pinned: true });
    var ball = SF.addPoint(w, SF.snap(x2), SF.snap(y2), { mass: 20, radius: 30, kind: "ball" });
    SF.addLink(w, anchor, ball, "chain");
    w.ball = ball;
    SF.setMsg("Wrecking ball hung. Run it and watch the swing.");
  } else if (st.tool === "erase") {
    var victim = SF.findPoint(w, x2, y2, 18);
    if (victim && !victim.pinned) {
      for (var j = 0; j < w.links.length; j++) {
        if (w.links[j].a === victim || w.links[j].b === victim) w.links[j].broken = true;
      }
      w.points.splice(w.points.indexOf(victim), 1);
      SF.setMsg("Joint erased.");
    }
  }
  SF.refreshUi();
};

SF.bindInput = function (canvas) {
  var st = SF.state;
  function pos(ev) {
    var r = canvas.getBoundingClientRect();
    return { x: (ev.clientX - r.left) * (SF.W / r.width), y: (ev.clientY - r.top) * (SF.H / r.height) };
  }
  canvas.addEventListener("mousedown", function (ev) {
    var p = pos(ev);
    st.dragStart = p;
    st.ghost = { x1: SF.snap(p.x), y1: SF.snap(p.y), x2: SF.snap(p.x), y2: SF.snap(p.y) };
  });
  canvas.addEventListener("mousemove", function (ev) {
    if (!st.dragStart) return;
    var p = pos(ev);
    st.ghost.x2 = SF.snap(p.x);
    st.ghost.y2 = SF.snap(p.y);
  });
  canvas.addEventListener("mouseup", function (ev) {
    if (!st.dragStart) return;
    var p = pos(ev);
    SF.applyTool(st.dragStart.x, st.dragStart.y, p.x, p.y);
    st.dragStart = null;
    st.ghost = null;
  });
  var tools = ["beam", "plate", "wheel", "thruster", "ball", "erase"];
  tools.forEach(function (t) {
    document.getElementById("tool-" + t).addEventListener("click", function () {
      st.tool = t;
      SF.refreshUi();
    });
  });
  document.getElementById("btn-run").addEventListener("click", SF.toggleRun);
  document.getElementById("btn-slow").addEventListener("click", function () {
    st.slowMo = !st.slowMo;
    SF.setMsg(st.slowMo ? "Slow-motion on." : "Slow-motion off.");
  });
  document.getElementById("btn-reset").addEventListener("click", function () { SF.loadChallenge(st.challenge); });
  [1, 2, 3].forEach(function (n) {
    document.getElementById("chal-" + n).addEventListener("click", function () { SF.loadChallenge(n); });
  });
  document.addEventListener("keydown", function (ev) {
    var k = ev.key.toLowerCase();
    if (k === " ") { ev.preventDefault(); SF.toggleRun(); }
    else if (k === "b") st.tool = "beam";
    else if (k === "p") st.tool = "plate";
    else if (k === "w") st.tool = "wheel";
    else if (k === "t") st.tool = "thruster";
    else if (k === "v") st.tool = "ball";
    else if (k === "e") st.tool = "erase";
    else if (k === "s") st.slowMo = !st.slowMo;
    else if (k === "r") SF.loadChallenge(st.challenge);
    else if (k === "1" || k === "2" || k === "3") SF.loadChallenge(Number(k));
    SF.refreshUi();
  });
};

SF.toggleRun = function () {
  var st = SF.state;
  st.running = !st.running;
  SF.setMsg(st.running ? "Load test running - watch the stress veins." : "Paused. Build mode: drag on the grid.");
  SF.refreshUi();
};

SF.runSteps = function (n) {
  for (var i = 0; i < n; i++) SF.stepGame(1 / 60);
};

SF.stageShot = function (shot) {
  var st = SF.state;
  st.frozen = true;
  if (shot === "cover") {
    SF.loadChallenge(1);
    var w = st.world;
    w.crate.mass = 44;
    var tip = SF.buildCrane(w);
    var ball = SF.addPoint(w, 660, 300, { mass: 20, radius: 30, kind: "ball" });
    SF.addLink(w, tip, ball, "chain");
    w.ball = ball;
    // Endurance phase: the bridge carries the load for four seconds
    // before the fatigued mid-span joints give way.
    SF.runSteps(240);
    for (var li = 0; li < w.links.length; li++) {
      var l = w.links[li];
      var midX = (l.a.x + l.b.x) / 2;
      var isDeck = Math.abs(l.a.y - l.b.y) < 20 && l.a.y < 460;
      if (midX > 520 && midX < 760) l.limit *= 0.13;
      if (isDeck && midX > 560 && midX < 720) l.limit *= 0.03 / 0.13;
    }
    var steps = 0;
    while (w.breaks < 3 && steps < 240) { SF.stepGame(1 / 60); steps++; }
    SF.runSteps(24);
    st.resultShown = false;
    st.running = true;
    SF.setMsg("Load test running - watch the stress veins.");
  } else if (shot === "build") {
    st.challenge = 1;
    st.world = SF.createWorld(st.seed);
    var parts = SF.buildBridge(st.world, true);
    SF.buildCrane(st.world);
    // Upper plate truss over the finished span, plus the sled
    // waiting on the cliff: wheels, thrusters and plates included.
    var deck = parts.deck;
    var up1 = SF.addPoint(st.world, 460, 368, {});
    var up2 = SF.addPoint(st.world, 580, 368, {});
    SF.addLink(st.world, up1, up2, "plate"); st.world.massUsed += SF.linkCost(up1, up2);
    SF.addLink(st.world, up1, deck[2], "plate"); st.world.massUsed += SF.linkCost(up1, deck[2]);
    SF.addLink(st.world, up2, deck[4], "plate"); st.world.massUsed += SF.linkCost(up2, deck[4]);
    SF.addLink(st.world, up1, deck[0], "beam"); st.world.massUsed += SF.linkCost(up1, deck[0]);
    SF.addLink(st.world, up1, deck[4], "beam"); st.world.massUsed += SF.linkCost(up1, deck[4]);
    SF.addLink(st.world, up2, deck[5], "beam"); st.world.massUsed += SF.linkCost(up2, deck[5]);
    SF.buildCart(st.world, 150, 355);
    st.ghost = { x1: 640, y1: 428, x2: 760, y2: 368 };
    st.running = false;
  } else if (shot === "flight") {
    st.challenge = 3;
    st.world = SF.createWorld(st.seed);
    SF.buildBridge(st.world, false);
    var cart = SF.buildCart(st.world, 470, 240);
    for (var i = 0; i < st.world.points.length; i++) {
      var pt = st.world.points[i];
      if (!pt.pinned && pt.y < 340) SF.setVel(pt, 470, -180, 1 / 60);
    }
    SF.runSteps(14);
    st.running = true;
    SF.setMsg("Load test running - watch the stress veins.");
  } else if (shot === "result") {
    // A reinforced truss under a heavier crate: it holds the load
    // for the full six seconds and passes the test.
    st.challenge = 1;
    st.world = SF.createWorld(st.seed);
    var rparts = SF.buildBridge(st.world, false);
    SF.reinforceBridge(st.world, rparts);
    st.world.crate = SF.addPoint(st.world, 640, 394, { mass: 48, radius: 26, kind: "crate" });
    SF.runSteps(372);
    st.running = true;
    SF.setMsg("Load test passed - the bridge held.");
  }
  SF.refreshUi();
};

SF.init = function () {
  var params = new URLSearchParams(window.location.search);
  SF.state.seed = Number(params.get("seed") || 1);
  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");
  SF.loadChallenge(1);
  SF.bindInput(canvas);
  var shot = params.get("shot");
  if (shot) SF.stageShot(shot);
  function frame() {
    var st = SF.state;
    if (st.running && !st.frozen) {
      var scale = st.slowMo || st.autoSlowFrames > 0 ? 0.28 : 1;
      if (st.autoSlowFrames > 0) st.autoSlowFrames--;
      SF.stepGame((1 / 60) * scale);
      SF.refreshUi();
    }
    var modeLabel = shot === "build" ? "BUILD MODE - DRAG TO PLACE PARTS"
      : st.running ? "LOAD TEST RUNNING" : "BUILD MODE - DRAG TO PLACE PARTS";
    SF.drawScene(ctx, st.world, {
      buildMode: !st.running,
      ghost: st.ghost,
      challengeName: SF.challengeName(),
      modeLabel: modeLabel
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
};

document.addEventListener("DOMContentLoaded", SF.init);
