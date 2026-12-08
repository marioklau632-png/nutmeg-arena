// Deterministic staged scenes for screenshots: ?shot=start|play|goal|end
// with &seed=N. Each stages the world, paints twice and the boot code sets
// window.__shotReady so a headless driver can capture the real render.
import { GOAL, PITCH } from './config.js';

export function stageShot(name, world) {
  const s = world.state;
  if (name === 'start') {
    world.placeForKickoff(0);
    s.screen = 'menu';
    s.score = [0, 0];
    s.timeLeft = 120;
    return { screen: 'menu', best: '' };
  }
  if (name === 'play') {
    world.startMatch(true); // demo: all ten players live, a real mid-match scene
    // Fast-forward a real match: 18 seconds of AI-driven play so the shot
    // shows a live mid-match scene (players spread, ball in play). If the
    // fast-forward lands inside a goal celebration, step past it so this
    // shot shows open play, not a second GOAL! banner.
    for (let i = 0; i < 18 * 60; i++) world.step(1 / 60, null);
    let guard = 0;
    while (s.freeze > 0 && guard < 400) { world.step(1 / 60, null); guard++; }
    s.screen = 'play';
    return { screen: 'play', best: '' };
  }
  if (name === 'goal') {
    world.startMatch(true);
    for (let i = 0; i < 9 * 60; i++) world.step(1 / 60, null);
    // Force a goal moment for the celebration shot.
    const scorer = s.players[3];
    s.ball.x = PITCH.x + PITCH.w - 30;
    s.ball.y = PITCH.y + PITCH.h / 2 + 10;
    world.goal(0, scorer);
    s.screen = 'play';
    return { screen: 'play', best: '' };
  }
  // end — play a whole AI-vs-AI match out (freezes eat steps, so run until
  // the whistle or a generous cap) and show the full-time screen.
  world.startMatch(true);
  let guard = 0;
  while (s.screen !== 'over' && guard < 600 * 60) {
    world.step(1 / 60, null);
    guard++;
  }
  s.screen = 'over';
  return { screen: 'over', best: 'Cengkeh FC 3–1 Pala FC' };
}
