// Nutmeg Arena — boot and the one loop.
// Screens: menu → play ⇄ paused → over. ?seed=N fixes the match.
// ?shot=start|play|goal|end stages that scene, paints it twice and sets
// window.__shotReady for a screenshot. ?demo=1 starts an AI-vs-AI match.
// With no key for 6 s on the menu, the demo kicks off by itself.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BOUNCE, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_KICKOFF } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const demoParam = params.get('demo') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const state = world.state;

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off: the best result then lasts this visit only.
  }
}

function setStatus(text) {
  status.textContent = text;
}

function handleEvent() {
  const ev = state.lastEvent;
  if (!ev) return;
  if (ev.type === EVENT_GOAL) {
    audio.cheer();
    audio.goalHorn();
    setStatus(`Goal! ${ev.scorer} scores. ${state.score[0]}–${state.score[1]}.`);
  } else if (ev.type === EVENT_KICK) {
    audio.kick(ev.power);
  } else if (ev.type === EVENT_BOUNCE) {
    audio.bounce();
  } else if (ev.type === EVENT_KICKOFF) {
    audio.whistle(true);
  } else if (ev.type === EVENT_FULLTIME) {
    audio.whistle(true);
    const [a, b] = state.score;
    if (a > b) {
      const best = readBest();
      const result = `Cengkeh FC ${a}–${b} Pala FC`;
      if (!best || a > Number.parseInt(best.split(' ')[2] ?? '0', 10)) saveBest(result);
    }
    setStatus(`Full time: Cengkeh ${a}, Pala ${b}.`);
  }
  state.lastEvent = null;
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__shotState = state;
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, scene.best);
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
  let demoStarted = false;

  world.placeForKickoff(0);
  setStatus('Nutmeg Arena. Press Enter to kick off.');
  window.__nutmeg = { state, get screen() { return screen; } };

  function frame(now) {
    requestAnimationFrame(frame);
    const frameDt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;

    const pressed = input.takePressed();
    if (pressed.has(ACTION_MUTE)) {
      state.muted = audio.toggleMute();
    }

    if (screen === SCREEN_TITLE) {
      // Any key takes over from the attract mode.
      if (pressed.has(ACTION_CONFIRM)) {
        audio.unlock();
        audio.click();
        audio.startCrowd();
        world.startMatch(false);
        screen = SCREEN_PLAY;
        setStatus('Kick-off! You are Cengkeh FC.');
      } else if (demoParam && !demoStarted) {
        demoStarted = true;
        audio.startCrowd();
        world.startMatch(true);
        screen = SCREEN_PLAY;
      } else if (!demoStarted && input.idleSeconds() > 6) {
        demoStarted = true;
        audio.startCrowd();
        world.startMatch(true);
        screen = SCREEN_PLAY;
        setStatus('Demo match: AI vs AI. Press any key to take control.');
      }
    } else if (screen === SCREEN_PLAY) {
      if (pressed.has(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        setStatus('Paused.');
      } else {
        // Any key in demo hands control to the player (no reset: you take
        // over the nearest red shirt wherever play has reached).
        if (state.demo && (pressed.size > 0 || input.held.size > 0)) {
          state.demo = false;
          state.controlled = world.nearestToBall(0);
          setStatus('You took control — you are Cengkeh FC.');
        }
        accumulator += frameDt;
        let n = 0;
        while (accumulator >= STEP && n < 8) {
          world.step(STEP, input);
          handleEvent();
          accumulator -= STEP;
          n++;
        }
        if (state.screen === 'over') {
          screen = SCREEN_OVER;
          best = readBest();
        }
      }
    } else if (screen === SCREEN_PAUSED) {
      if (pressed.has(ACTION_PAUSE) || pressed.has(ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        setStatus('Resumed.');
      }
    } else if (screen === SCREEN_OVER) {
      if (pressed.has(ACTION_CONFIRM)) {
        audio.click();
        world.startMatch(false);
        screen = SCREEN_PLAY;
        setStatus('Kick-off! You are Cengkeh FC.');
      }
    }

    renderer.draw(state, screen, best);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
