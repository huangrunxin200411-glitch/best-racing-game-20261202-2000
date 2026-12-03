// Ember Circuit's renderer: paints the track, the cars and the HUD on a canvas, and the four
// screens (title, play, paused, over). The playfield is 1280x720; the canvas scales to fit.

import { CAR, FIELD, LAPS, PALETTE, ROAD_HALF } from './config.js';
import { TRACK } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function fmtTime(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function trackPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(TRACK.xs[0], TRACK.ys[0]);
  for (let i = 1; i < TRACK.count; i++) ctx.lineTo(TRACK.xs[i], TRACK.ys[i]);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawTrack() {
    // Grass with a faint mow pattern.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.grassDark;
    for (let y = 0; y < FIELD.height; y += 80) ctx.fillRect(0, y, FIELD.width, 40);
    // Road: a white edge, then the asphalt, then a dashed centre line.
    trackPath(ctx);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.roadEdge; ctx.lineWidth = ROAD_HALF * 2 + 10; ctx.stroke();
    trackPath(ctx);
    ctx.strokeStyle = PALETTE.road; ctx.lineWidth = ROAD_HALF * 2; ctx.stroke();
    trackPath(ctx);
    ctx.strokeStyle = PALETTE.line; ctx.lineWidth = 3;
    ctx.setLineDash([26, 30]); ctx.stroke(); ctx.setLineDash([]);
    // Start/finish: a checkered band across the road at the line (sample 0).
    const x0 = TRACK.xs[0], y0 = TRACK.ys[0];
    const nx = -TRACK.ty[0], ny = TRACK.tx[0];
    const sq = 13;
    for (let k = -4; k < 4; k++) {
      for (let j = 0; j < 2; j++) {
        const cx = x0 + nx * k * sq + TRACK.tx[0] * (j - 0.5) * sq;
        const cy = y0 + ny * k * sq + TRACK.ty[0] * (j - 0.5) * sq;
        ctx.fillStyle = (k + j) % 2 === 0 ? PALETTE.kerbWhite : '#111111';
        ctx.fillRect(cx - sq / 2, cy - sq / 2, sq, sq);
      }
    }
  }

  function drawCar(car, isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-CAR.length / 2 + 3, -CAR.width / 2 + 4, CAR.length, CAR.width);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 7);
    ctx.fill();
    // Nose, cockpit and rear wing.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.roundRect(CAR.length / 2 - 10, -CAR.width / 2 + 3, 8, CAR.width - 6, 3);
    ctx.fill();
    ctx.fillStyle = '#10141b';
    ctx.beginPath();
    ctx.roundRect(-4, -7, 12, 14, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-CAR.length / 2 - 2, -CAR.width / 2 - 2, 4, CAR.width + 4);
    if (isPlayer) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-CAR.length / 2 - 4, -CAR.width / 2 - 4, CAR.length + 8, CAR.width + 8, 9);
      ctx.stroke();
    }
    ctx.restore();
    // Name tag above the car.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px ' + 'system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(car.name, car.x, car.y - CAR.width / 2 - 8);
  }

  function drawHud(state, positions, best) {
    const player = state.cars.find((c) => c.player);
    const pos = positions.indexOf(player) + 1;
    const speedKmh = Math.round(Math.abs(player.speed) * 0.36);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(16,20,24,0.72)';
    ctx.beginPath(); ctx.roundRect(14, 12, 420, 64, 10); ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 30, 44);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(`${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'}`, 170, 44);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${speedKmh} km/h`, 260, 44);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`TIME ${fmtTime(state.time)}`, 30, 66);
    if (best > 0) ctx.fillText(`BEST ${fmtTime(best)}`, 200, 66);
    // Off-track warning.
    if (player.offTrack && !player.finished) {
      ctx.fillStyle = '#ffcf3f';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK — GRASS SLOWS YOU', FIELD.width / 2, 96);
      ctx.textAlign = 'left';
    }
  }

  function drawCountdown(state) {
    if (state.racing) return;
    const n = Math.ceil(state.countdown);
    ctx.fillStyle = 'rgba(16,20,24,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 120px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(n > 0 ? String(n) : 'GO!', FIELD.width / 2, FIELD.height / 2 + 40);
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('W / ↑ accelerate   S / ↓ brake   A D / ← → steer', FIELD.width / 2, FIELD.height / 2 + 100);
    ctx.textAlign = 'left';
  }

  function drawTitle(state, best) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawTrack();
    ctx.fillStyle = 'rgba(10,14,12,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('EMBER CIRCUIT', FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '28px system-ui, sans-serif';
    ctx.fillText('Three laps. Four cars. One winner.', FIELD.width / 2, 310);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('W / ↑ accelerate · S / ↓ brake · A D / ← → steer · P pause', FIELD.width / 2, 360);
    if (best > 0) {
      ctx.fillStyle = PALETTE.accent;
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(`BEST RACE ${fmtTime(best)}`, FIELD.width / 2, 410);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press Space or click to start', FIELD.width / 2, 470);
    ctx.textAlign = 'left';
  }

  function drawOver(state, best) {
    const winner = state.winner;
    const player = state.cars.find((c) => c.player);
    const pos = state.positions ? state.positions.indexOf(player) + 1 : 1;
    ctx.fillStyle = 'rgba(10,14,12,0.78)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(winner && winner.player ? 'YOU WIN!' : `${winner ? winner.name : ''} WINS`, FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '26px system-ui, sans-serif';
    ctx.fillText(`You finished ${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} in ${fmtTime(player.finishTime || state.time)}`, FIELD.width / 2, 320);
    if (best > 0) ctx.fillText(`Best race ${fmtTime(best)}`, FIELD.width / 2, 365);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press Space or click to race again', FIELD.width / 2, 430);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10,14,12,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Press P or Space to continue', FIELD.width / 2, FIELD.height / 2 + 50);
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best, positions) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    if (screen === SCREEN_TITLE) { drawTitle(state, best); return; }
    drawTrack();
    const order = [...state.cars].sort((a, b) => a.y - b.y);
    for (const car of order) drawCar(car, car.player);
    drawHud(state, positions, best);
    if (screen === SCREEN_PLAY) drawCountdown(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  function fit() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale);
    canvas.height = Math.round(FIELD.height * scale);
    canvas.style.width = `${canvas.width}px`;
    canvas.style.height = `${canvas.height}px`;
  }

  return { draw, fit };
}
