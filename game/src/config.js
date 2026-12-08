// Nutmeg Arena — configuration and team definitions.
// All original art, names and sounds. Cengkeh FC vs Pala FC: a night match
// under floodlights in an indoor arena (boards keep the ball in play).
export const VIEW_W = 1280;
export const VIEW_H = 720;

// Logical pitch (world units). Rendered centred with stands around it.
export const PITCH = { x: 96, y: 84, w: 1088, h: 552 };
export const GOAL = { half: 86, depth: 26 }; // goal mouth half-height, net depth
export const BALL_R = 7;
export const PLAYER_R = 14;

export const MATCH_SECONDS = 120; // 2:00 full match
export const GOAL_FREEZE = 2.6; // seconds the goal celebration holds play
export const KICKOFF_FREEZE = 1.0;

export const STEP = 1 / 60;

export const TEAMS = [
  {
    name: 'CENGKEH FC',
    short: 'CEN',
    color: '#e53238', // chilli red
    dark: '#8f1418',
    trim: '#ffffff',
    skin: ['#f2c79b', '#e8b07e', '#c98a5a', '#8a5a34', '#f0c297'],
  },
  {
    name: 'PALA FC',
    short: 'PAL',
    color: '#f5b301', // nutmeg gold
    dark: '#a87600',
    trim: '#20242c',
    skin: ['#f2c79b', '#e8b07e', '#c98a5a', '#8a5a34', '#f0c297'],
  },
];

export const FORMATION = [
  // [x, y] fractions of the pitch, from the team's own left goal.
  { role: 'GK', x: 0.05, y: 0.5 },
  { role: 'DF', x: 0.28, y: 0.24 },
  { role: 'DF', x: 0.28, y: 0.76 },
  { role: 'FW', x: 0.62, y: 0.3 },
  { role: 'FW', x: 0.62, y: 0.7 },
];

export const PLAYER_NAMES = [
  ['Raka', 'Bima', 'Seno', 'Danu', 'Agus'],
  ['Fajar', 'Ilham', 'Rizky', 'Yoga', 'Tono'],
];

export const BEST_KEY = 'nutmeg-arena-best';
