// The screenshot scenes behind ?shot=start|play|end. Each one plays the real race forward from
// a fresh world for a fixed time, steered by an autopilot that follows the centreline, so the
// frame is what a real race looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, nearestOnTrack, TRACK } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 2;
const PLAY_SECONDS = 10;
const END_LIMIT_SECONDS = 240;

function autopilot(car) {
  const near = nearestOnTrack(car.x, car.y);
  const look = (near.index + 16) % TRACK.count;
  const want = Math.atan2(TRACK.ys[look] - car.y, TRACK.xs[look] - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  const throttle = car.speed < 340 ? 1 : 0;
  return { steer, throttle };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best time to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i++) world.step(STEP, { steer: 0, throttle: 0 }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i++) {
    const car = world.player();
    const events = world.step(STEP, autopilot(car), false);
    if (events & EVENT_OVER) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.best || 0 };
}
