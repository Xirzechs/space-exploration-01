// The screenshot scenes behind ?shot=start|play|chart|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (head for the nearest uncharted system, dock to refuel under 35% fuel,
// keep clear of asteroids and the flare), so the frame is what a real game looks
// like and the same seed always gives the same frame.

import { FLARE, SHIP, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 40;
const CHART_SECONDS = 115;
const END_LIMIT_SECONDS = 420;
const SAMPLE = 1 / 30;
const LOOKAHEAD = 0.9;

/** The autopilot's refuel mode: latched on under 35% fuel, off again at 80%. */
let refuelling = false;

/** Seconds until moving along `dir` hits an asteroid; Infinity when it never does. */
function timeToHit(state, dir, horizon) {
  const ship = state.ship;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    // Proper kinematics: current velocity plus half the thrust acceleration over t.
    const x = ship.x + ship.vx * t + 0.5 * dir.tx * SHIP.thrust * t * t;
    const y = ship.y + ship.vy * t + 0.5 * dir.ty * SHIP.thrust * t * t;
    for (const a of state.asteroids) {
      const ax = a.x + a.vx * t;
      const ay = a.y + a.vy * t;
      if (Math.hypot(ax - x, ay - y) < a.r + SHIP.radius + 6) return t;
    }
  }
  return Infinity;
}

/** Rotate a unit vector by `angle` radians. */
function rot(dir, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { tx: dir.tx * c - dir.ty * s, ty: dir.tx * s + dir.ty * c };
}

/**
 * The autopilot's thrust for this step: toward the goal (nearest uncharted system,
 * or the nearest station when fuel is low), swerving around asteroids and out of
 * the flare when it gets too close. Exported for testing.
 */
export function autopilot(world) {
  const state = world.state;
  const ship = state.ship;
  // Slide around the flare, well before its edge: a tangential steer (blended
  // with radially-out) keeps the ship off the burning zone instead of ploughing
  // into it at full speed and then crawling out.
  const fd = Math.hypot(ship.x - FLARE.x, ship.y - FLARE.y);
  if (fd < FLARE.r + 120) {
    const rx = (ship.x - FLARE.x) / (fd || 1);
    const ry = (ship.y - FLARE.y) / (fd || 1);
    const goal = world.nearestUncharted();
    const gx = goal ? goal.x - ship.x : rx;
    const gy = goal ? goal.y - ship.y : ry;
    const gd = Math.hypot(gx, gy) || 1;
    // The tangent side that points more toward the goal.
    const side = (-ry * gx + rx * gy) / gd > 0 ? 1 : -1;
    const tx = -ry * side * 0.8 + rx * 0.6;
    const ty = rx * side * 0.8 + ry * 0.6;
    const m = Math.hypot(tx, ty) || 1;
    return { tx: tx / m, ty: ty / m };
  }
  let goal = world.nearestUncharted();
  // Refuel properly: latch on under 45% fuel and stay docked until 80%, instead
  // of yo-yoing between the station and the next system.
  if (ship.fuel < 45) refuelling = true;
  else if (ship.fuel >= 80) refuelling = false;
  if (refuelling) {
    let best = null;
    let bestD = Infinity;
    for (const st of state.stations) {
      const d = Math.hypot(st.x - ship.x, st.y - ship.y);
      if (d < bestD) { bestD = d; best = st; }
    }
    goal = best;
  }
  if (!goal) return { tx: 0, ty: 0 };
  const dx = goal.x - ship.x;
  const dy = goal.y - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 30) return { tx: 0, ty: 0 };
  const want = { tx: dx / d, ty: dy / d };
  // Try the goal direction and swings around it, widest first; take the first
  // with no hit in the lookahead, else the one hit last.
  const swings = [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5, 2.2, -2.2];
  let best = want;
  let bestTime = -1;
  for (const swing of swings) {
    const cand = rot(want, swing);
    const t = timeToHit(state, cand, LOOKAHEAD);
    if (t === Infinity) { best = cand; bestTime = Infinity; break; }
    if (t > bestTime) { bestTime = t; best = cand; }
  }
  // Coast when already fast and on course: full thrust at 300 px/s leaves no
  // room to dodge, and burns fuel for nothing.
  const speed = Math.hypot(ship.vx, ship.vy);
  const aligned = speed > 0 && (ship.vx * best.tx + ship.vy * best.ty) / speed > 0.7;
  if (speed > 240 && aligned) return { tx: best.tx * 0.3, ty: best.ty * 0.3 };
  return best;
}

/**
 * Set `world` to the named scene (start, play, chart or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  refuelling = false;
  if (name !== 'play' && name !== 'chart' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { tx: 0, ty: 0 }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'chart' ? CHART_SECONDS : PLAY_SECONDS;
  const wantCharted = name === 'end' ? 7 : name === 'chart' ? 6 : 3;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world), false);
    if (events & EVENT_WIN) break;
    if (events & EVENT_OVER) break;
    if (world.state.charted >= wantCharted && name !== 'end') break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.charted };
}
