// Nutmeg Arena — the match: state, physics, AI, goals and particles.
// Two teams of five (GK + 2 DF + 2 FW) on an indoor arena pitch. The user
// drives the Cengkeh player nearest the ball; every other player is AI.
// In demo mode the AI drives both teams.
import { BALL_R, FORMATION, GOAL, GOAL_FREEZE, KICKOFF_FREEZE, MATCH_SECONDS, PITCH, PLAYER_NAMES, PLAYER_R, STEP, TEAMS } from './config.js';
import { angleTo, clamp, dist, range } from './random.js';

export const EVENT_GOAL = 'goal';
export const EVENT_KICKOFF = 'kickoff';
export const EVENT_FULLTIME = 'fulltime';
export const EVENT_KICK = 'kick';
export const EVENT_BOUNCE = 'bounce';

const BASE_SPEED = 205;
const SPRINT_MULT = 1.32;
const BALL_FRICTION = 0.35; // per second, exponential
const DRIBBLE_R = PLAYER_R + BALL_R + 3;

function makePlayer(team, idx, rng) {
  const f = FORMATION[idx];
  return {
    team, idx, role: f.role,
    name: PLAYER_NAMES[team][idx],
    skin: TEAMS[team].skin[idx % TEAMS[team].skin.length],
    number: idx + 1,
    x: 0, y: 0, vx: 0, vy: 0,
    face: team === 0 ? 0 : Math.PI,
    stamina: 1,
    homeX: 0, homeY: 0,
    kickCd: 0,
    decideCd: 0, // throttle between AI kick decisions so play is dribbled, not booted
    bob: rng() * Math.PI * 2,
    moving: false,
  };
}

