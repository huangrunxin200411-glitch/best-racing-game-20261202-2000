// Ember Circuit's world: the track, the cars, the race. A car has a position, a heading and a
// speed; the player drives with throttle and steering, the rivals follow the centreline. The
// track is a closed loop; a car's progress is how far along it it has travelled, and a lap is
// one whole loop. Off the road the grass drags the car down.

import { CAR, FIELD, LAPS, RACERS, ROAD_HALF, TRACK_POINTS, TRACK_SAMPLES } from './config.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_OVER = 4;

/** Catmull-Rom through the control points, sampled into a dense closed loop. */
function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const xs = new Float64Array(TRACK_SAMPLES);
  const ys = new Float64Array(TRACK_SAMPLES);
  const tx = new Float64Array(TRACK_SAMPLES);
  const ty = new Float64Array(TRACK_SAMPLES);
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const u = (i / TRACK_SAMPLES) * n;
    const k = Math.floor(u) % n;
    const t = u - Math.floor(u);
    const p0 = pts[(k - 1 + n) % n], p1 = pts[k], p2 = pts[(k + 1) % n], p3 = pts[(k + 2) % n];
    const t2 = t * t, t3 = t2 * t;
    xs[i] = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
    ys[i] = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  }
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const a = i, b = (i + 1) % TRACK_SAMPLES;
    const dx = xs[b] - xs[a], dy = ys[b] - ys[a];
    const len = Math.hypot(dx, dy) || 1;
    tx[i] = dx / len; ty[i] = dy / len;
  }
  return { xs, ys, tx, ty, count: TRACK_SAMPLES };
}

export const TRACK = buildTrack();

/** The nearest centreline sample to (x, y): its index, distance and progress 0..1. */
export function nearestOnTrack(x, y) {
  let best = -1, bestD = Infinity;
  for (let i = 0; i < TRACK.count; i++) {
    const dx = x - TRACK.xs[i], dy = y - TRACK.ys[i];
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD), along: best / TRACK.count };
}

function makeCar(racer, slot) {
  // Staggered on the grid, just behind the start line, facing along the track.
  const back = 0.012 + slot * 0.006;
  const idx = Math.floor(((1 - back) % 1) * TRACK.count);
  const side = slot % 2 === 0 ? -1 : 1;
  const nx = -TRACK.ty[idx] * side * 22, ny = TRACK.tx[idx] * side * 22;
  return {
    name: racer.name, color: racer.color, pace: racer.pace, player: !!racer.player,
    x: TRACK.xs[idx] + nx, y: TRACK.ys[idx] + ny,
    angle: Math.atan2(TRACK.ty[idx], TRACK.tx[idx]),
    speed: 0, progress: -back, lap: 1, finished: false, finishTime: 0,
    offTrack: false, lapTime: 0, lastLap: 0,
  };
}

export function createWorld(random) {
  const cars = RACERS.map((r, i) => makeCar(r, i));
  const state = {
    cars, time: 0, over: false, winner: null,
    best: 0, countdown: 3, racing: false,
  };

  function reset() {
    state.cars = RACERS.map((r, i) => makeCar(r, i));
    state.time = 0; state.over = false; state.winner = null;
    state.countdown = 3; state.racing = false;
  }

  function positions() {
    return [...state.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
  }

  function player() {
    return state.cars.find((c) => c.player);
  }

  /** Steer an AI car toward a lookahead point on the centreline. */
  function aiDrive(car, dt) {
    const near = nearestOnTrack(car.x, car.y);
    const look = (near.index + 14) % TRACK.count;
    const txp = TRACK.xs[look], typ = TRACK.ys[look];
    const want = Math.atan2(typ - car.y, txp - car.x);
    let diff = want - car.angle;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    const steer = Math.max(-1, Math.min(1, diff * 2.2));
    const target = CAR.maxSpeed * car.pace;
    const throttle = car.speed < target ? 1 : -0.4;
    return { steer, throttle };
  }

  function stepCar(car, drive, dt) {
    const near = nearestOnTrack(car.x, car.y);
    car.offTrack = near.dist > ROAD_HALF;
    const drag = car.offTrack ? CAR.grassDrag : CAR.drag;
    if (drive.throttle > 0) car.speed += CAR.accel * drive.throttle * dt;
    else if (drive.throttle < 0) {
      if (car.speed > 30) car.speed += CAR.brake * drive.throttle * dt;
      else car.speed += CAR.reverseAccel * drive.throttle * dt;
    }
    car.speed -= car.speed * drag * dt;
    if (car.speed > CAR.maxSpeed) car.speed = CAR.maxSpeed;
    if (car.speed < -CAR.maxReverse) car.speed = -CAR.maxReverse;
    const steerAuthority = Math.min(1, Math.abs(car.speed) / 140);
    car.angle += drive.steer * CAR.steer * steerAuthority * dt * (car.speed >= 0 ? 1 : -1);
    car.x += Math.cos(car.angle) * car.speed * dt;
    car.y += Math.sin(car.angle) * car.speed * dt;
    // Progress along the loop, unwrapped so a lap is one whole turn.
    const prev = near.along;
    let delta = near.along - (car._along ?? prev);
    if (delta > 0.5) delta -= 1;
    if (delta < -0.5) delta += 1;
    car._along = near.along;
    car.progress += delta;
    if (car.progress >= car.lap && !car.finished) {
      car.lap += 1;
      car.lastLap = car.lapTime; car.lapTime = 0;
      if (car.lap > LAPS) {
        car.finished = true; car.finishTime = state.time;
      }
    }
    car.lapTime += dt;
  }

  function step(dt, drive, autopilot) {
    if (state.over) return EVENT_OVER;
    if (!state.racing) {
      state.countdown -= dt;
      if (state.countdown <= 0) { state.racing = true; state.time = 0; }
      return 0;
    }
    state.time += dt;
    let events = 0;
    const p = player();
    const prevLap = p.lap;
    for (const car of state.cars) {
      const d = car.player ? drive : aiDrive(car, dt);
      stepCar(car, d, dt);
    }
    // Gentle car-to-car push so rivals never sit inside each other.
    for (let i = 0; i < state.cars.length; i++) {
      for (let j = i + 1; j < state.cars.length; j++) {
        const a = state.cars[i], b = state.cars[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < CAR.length) {
          const push = (CAR.length - d) / 2;
          const nx = dx / d, ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }
    if (p.lap !== prevLap && !p.finished) events |= EVENT_LAP;
    if (p.finished) {
      state.over = true; state.winner = positions()[0];
      return events | EVENT_FINISH | EVENT_OVER;
    }
    if (state.cars.every((c) => c.finished)) {
      state.over = true; state.winner = positions()[0];
      return events | EVENT_OVER;
    }
    return events;
  }

  return { state, reset, step, positions, player, TRACK };
}
