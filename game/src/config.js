// Ember Circuit: every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. The track is a closed loop the whole screen shows at once.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps to win the race. */
export const LAPS = 3;

/** The circuit's centreline, as control points Catmull-Rom smooths into a dense loop. */
export const TRACK_POINTS = [
  [640, 618], [1000, 618], [1178, 540], [1178, 300], [1080, 138],
  [760, 98], [520, 98], [300, 158], [142, 300], [142, 500],
  [280, 618],
];
/** How many samples the smoothed centreline holds; more is a smoother road. */
export const TRACK_SAMPLES = 420;
/** Half the road's width, in pixels. */
export const ROAD_HALF = 52;

export const CAR = {
  length: 38,
  width: 22,
  accel: 420,
  brake: 620,
  reverseAccel: 220,
  maxSpeed: 380,
  maxReverse: 160,
  drag: 0.55,
  grassDrag: 2.4,
  steer: 2.6,
  grip: 6.0,
};

/** The four racers: the player and three rivals, each a colour and a target pace. */
export const RACERS = [
  { name: 'YOU', color: '#ffcf3f', pace: 1.0, player: true },
  { name: 'NOVA', color: '#4fc3f7', pace: 0.94 },
  { name: 'EMBER', color: '#e5534b', pace: 0.90 },
  { name: 'MOSS', color: '#7ed957', pace: 0.86 },
];

export const PALETTE = {
  backdrop: '#10160f',
  grass: '#1d3a1e',
  grassDark: '#17301a',
  road: '#3a3f46',
  roadEdge: '#e8e8e8',
  kerbRed: '#d43d2f',
  kerbWhite: '#f2f2f2',
  line: '#f2c94c',
  panel: '#20262b',
  text: '#eef1f5',
  muted: '#8b93a3',
  accent: '#ffcf3f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best race time is kept between visits (this browser only). */
export const BEST_KEY = 'ember-circuit.best';
