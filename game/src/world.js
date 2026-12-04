// VELA DRIFT — the world: ship, systems, stations, asteroids, flare and log.
// The simulation runs in fixed 1/60 s steps; nothing here touches the DOM.

import { ASTEROID, FIELD, FLARE, SHIP, STATIONS, SYSTEMS, LOG_INTRO } from './config.js';
import { range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_CHART = 1;
export const EVENT_HIT = 2;
export const EVENT_FUEL = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;

/** A ship drifting with no fuel and almost no speed is stranded. */
const STRAND_SPEED = 8;

/** Build a fresh world from a seeded generator. */
export function createWorld(rand) {
  const state = {
    time: 0,
    credits: 0,
    artifacts: 0,
    charted: 0,
    over: false,
    won: false,
    overReason: '',
    inFlare: false,
    ship: {
      x: STATIONS[0].x + 90, y: STATIONS[0].y, vx: 0, vy: 0,
      angle: 0, fuel: SHIP.fuelMax, hull: SHIP.hullMax, invuln: 0, thrusting: false,
    },
    systems: SYSTEMS.map((s) => ({ ...s, charted: false })),
    stations: STATIONS.map((s) => ({ ...s, docked: false, lastDockLog: -100 })),
    asteroids: [],
    stars: [],
    log: [],
  };

  for (let i = 0; i < 130; i += 1) {
    state.stars.push({
      x: rand() * FIELD.width, y: rand() * FIELD.height,
      r: range(rand, 0.6, 2.1), phase: rand() * Math.PI * 2, speed: range(rand, 0.4, 1.6),
    });
  }
  // Two belts: one sweeping the upper reach, one the lower, kept clear of the planets.
  const belts = [
    { x0: 560, y0: 60, x1: 820, y1: 260 },
    { x0: 380, y0: 330, x1: 760, y1: 660 },
  ];
  for (let i = 0; i < ASTEROID.count; i += 1) {
    const belt = belts[i % belts.length];
    const a = range(rand, 0, Math.PI * 2);
    state.asteroids.push({
      x: range(rand, belt.x0, belt.x1), y: range(rand, belt.y0, belt.y1),
      vx: range(rand, -ASTEROID.maxSpeed, ASTEROID.maxSpeed),
      vy: range(rand, -ASTEROID.maxSpeed, ASTEROID.maxSpeed),
      r: range(rand, ASTEROID.minR, ASTEROID.maxR),
      rot: range(rand, 0, Math.PI * 2), vr: range(rand, -0.5, 0.5),
      verts: Array.from({ length: 9 }, () => range(rand, 0.72, 1.18)),
      seed: a,
    });
  }
  for (const line of LOG_INTRO) state.log.push({ t: 0, text: line });

  function reset() {
    state.time = 0;
    state.credits = 0;
    state.artifacts = 0;
    state.charted = 0;
    state.over = false;
    state.won = false;
    state.overReason = '';
    state.inFlare = false;
    state.ship = {
      x: STATIONS[0].x + 90, y: STATIONS[0].y, vx: 0, vy: 0,
      angle: 0, fuel: SHIP.fuelMax, hull: SHIP.hullMax, invuln: 0, thrusting: false,
    };
    for (const s of state.systems) s.charted = false;
    for (const s of state.stations) s.docked = false;
    for (const s of state.stations) s.lastDockLog = -100;
    state.log = LOG_INTRO.map((text) => ({ t: 0, text }));
  }

  function log(text) {
    state.log.push({ t: state.time, text });
    if (state.log.length > 40) state.log.shift();
  }

  function nearestUncharted() {
    let best = null;
    let bestD = Infinity;
    for (const s of state.systems) {
      if (s.charted) continue;
      const d = Math.hypot(s.x - state.ship.x, s.y - state.ship.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  /**
   * Advance the world one step. `input` is { tx, ty } (thrust -1..1 each axis) plus
   * an optional autopilot `target` { x, y } the ship steers toward on its own.
   * `attract` (title screen) drifts the ship gently without burning fuel.
   */
  function step(dt, input, attract) {
    if (state.over) return EVENT_NONE;
    state.time += dt;
    const ship = state.ship;
    let events = EVENT_NONE;

    // --- steering ---------------------------------------------------------
    let tx = input.tx ?? 0;
    let ty = input.ty ?? 0;
    if (input.target) {
      const dx = input.target.x - ship.x;
      const dy = input.target.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d > 24) {
        // Brake as we close in, so the ship settles into orbit instead of overshooting.
        const want = Math.min(SHIP.maxSpeed, d * 1.6);
        const sp = Math.hypot(ship.vx, ship.vy);
        const vx = (dx / d) * want;
        const vy = (dy / d) * want;
        tx = Math.max(-1, Math.min(1, (vx - ship.vx) / SHIP.thrust / dt / 4));
        ty = Math.max(-1, Math.min(1, (vy - ship.vy) / SHIP.thrust / dt / 4));
        void sp;
      } else {
        tx = 0; ty = 0;
      }
    }
    const mag = Math.hypot(tx, ty);
    if (mag > 1) { tx /= mag; ty /= mag; }
    ship.thrusting = false;
    if (!attract && mag > 0.05 && ship.fuel > 0) {
      ship.vx += tx * SHIP.thrust * dt;
      ship.vy += ty * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt * mag);
      ship.thrusting = true;
      if (ship.fuel <= 0) { events |= EVENT_FUEL; log('Fuel empty — drifting on momentum.'); }
    }
    if (attract) {
      // Title drift: slow lazy circle around the home station, no fuel spent.
      ship.vx += Math.cos(state.time * 0.4) * 12 * dt;
      ship.vy += Math.sin(state.time * 0.4) * 12 * dt;
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / speed; ship.vy *= SHIP.maxSpeed / speed; }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (speed > 4) ship.angle = Math.atan2(ship.vy, ship.vx);
    // The Reach has edges: bounce softly back in.
    if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.6; }
    if (ship.x > FIELD.width - 16) { ship.x = FIELD.width - 16; ship.vx = -Math.abs(ship.vx) * 0.6; }
    if (ship.y < 16) { ship.y = 16; ship.vy = Math.abs(ship.vy) * 0.6; }
    if (ship.y > FIELD.height - 16) { ship.y = FIELD.height - 16; ship.vy = -Math.abs(ship.vy) * 0.6; }
    if (ship.invuln > 0) ship.invuln -= dt;

    // --- asteroids ---------------------------------------------------------
    for (const a of state.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.vr * dt;
      if (a.x < -40) a.x = FIELD.width + 40;
      if (a.x > FIELD.width + 40) a.x = -40;
      if (a.y < -40) a.y = FIELD.height + 40;
      if (a.y > FIELD.height + 40) a.y = -40;
      if (ship.invuln <= 0) {
        const d = Math.hypot(a.x - ship.x, a.y - ship.y);
        if (d < a.r + SHIP.radius - 2) {
          ship.hull = Math.max(0, ship.hull - SHIP.hitDamage);
          ship.invuln = SHIP.invulnerable;
          const nx = (ship.x - a.x) / (d || 1);
          const ny = (ship.y - a.y) / (d || 1);
          const dot = ship.vx * nx + ship.vy * ny;
          ship.vx -= 2 * dot * nx;
          ship.vy -= 2 * dot * ny;
          ship.vx += nx * 120;
          ship.vy += ny * 120;
          const bounced = Math.hypot(ship.vx, ship.vy);
          if (bounced > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / bounced; ship.vy *= SHIP.maxSpeed / bounced; }
          events |= EVENT_HIT;
          log(`Hull breach — asteroid strike! Hull ${Math.round(ship.hull)}%.`);
        }
      }
    }

    // --- flare -------------------------------------------------------------
    const fd = Math.hypot(ship.x - FLARE.x, ship.y - FLARE.y);
    const wasIn = state.inFlare;
    state.inFlare = fd < FLARE.r;
    if (state.inFlare) {
      ship.hull = Math.max(0, ship.hull - FLARE.hullDrain * dt);
      if (!wasIn) log('Warning — solar flare! Hull burning, get clear.');
    }

    // --- stations: dock and refuel -----------------------------------------
    // Hysteresis: docking latches on close in and only lets go well clear, so a
    // ship hovering at the dock's edge does not spam the log.
    for (const st of state.stations) {
      const d = Math.hypot(st.x - ship.x, st.y - ship.y);
      const near = d < st.r + 34;
      const far = d > st.r + 90;
      if (near && !st.docked) {
        st.docked = true;
        // One dock line per visit: a ship overshooting the dock and coming back
        // within 25 s is the same visit, not a new one.
        if (state.time - st.lastDockLog > 25) {
          st.lastDockLog = state.time;
          log(`Docked at ${st.name} — refuelling.`);
        }
      } else if (far) st.docked = false;
      if (st.docked && ship.fuel < SHIP.fuelMax) ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 30 * dt);
    }

    // --- charting ------------------------------------------------------------
    for (const s of state.systems) {
      if (s.charted) continue;
      const d = Math.hypot(s.x - ship.x, s.y - ship.y);
      if (d < s.r + 52) {
        s.charted = true;
        state.charted += 1;
        state.credits += s.credits;
        events |= EVENT_CHART;
        if (s.relic) {
          state.artifacts += 1;
          log(`Charted: ${s.name} — ${s.desc}. +${s.credits} cr, relic recovered: ${s.relic}.`);
        } else {
          log(`Charted: ${s.name} — ${s.desc}. +${s.credits} cr.`);
        }
      }
    }

    // --- endings --------------------------------------------------------------
    if (state.charted === state.systems.length && state.artifacts === 5) {
      state.over = true;
      state.won = true;
      state.overReason = 'win';
      log('EXPEDITION COMPLETE — the Lost Reach is charted, all 5 relics aboard.');
      return events | EVENT_WIN;
    }
    if (ship.hull <= 0) {
      state.over = true;
      state.overReason = 'lost';
      log('SS Vela lost — hull integrity zero.');
      return events | EVENT_OVER;
    }
    if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < STRAND_SPEED) {
      state.over = true;
      state.overReason = 'stranded';
      log('Stranded — out of fuel, adrift in the dark.');
      return events | EVENT_OVER;
    }
    return events;
  }

  return { state, reset, step, nearestUncharted };
}
