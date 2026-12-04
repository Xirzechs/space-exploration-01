// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the Reach's layout. ?shot=start|play|chart|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot. Clicking a planet or station sets the autopilot destination.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CHART, EVENT_HIT, EVENT_OVER, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

let audio = null;
function blip(freq, dur) {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') void audio.resume();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = freq;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  } catch {
    // Sound is garnish: a browser without audio still plays.
  }
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let target = null;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    target = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Chart all 7 systems, recover 5 relics.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.charted > best) {
      best = world.state.charted;
      saveBest(best);
    }
    announce(world.state.won
      ? `Expedition complete. ${world.state.credits} credits.`
      : `Game over. ${world.state.charted} of 7 systems charted.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    // A click during play picks an autopilot destination: the nearest system or
    // station to the click, if the click lands near one.
    if (screen === SCREEN_PLAY && (actions & ACTION_CONFIRM)) {
      const p = input.pointer;
      let pick = null;
      let pickD = 110;
      for (const s of world.state.systems) {
        const d = Math.hypot(s.x - p.x, s.y - p.y);
        if (d < s.r + 60 && d < pickD) { pickD = d; pick = s; }
      }
      for (const st of world.state.stations) {
        const d = Math.hypot(st.x - p.x, st.y - p.y);
        if (d < st.r + 60 && d < pickD) { pickD = d; pick = st; }
      }
      if (pick) {
        target = { x: pick.x, y: pick.y };
        announce(`Autopilot set: ${pick.name}.`);
      } else {
        target = { x: p.x, y: p.y };
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { tx: 0, ty: 0 }, true);
      return;
    }
    const keys = input.direction();
    // Keys override the autopilot; any thrust cancels it.
    if (Math.hypot(keys.tx, keys.ty) > 0.05) target = null;
    const events = world.step(STEP, { tx: keys.tx, ty: keys.ty, target }, false);
    if (events & EVENT_CHART) blip(880, 0.25);
    if (events & EVENT_HIT) blip(140, 0.3);
    if (events & EVENT_WIN) { blip(660, 0.4); endGame(); }
    else if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) {
      announce(world.state.ship.hull <= 30
        ? `Hull critical: ${Math.round(world.state.ship.hull)} percent.`
        : `Hull hit: ${Math.round(world.state.ship.hull)} percent left.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting asteroids hit unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Vela Drift. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