export function createWorld(rng) {
  const players = [];
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < 5; i++) players.push(makePlayer(t, i, rng));
  }

  const state = {
    screen: 'menu', // menu | play | paused | over
    demo: false,
    timeLeft: MATCH_SECONDS,
    score: [0, 0],
    goals: [], // { team, scorer, minute }
    ball: { x: 0, y: 0, vx: 0, vy: 0, spin: 0, lastTouch: -1 },
    players,
    controlled: null, // index into players (team 0) or null in demo
    freeze: 0, // celebration / kickoff hold, seconds
    freezeKind: '',
    banner: '', // big centre text
    bannerSub: '',
    scorer: null,
    particles: [],
    confetti: [],
    grass: [],
    crowdExcite: 0,
    lastEvent: null,
    eventCount: 0,
    shots: [0, 0],
    muted: false,
    flash: 0,
    kickoffCount: 0,
    lastScorerName: '',
  };

  function placeForKickoff(team) {
    // team 0 attacks right, team 1 attacks left.
    for (const p of players) {
      const f = FORMATION[p.idx];
      const dir = p.team === 0 ? 1 : -1;
      const px = PITCH.x + PITCH.w * (p.team === 0 ? f.x : 1 - f.x);
      const py = PITCH.y + PITCH.h * f.y;
      p.x = px; p.y = py; p.vx = 0; p.vy = 0;
      p.homeX = px; p.homeY = py;
      p.face = dir > 0 ? 0 : Math.PI;
      p.stamina = 1;
    }
    state.ball.x = PITCH.x + PITCH.w / 2;
    state.ball.y = PITCH.y + PITCH.h / 2;
    state.ball.vx = 0; state.ball.vy = 0; state.ball.spin = 0;
    state.ball.lastTouch = -1;
    state.controlled = state.demo ? null : nearestToBall(0);
  }

  function nearestToBall(team) {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== team || p.role === 'GK') continue;
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function emit(type, data) {
    state.lastEvent = { type, ...data };
    state.eventCount++;
  }

  function startMatch(demo) {
    state.demo = demo;
    state.screen = 'play';
    state.timeLeft = MATCH_SECONDS;
    state.score = [0, 0];
    state.goals = [];
    state.shots = [0, 0];
    state.particles = [];
    state.confetti = [];
    state.grass = [];
    state.crowdExcite = 0;
    state.flash = 0;
    state.kickoffCount = 0;
    placeForKickoff(0);
    state.freeze = KICKOFF_FREEZE;
    state.freezeKind = 'kickoff';
    state.banner = demo ? 'DEMO MATCH' : 'KICK-OFF!';
    state.bannerSub = demo ? 'AI vs AI — press any key to take control' : 'Cengkeh FC vs Pala FC';
    emit(EVENT_KICKOFF, {});
  }

  function spawnConfetti(x, y, color) {
    for (let i = 0; i < 90; i++) {
      state.confetti.push({
        x, y,
        vx: range(rng, -260, 260),
        vy: range(rng, -420, -60),
        g: 620,
        size: range(rng, 3, 7),
        color: [color, '#ffffff', '#ffd94d', '#7ec8ff'][Math.floor(rng() * 4)],
        rot: rng() * Math.PI * 2,
        vr: range(rng, -9, 9),
        life: range(rng, 1.2, 2.4),
      });
    }
  }

  function spawnGrass(x, y, n) {
    for (let i = 0; i < n; i++) {
      state.grass.push({
        x: x + range(rng, -6, 6), y: y + range(rng, -6, 6),
        vx: range(rng, -40, 40), vy: range(rng, -70, -10),
        life: range(rng, 0.25, 0.5), size: range(rng, 1.5, 3),
      });
    }
  }

  function goal(team, scorer) {
    state.score[team]++;
    // Show the goal minute on a 90-minute scale (the match is 2 real minutes).
    const minute = Math.max(1, Math.ceil(((MATCH_SECONDS - state.timeLeft) / MATCH_SECONDS) * 90));
    state.goals.push({ team, scorer: scorer.name, minute });
    state.lastScorerName = scorer.name;
    state.scorer = scorer;
    state.banner = 'GOAL!';
    state.bannerSub = `${TEAMS[team].name} — ${scorer.name} ${minute}'`;
    state.freeze = GOAL_FREEZE;
    state.freezeKind = 'goal';
    state.crowdExcite = 1;
    state.flash = 0.35;
    const gx = team === 0 ? PITCH.x + PITCH.w : PITCH.x;
    spawnConfetti(gx, PITCH.y + PITCH.h / 2, TEAMS[team].color);
    emit(EVENT_GOAL, { team, scorer: scorer.name });
  }

  function fullTime() {
    state.screen = 'over';
    state.banner = '';
    state.bannerSub = '';
    state.crowdExcite = 0.6;
    emit(EVENT_FULLTIME, { score: [...state.score] });
  }

  function kickBall(p, power, dirX, dirY) {
    const b = state.ball;
    const len = Math.hypot(dirX, dirY) || 1;
    const speed = 380 + power * 420;
    b.vx = (dirX / len) * speed;
    b.vy = (dirY / len) * speed;
    b.spin = range(rng, -9, 9);
    b.lastTouch = p.team;
    p.kickCd = 0.45;
    state.shots[p.team]++;
    spawnGrass(b.x, b.y, 6);
    emit(EVENT_KICK, { team: p.team, power });
  }

  // ---- AI ----
  function aiMove(p, dt) {
    const b = state.ball;
    const dir = p.team === 0 ? 1 : -1; // attacking direction
    const goalX = p.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
    const goalY = PITCH.y + PITCH.h / 2;
    const ownGoalX = p.team === 0 ? PITCH.x : PITCH.x + PITCH.w;
    let tx = p.homeX;
    let ty = p.homeY;
    let wantBall = false;

    const myDist = dist(p.x, p.y, b.x, b.y);
    const closest = nearestToBall(p.team);
    const isChaser = closest === p;

    if (p.role === 'GK') {
      // Track the ball laterally, rush out when it is close.
      tx = ownGoalX + dir * 34;
      ty = PITCH.y + PITCH.h / 2 + clamp(b.y - (PITCH.y + PITCH.h / 2), -70, 70) * 0.55;
      if (myDist < 190 && Math.abs(b.x - ownGoalX) < 300) { tx = b.x; ty = b.y; wantBall = true; }
    } else if (isChaser) {
      wantBall = true;
      // Aim slightly past the ball, toward goal.
      tx = b.x; ty = b.y;
    } else {
      // Hold a shifted formation: lean toward the ball, keep shape.
      const lean = clamp((b.x - (PITCH.x + PITCH.w / 2)) / (PITCH.w / 2), -1, 1) * 90;
      tx = p.homeX + lean * dir;
      ty = p.homeY + clamp(b.y - (PITCH.y + PITCH.h / 2), -1, 1) * 40;
      // Support run: forwards push up when their team has the ball.
      if (b.lastTouch === p.team && p.role === 'FW') tx += dir * 60;
    }

    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    let speed = BASE_SPEED * (p.role === 'GK' ? 0.95 : 0.92);
    if (wantBall) speed *= 1.08;
    if (d > 6) {
      p.vx = (dx / d) * speed;
      p.vy = (dy / d) * speed;
      p.face = Math.atan2(p.vy, p.vx);
      p.moving = true;
    } else {
      p.vx = 0; p.vy = 0; p.moving = false;
    }

    // AI shoots when close to goal with a lane, passes when a mate is open.
    // Decisions are throttled so the AI dribbles between kicks.
    if (p.kickCd <= 0 && p.decideCd <= 0 && myDist < DRIBBLE_R + 6) {
      const distGoal = dist(b.x, b.y, goalX, goalY);
      const shootChance = p.role === 'FW' ? 0.6 : 0.35;
      if (distGoal < 320 && rng() < shootChance) {
        const aimY = goalY + range(rng, -GOAL.half * 0.7, GOAL.half * 0.7);
        kickBall(p, range(rng, 0.7, 1), goalX - b.x, aimY - b.y);
      } else if (rng() < 0.45) {
        // Pass to a random advanced teammate.
        const mates = players.filter((m) => m.team === p.team && m !== p && m.role !== 'GK');
        const mate = mates[Math.floor(rng() * mates.length)];
        if (mate) kickBall(p, range(rng, 0.25, 0.5), mate.x - b.x, mate.y - b.y);
      }
      p.decideCd = 0.35 + rng() * 0.5;
    }
  }

  function userMove(p, axis, shooting, sprinting, dt) {
    let speed = BASE_SPEED;
    if (sprinting && p.stamina > 0.05) {
      speed *= SPRINT_MULT;
      p.stamina = Math.max(0, p.stamina - dt * 0.45);
    } else {
      p.stamina = Math.min(1, p.stamina + dt * 0.22);
    }
    p.vx = axis.x * speed;
    p.vy = axis.y * speed;
    p.moving = axis.x !== 0 || axis.y !== 0;
    if (p.moving) p.face = Math.atan2(axis.y, axis.x);
    if (shooting && p.kickCd <= 0 && dist(p.x, p.y, state.ball.x, state.ball.y) < DRIBBLE_R + 6) {
      const b = state.ball;
      const goalX = PITCH.x + PITCH.w;
      const goalY = PITCH.y + PITCH.h / 2;
      let dx = axis.x;
      let dy = axis.y;
      if (dx === 0 && dy === 0) { dx = goalX - b.x; dy = (goalY - b.y) * 0.6; }
      // Aim for the far corner when shooting from an angle.
      kickBall(p, 1, dx, dy);
    }
  }

  function stepPlayer(p, dt) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    // Keep inside the arena boards (with a small margin).
    p.x = clamp(p.x, PITCH.x - 6, PITCH.x + PITCH.w + 6);
    p.y = clamp(p.y, PITCH.y - 6, PITCH.y + PITCH.h + 6);
    p.kickCd = Math.max(0, p.kickCd - dt);
    p.decideCd = Math.max(0, p.decideCd - dt);
    if (p.moving) {
      p.bob += dt * 14;
      if (Math.random() < dt * 6) spawnGrass(p.x, p.y + PLAYER_R, 1);
    }
  }

  function stepBall(dt) {
    const b = state.ball;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const damp = Math.exp(-BALL_FRICTION * dt);
    b.vx *= damp;
    b.vy *= damp;
    b.spin *= damp;

    const top = PITCH.y;
    const bottom = PITCH.y + PITCH.h;
    const left = PITCH.x;
    const right = PITCH.x + PITCH.w;
    const midY = PITCH.y + PITCH.h / 2;

    // Top / bottom boards bounce.
    if (b.y - BALL_R < top) { b.y = top + BALL_R; if (b.vy < -60) emit(EVENT_BOUNCE, {}); b.vy = Math.abs(b.vy) * 0.72; }
    if (b.y + BALL_R > bottom) { b.y = bottom - BALL_R; if (b.vy > 60) emit(EVENT_BOUNCE, {}); b.vy = -Math.abs(b.vy) * 0.72; }

    // Goals: open mouths in the left/right boards. Crossing the line inside
    // the mouth is a goal; anywhere else the boards bounce the ball back.
    const inMouth = Math.abs(b.y - midY) < GOAL.half;
    if (b.x - BALL_R < left) {
      if (inMouth) {
        goal(1, players.find((p) => p.team === 1 && p.role === 'FW' && dist(p.x, p.y, b.x, b.y) < 320) || nearestToBall(1) || players[5]);
        return;
      }
      b.x = left + BALL_R; if (b.vx < -60) emit(EVENT_BOUNCE, {}); b.vx = Math.abs(b.vx) * 0.72;
    }
    if (b.x + BALL_R > right) {
      if (inMouth) {
        goal(0, players.find((p) => p.team === 0 && p.role === 'FW' && dist(p.x, p.y, b.x, b.y) < 320) || nearestToBall(0) || players[0]);
        return;
      }
      b.x = right - BALL_R; if (b.vx > 60) emit(EVENT_BOUNCE, {}); b.vx = -Math.abs(b.vx) * 0.72;
    }
  }

  function stepCollisions() {
    const b = state.ball;
    for (const p of players) {
      const d = dist(p.x, p.y, b.x, b.y);
      const min = PLAYER_R + BALL_R;
      if (d < min && d > 0.01) {
        // Push the ball out and dribble it along.
        const nx = (b.x - p.x) / d;
        const ny = (b.y - p.y) / d;
        b.x = p.x + nx * min;
        b.y = p.y + ny * min;
        const pv = Math.hypot(p.vx, p.vy);
        if (pv > 30) {
          b.vx = nx * pv * 0.85 + p.vx * 0.25;
          b.vy = ny * pv * 0.85 + p.vy * 0.25;
          b.lastTouch = p.team;
        } else {
          // Gentle nudge: ball rolls with the player.
          b.vx += nx * 26;
          b.vy += ny * 26;
          b.lastTouch = p.team;
        }
      }
    }
    // Players softly separate.
    for (let i = 0; i < players.length; i++) {
      for (let j = i + 1; j < players.length; j++) {
        const a = players[i];
        const c = players[j];
        const d = dist(a.x, a.y, c.x, c.y);
        const min = PLAYER_R * 2 - 4;
        if (d < min && d > 0.01) {
          const push = (min - d) / 2;
          const nx = (c.x - a.x) / d;
          const ny = (c.y - a.y) / d;
          a.x -= nx * push; a.y -= ny * push;
          c.x += nx * push; c.y += ny * push;
        }
      }
    }
  }

  function stepParticles(dt) {
    for (const pt of state.particles) { pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const c of state.confetti) {
      c.life -= dt;
      c.vy += c.g * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
    }
    state.confetti = state.confetti.filter((c) => c.life > 0 && c.y < 760);
    for (const g of state.grass) { g.life -= dt; g.x += g.vx * dt; g.y += g.vy * dt; }
    state.grass = state.grass.filter((g) => g.life > 0);
    state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.25);
    state.flash = Math.max(0, state.flash - dt * 0.8);
  }

  function step(dt, input) {
    stepParticles(dt);
    if (state.screen !== 'play') return;

    if (state.freeze > 0) {
      state.freeze -= dt;
      if (state.freeze <= 0) {
        state.freeze = 0;
        state.banner = '';
        state.bannerSub = '';
        if (state.freezeKind === 'goal') {
          state.kickoffCount++;
          placeForKickoff(state.kickoffCount % 2 === 0 ? 0 : 1);
          state.freeze = KICKOFF_FREEZE;
          state.freezeKind = 'kickoff';
          state.banner = 'KICK-OFF!';
          state.bannerSub = `${TEAMS[0].name} ${state.score[0]} — ${state.score[1]} ${TEAMS[1].name}`;
        }
      }
      return;
    }

    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      fullTime();
      return;
    }

    // Auto-switch the controlled player to the one nearest the ball.
    if (!state.demo) {
      const best = nearestToBall(0);
      if (best && best !== state.controlled) state.controlled = best;
    }

    for (const p of players) {
      if (!state.demo && p === state.controlled) {
        const axis = input ? input.axis() : { x: 0, y: 0 };
        const shooting = input ? input.held.has('shoot') : false;
        const sprinting = input ? input.held.has('sprint') : false;
        userMove(p, axis, shooting, sprinting, dt);
      } else {
        aiMove(p, dt);
      }
    }
    for (const p of players) stepPlayer(p, dt);
    stepCollisions();
    stepBall(dt);
  }

  return {
    state,
    startMatch,
    placeForKickoff,
    step,
    goal,
    fullTime,
    nearestToBall,
    emit,
  };
}
