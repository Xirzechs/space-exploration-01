// VELA DRIFT — the renderer: starfield, planets, ship, HUD, log and screens.
// One canvas, one logical field (1280x720), scaled to the window.

import { FIELD, FLARE, PALETTE, FONT, SHIP } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const trail = [];

/** Create the renderer for a canvas element. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function fmtTime(t) {
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function bar(x, y, w, h, frac, color, label, value) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y - 9);
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w, y - 9);
  }

  function drawBackground(state) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.backdropTop);
    g.addColorStop(1, PALETTE.backdropBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Nebulae.
    const neb = (x, y, r, color) => {
      const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    neb(240, 130, 260, PALETTE.nebulaA);
    neb(1080, 580, 300, PALETTE.nebulaB);
    neb(660, 640, 220, 'rgba(60, 40, 120, 0.14)');
    // Stars.
    for (const s of state.stars) {
      const tw = 0.55 + 0.45 * Math.sin(state.time * s.speed + s.phase);
      ctx.globalAlpha = tw;
      ctx.fillStyle = PALETTE.star;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFlare(state) {
    const pulse = 0.10 + 0.06 * Math.sin(state.time * 2.2);
    const rg = ctx.createRadialGradient(FLARE.x, FLARE.y, 0, FLARE.x, FLARE.y, FLARE.r);
    rg.addColorStop(0, `rgba(229, 83, 75, ${pulse + 0.10})`);
    rg.addColorStop(0.75, `rgba(229, 83, 75, ${pulse})`);
    rg.addColorStop(1, 'rgba(229, 83, 75, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(FLARE.x, FLARE.y, FLARE.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(229, 83, 75, 0.45)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(FLARE.x, FLARE.y, FLARE.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 150, 140, 0.9)';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SOLAR FLARE', FLARE.x, FLARE.y + FLARE.r + 16);
  }

  function drawPlanet(s, state) {
    // Charting orbit ring.
    ctx.strokeStyle = s.charted ? 'rgba(87, 217, 119, 0.35)' : 'rgba(125, 215, 255, 0.22)';
    ctx.setLineDash([3, 7]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r + 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Body.
    const g = ctx.createRadialGradient(s.x - s.r * 0.35, s.y - s.r * 0.35, s.r * 0.1, s.x, s.y, s.r);
    g.addColorStop(0, s.accent);
    g.addColorStop(0.55, s.color);
    g.addColorStop(1, '#0a0e1a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
    // Surface detail per kind.
    ctx.save();
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.clip();
    if (s.kind === 'ocean') {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(s.x - 8, s.y + 4, s.r * 0.55, 0.3, 2.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(s.x + 14, s.y - 12, s.r * 0.4, 3.4, 5.6); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.ellipse(s.x, s.y - s.r + 6, s.r * 0.7, 7, 0, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === 'desert') {
      ctx.strokeStyle = 'rgba(90, 50, 20, 0.5)';
      ctx.lineWidth = 4;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath(); ctx.arc(s.x, s.y + i * 16, s.r * 0.9, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      }
    } else if (s.kind === 'gas') {
      ctx.fillStyle = 'rgba(255, 225, 161, 0.35)';
      for (let i = -2; i <= 2; i += 1) ctx.fillRect(s.x - s.r, s.y + i * 13 - 3, s.r * 2, 6);
      ctx.fillStyle = 'rgba(180, 60, 30, 0.5)';
      ctx.beginPath(); ctx.ellipse(s.x + 12, s.y + 18, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === 'ice') {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(s.x - s.r, s.y - 6); ctx.lineTo(s.x - 6, s.y + 2); ctx.lineTo(s.x + s.r, s.y - 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s.x - s.r, s.y + 14); ctx.lineTo(s.x + 4, s.y + 20); ctx.lineTo(s.x + s.r, s.y + 8); ctx.stroke();
    } else if (s.kind === 'volcanic') {
      ctx.fillStyle = 'rgba(255, 140, 60, 0.85)';
      ctx.beginPath(); ctx.arc(s.x - 12, s.y - 8, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s.x + 10, s.y + 12, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s.x + 4, s.y - 18, 4, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === 'jungle') {
      ctx.fillStyle = 'rgba(20, 70, 35, 0.55)';
      ctx.beginPath(); ctx.arc(s.x - 14, s.y + 6, 12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s.x + 16, s.y - 4, 15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s.x + 2, s.y + 18, 10, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === 'derelict') {
      ctx.strokeStyle = 'rgba(230, 235, 245, 0.7)';
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x - s.r * 0.7, s.y - 8, s.r * 1.4, 16);
      ctx.beginPath(); ctx.moveTo(s.x - s.r, s.y); ctx.lineTo(s.x + s.r, s.y); ctx.stroke();
      const blink = 0.5 + 0.5 * Math.sin(state.time * 4);
      ctx.fillStyle = `rgba(229, 83, 75, ${blink})`;
      ctx.beginPath(); ctx.arc(s.x, s.y - s.r * 0.55, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (s.ring) {
      ctx.strokeStyle = 'rgba(255, 225, 161, 0.65)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.r * 1.65, s.r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Label.
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(5, 8, 18, 0.9)';
    ctx.strokeText(s.name.toUpperCase(), s.x, s.y + s.r + 10);
    ctx.fillStyle = s.charted ? '#9fe870' : PALETTE.text;
    ctx.fillText(s.name.toUpperCase(), s.x, s.y + s.r + 10);
    if (s.charted) {
      ctx.fillStyle = '#9fe870';
      ctx.font = `bold 11px ${FONT}`;
      ctx.fillText('✓ CHARTED', s.x, s.y + s.r + 26);
    } else if (s.relic) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 11px ${FONT}`;
      ctx.fillText('◈ RELIC', s.x, s.y + s.r + 26);
    }
  }

  function drawStation(st, state) {
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(state.time * 0.5);
    ctx.strokeStyle = '#c8d4e8';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, st.r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, st.r * 0.55, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#e8eefc';
    ctx.beginPath(); ctx.arc(st.x, st.y, 6, 0, Math.PI * 2); ctx.fill();
    const blink = 0.5 + 0.5 * Math.sin(state.time * 3 + st.x);
    ctx.fillStyle = `rgba(87, 217, 119, ${blink})`;
    ctx.beginPath(); ctx.arc(st.x + st.r, st.y, 3, 0, Math.PI * 2); ctx.fill();
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(5, 8, 18, 0.9)';
    ctx.strokeText(st.name.toUpperCase(), st.x, st.y + st.r + 8);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(st.name.toUpperCase(), st.x, st.y + st.r + 8);
    ctx.fillStyle = '#9fe870';
    ctx.fillText('⛽ REFUEL', st.x, st.y + st.r + 23);
  }

  function drawAsteroids(state) {
    for (const a of state.asteroids) {
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rot);
      ctx.fillStyle = '#5a6274';
      ctx.strokeStyle = '#8b93a3';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < a.verts.length; i += 1) {
        const ang = (i / a.verts.length) * Math.PI * 2;
        const rr = a.r * a.verts[i];
        if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    trail.push({ x: ship.x, y: ship.y });
    if (trail.length > 16) trail.shift();
    ctx.save();
    ctx.lineWidth = 2;
    for (let i = 1; i < trail.length; i += 1) {
      ctx.strokeStyle = `rgba(125, 215, 255, ${(i / trail.length) * 0.35})`;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
    if (ship.invuln > 0 && Math.floor(state.time * 12) % 2 === 0) return;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 10 + Math.random() * 8;
      ctx.fillStyle = PALETTE.shipFlame;
      ctx.beginPath();
      ctx.moveTo(-10, 5);
      ctx.lineTo(-10 - flick - 8, 0);
      ctx.lineTo(-10, -5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.strokeStyle = '#eaf7ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, 9);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0a0e1a';
    ctx.beginPath();
    ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHud(state, screen) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 52);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 52.5); ctx.lineTo(FIELD.width, 52.5); ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SS VELA', 16, 20);
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText('THE LOST REACH', 16, 38);
    const ship = state.ship;
    bar(150, 30, 130, 10, ship.fuel / SHIP.fuelMax, '#f2a94c', 'FUEL', `${Math.round(ship.fuel)}%`);
    bar(310, 30, 130, 10, ship.hull / SHIP.hullMax, ship.hull > 35 ? '#57d977' : '#e5534b', 'HULL', `${Math.round(ship.hull)}%`);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`◈ ${state.credits} cr`, 470, 26);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(`RELICS  ${state.artifacts}/5`, 600, 26);
    ctx.fillText(`SYSTEMS  ${state.charted}/7`, 720, 26);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(fmtTime(state.time), FIELD.width - 16, 26);
    if (state.inFlare && screen === SCREEN_PLAY) {
      ctx.fillStyle = '#ff8a80';
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('⚠ SOLAR FLARE — HULL BURNING', FIELD.width / 2, 68);
    }
  }

  function drawLog(state) {
    const x = 1004;
    const y = 64;
    const w = 260;
    const h = 470;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('DISCOVERY LOG', x + 12, y + 10);
    ctx.strokeStyle = 'rgba(125, 215, 255, 0.3)';
    ctx.beginPath(); ctx.moveTo(x + 12, y + 32); ctx.lineTo(x + w - 12, y + 32); ctx.stroke();
    const entries = state.log.slice(-9);
    let ey = y + 42;
    ctx.font = `12px ${FONT}`;
    for (const e of entries) {
      const stamp = fmtTime(e.t);
      ctx.fillStyle = PALETTE.dim;
      ctx.fillText(stamp, x + 12, ey);
      ctx.fillStyle = PALETTE.text;
      const words = e.text.split(' ');
      let line = '';
      let ly = ey + 14;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > w - 24 && line) {
          ctx.fillText(line, x + 12, ly);
          ly += 14;
          line = word;
        } else line = test;
      }
      if (line) { ctx.fillText(line, x + 12, ly); ly += 14; }
      ey = ly + 8;
      if (ey > y + h - 20) break;
    }
  }

  function drawHint() {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('WASD / Arrows — thrust   ·   Click a planet — autopilot   ·   P — pause', 16, FIELD.height - 12);
  }

  function overlay(title, lines, color) {
    ctx.fillStyle = 'rgba(5, 8, 18, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText(title, FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `16px ${FONT}`;
    let y = 300;
    for (const line of lines) {
      ctx.fillText(line, FIELD.width / 2, y);
      y += 28;
    }
  }

  function draw(state, screen, best) {
    trail.length = Math.min(trail.length, 16);
    drawBackground(state);
    drawFlare(state);
    drawAsteroids(state);
    for (const s of state.systems) drawPlanet(s, state);
    for (const st of state.stations) drawStation(st, state);
    drawShip(state);
    drawHud(state, screen);
    drawLog(state);
    drawHint();
    if (screen === SCREEN_TITLE) {
      overlay('VELA DRIFT', [
        'Chart the Lost Reach — 7 systems, 5 relics, one small ship.',
        'Fly with WASD or arrows, or click a planet and let the autopilot take you.',
        'Mind your fuel: dock at a station to refuel. Dodge the rocks. Fear the flare.',
        '',
        'Press SPACE or click to launch',
        best > 0 ? `Best expedition: ${best}/7 systems charted` : '',
      ], PALETTE.cyan);
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or SPACE to keep flying.'], PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      if (state.won) {
        overlay('EXPEDITION COMPLETE', [
          `All 7 systems charted · all 5 relics aboard · ${state.credits} credits earned`,
          `Mission time ${fmtTime(state.time)} — the Lost Reach is yours, Captain.`,
          '',
          'Press SPACE to fly again',
        ], PALETTE.gold);
      } else if (state.overReason === 'stranded') {
        overlay('STRANDED', [
          'Out of fuel, adrift in the dark. The Reach keeps its secrets — this time.',
          `Systems charted ${state.charted}/7 · relics ${state.artifacts}/5 · ${state.credits} credits`,
          '',
          'Press SPACE to fly again',
        ], PALETTE.red);
      } else {
        overlay('SS VELA LOST', [
          'Hull integrity zero. The ship breaks apart among the stars.',
          `Systems charted ${state.charted}/7 · relics ${state.artifacts}/5 · ${state.credits} credits`,
          '',
          'Press SPACE to fly again',
        ], PALETTE.red);
      }
    }
  }

  return { draw, resize };
}
