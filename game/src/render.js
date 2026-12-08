// Nutmeg Arena — all canvas painting: night stadium, crowd, floodlights,
// striped pitch, goals with nets, player shadows, particles, HUD and menus.
import { BALL_R, GOAL, PITCH, PLAYER_R, TEAMS, VIEW_H, VIEW_W } from './config.js';
import { clamp } from './random.js';

export const SCREEN_TITLE = 'menu';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let t = 0;
  let last = performance.now();

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
    canvas.width = Math.floor(VIEW_W * dpr);
    canvas.height = Math.floor(VIEW_H * dpr);
    canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
    canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  // Precomputed crowd: deterministic dots in the four stand bands.
  const crowd = [];
  {
    let seed = 1234567;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const cols = ['#ffd9a0', '#ff9d9d', '#9dc8ff', '#b8ff9d', '#f5f5f5', '#ffb3e2', '#ffe066'];
    const bands = [
      { x0: 30, y0: 14, x1: 1250, y1: 66 }, // top stand
      { x0: 30, y0: 654, x1: 1250, y1: 706 }, // bottom stand
      { x0: 14, y0: 70, x1: 62, y1: 650 }, // left stand
      { x0: 1218, y0: 70, x1: 1266, y1: 650 }, // right stand
    ];
    for (const b of bands) {
      const n = Math.floor(((b.x1 - b.x0) * (b.y1 - b.y0)) / 55);
      for (let i = 0; i < n; i++) {
        crowd.push({
          x: b.x0 + rnd() * (b.x1 - b.x0),
          y: b.y0 + rnd() * (b.y1 - b.y0),
          c: cols[Math.floor(rnd() * cols.length)],
          ph: rnd() * Math.PI * 2,
          s: 1.6 + rnd() * 1.8,
        });
      }
    }
  }

  function drawStadium(state) {
    // Night sky / arena shell.
    const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    bg.addColorStop(0, '#0b1026');
    bg.addColorStop(0.45, '#101838');
    bg.addColorStop(1, '#0a0e22');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Stands.
    ctx.fillStyle = '#1b2342';
    rr(ctx, 22, 8, 1236, 64, 10); ctx.fill();
    rr(ctx, 22, 648, 1236, 64, 10); ctx.fill();
    rr(ctx, 8, 76, 56, 568, 10); ctx.fill();
    rr(ctx, 1216, 76, 56, 568, 10); ctx.fill();
    ctx.fillStyle = '#232c52';
    rr(ctx, 26, 12, 1228, 20, 6); ctx.fill();
    rr(ctx, 26, 688, 1228, 20, 6); ctx.fill();

    // Crowd dots, bouncing with excitement.
    const exc = state ? state.crowdExcite : 0;
    for (const d of crowd) {
      const jump = Math.abs(Math.sin(t * 2.2 + d.ph)) * (1.5 + exc * 7);
      ctx.fillStyle = d.c;
      ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(t * 1.3 + d.ph));
      ctx.beginPath();
      ctx.arc(d.x, d.y - jump, d.s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Ad board strip below the pitch (top edge stays clear for the HUD).
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5b301';
    ctx.fillRect(PITCH.x, PITCH.y + PITCH.h + 2, PITCH.w, 12);
    ctx.fillStyle = '#20242c';
    ctx.fillText('NUTMEG ARENA  •  SPICE DERBY  •  CENGKEH FC vs PALA FC', VIEW_W / 2, PITCH.y + PITCH.h + 8);

    // Floodlight glow (four towers).
    const towers = [
      [70, 40], [1210, 40], [70, 680], [1210, 680],
    ];
    for (const [tx, ty] of towers) {
      const g = ctx.createRadialGradient(tx, ty, 4, tx, ty, 190);
      g.addColorStop(0, 'rgba(255,244,200,0.5)');
      g.addColorStop(0.35, 'rgba(255,244,200,0.14)');
      g.addColorStop(1, 'rgba(255,244,200,0)');
      ctx.fillStyle = g;
      ctx.fillRect(tx - 190, ty - 190, 380, 380);
      ctx.fillStyle = '#e8ecff';
      ctx.beginPath();
      ctx.arc(tx, ty, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff8d0';
      ctx.beginPath();
      ctx.arc(tx, ty, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    // Grass with mow stripes.
    const g = ctx.createLinearGradient(PITCH.x, PITCH.y, PITCH.x, PITCH.y + PITCH.h);
    g.addColorStop(0, '#2fae4e');
    g.addColorStop(1, '#258a3c');
    ctx.fillStyle = g;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 8; i += 2) {
      ctx.fillRect(PITCH.x + (PITCH.w / 8) * i, PITCH.y, PITCH.w / 8, PITCH.h);
    }
    // Subtle centre spotlight.
    const glow = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 60, VIEW_W / 2, VIEW_H / 2, 620);
    glow.addColorStop(0, 'rgba(255,250,210,0.10)');
    glow.addColorStop(1, 'rgba(255,250,210,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);

    // Line markings.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes.
    ctx.strokeRect(PITCH.x, PITCH.y + PITCH.h / 2 - 130, 130, 260);
    ctx.strokeRect(PITCH.x + PITCH.w - 130, PITCH.y + PITCH.h / 2 - 130, 130, 260);
    ctx.strokeRect(PITCH.x, PITCH.y + PITCH.h / 2 - 62, 52, 124);
    ctx.strokeRect(PITCH.x + PITCH.w - 52, PITCH.y + PITCH.h / 2 - 62, 52, 124);
    // Corner arcs.
    for (const [cx, cy, a0] of [
      [PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI], [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 16, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
    // Penalty spots.
    ctx.beginPath();
    ctx.arc(PITCH.x + 92, PITCH.y + PITCH.h / 2, 3.5, 0, Math.PI * 2);
    ctx.arc(PITCH.x + PITCH.w - 92, PITCH.y + PITCH.h / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGoals() {
    const midY = PITCH.y + PITCH.h / 2;
    for (const side of [0, 1]) {
      const x = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? -1 : 1;
      // Net (behind the line).
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(Math.min(x, x + dir * GOAL.depth), midY - GOAL.half, GOAL.depth, GOAL.half * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const ny = midY - GOAL.half + (GOAL.half * 2 * i) / 4;
        ctx.beginPath();
        ctx.moveTo(x, ny);
        ctx.lineTo(x + dir * GOAL.depth, ny);
        ctx.stroke();
      }
      for (let i = 0; i <= 3; i++) {
        const nx = x + dir * (GOAL.depth * i) / 3;
        ctx.beginPath();
        ctx.moveTo(nx, midY - GOAL.half);
        ctx.lineTo(nx, midY + GOAL.half);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, midY - GOAL.half);
      ctx.lineTo(x, midY + GOAL.half);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, midY - GOAL.half, 4, 0, Math.PI * 2);
      ctx.arc(x, midY + GOAL.half, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function shadow(x, y, r, a = 0.3) {
    ctx.fillStyle = `rgba(0,0,0,${a})`;
    ctx.beginPath();
    ctx.ellipse(x + 5, y + 7, r, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(p, isControlled) {
    const team = TEAMS[p.team];
    shadow(p.x, p.y, PLAYER_R + 2);
    // Body.
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Jersey shading + number.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.arc(p.x, p.y + 4, PLAYER_R - 4, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = team.trim;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 1);
    // Head (skin) offset toward facing, with hair.
    const hx = p.x + Math.cos(p.face) * 7;
    const hy = p.y + Math.sin(p.face) * 7 - 4;
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(hx, hy, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#20242c';
    ctx.beginPath();
    ctx.arc(hx, hy - 2.5, 6.5, Math.PI, 0);
    ctx.fill();
    // Goalkeeper gloves.
    if (p.role === 'GK') {
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(p.x - 9, p.y + 8, 3.5, 0, Math.PI * 2);
      ctx.arc(p.x + 9, p.y + 8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Controlled marker.
    if (isControlled) {
      const pulse = 1 + Math.sin(t * 6) * 0.12;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (PLAYER_R + 7) * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER_R - 16);
      ctx.lineTo(p.x - 6, p.y - PLAYER_R - 26);
      ctx.lineTo(p.x + 6, p.y - PLAYER_R - 26);
      ctx.closePath();
      ctx.fill();
      // Stamina bar.
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      rr(ctx, p.x - 16, p.y + PLAYER_R + 8, 32, 5, 2.5);
      ctx.fill();
      ctx.fillStyle = p.stamina > 0.3 ? '#7dff8a' : '#ffb020';
      rr(ctx, p.x - 15, p.y + PLAYER_R + 9, 30 * clamp(p.stamina, 0, 1), 3, 1.5);
      ctx.fill();
    }
  }

  function drawBall(b) {
    shadow(b.x, b.y, BALL_R + 2, 0.35);
    // Motion trail when fast.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 260) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x - (b.vx / speed) * 26, b.y - (b.vy / speed) * 26);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#20242c';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Spinning pentagon + patches.
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.spin * 0.4 + t * (speed / 220));
    ctx.fillStyle = '#20242c';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 5, Math.sin(a) * 5, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles(state) {
    for (const g of state.grass) {
      ctx.fillStyle = `rgba(190,255,170,${clamp(g.life * 2, 0, 0.9)})`;
      ctx.fillRect(g.x, g.y, g.size, g.size);
    }
    for (const c of state.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = clamp(c.life, 0, 1);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size / 2, c.size, c.size * 0.6);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function fmtClock(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function drawHUD(state) {
    const cy = 30;
    // Scoreboard pill.
    ctx.fillStyle = 'rgba(8,12,30,0.82)';
    rr(ctx, VIEW_W / 2 - 250, 12, 500, 40, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.fillStyle = TEAMS[0].color;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(TEAMS[0].short, VIEW_W / 2 - 92, cy);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${state.score[0]}  —  ${state.score[1]}`, VIEW_W / 2, cy + 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = TEAMS[1].color;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(TEAMS[1].short, VIEW_W / 2 + 92, cy);
    // Clock + context line in the clear gap under the scoreboard pill.
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⏱ ${fmtClock(state.timeLeft)}   •   ${state.demo ? 'DEMO — press any key to play' : 'You are CENGKEH FC'}`, VIEW_W / 2, 66);
    // Bottom hints.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('WASD / Arrows move  •  SPACE shoot  •  SHIFT sprint  •  P pause  •  M mute', VIEW_W / 2, VIEW_H - 12);
  }

  function drawBanner(state) {
    if (!state.banner) return;
    ctx.save();
    ctx.translate(VIEW_W / 2, VIEW_H / 2 - 40);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 84px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(8,12,30,0.9)';
    ctx.strokeText(state.banner, 0, 0);
    const grad = ctx.createLinearGradient(0, -40, 0, 40);
    grad.addColorStop(0, '#fff6c9');
    grad.addColorStop(0.5, '#ffd94d');
    grad.addColorStop(1, '#ff9d2e');
    ctx.fillStyle = grad;
    ctx.fillText(state.banner, 0, 0);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(8,12,30,0.9)';
    ctx.strokeText(state.bannerSub, 0, 62);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.bannerSub, 0, 62);
    ctx.restore();
  }

  function drawMenu(state, best) {
    // Dim the pitch behind the menu.
    ctx.fillStyle = 'rgba(6,9,24,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Badge.
    ctx.fillStyle = '#f5b301';
    rr(ctx, VIEW_W / 2 - 118, 108, 236, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#20242c';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('★  MAKE.FUN  •  SPICE DERBY  ★', VIEW_W / 2, 124);
    // Title.
    ctx.font = '900 96px system-ui, sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(6,9,24,0.95)';
    ctx.strokeText('NUTMEG ARENA', VIEW_W / 2, 216);
    const tg = ctx.createLinearGradient(0, 160, 0, 260);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.55, '#ffe98a');
    tg.addColorStop(1, '#ff9d2e');
    ctx.fillStyle = tg;
    ctx.fillText('NUTMEG ARENA', VIEW_W / 2, 216);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('CENGKEH FC  vs  PALA FC  —  5-a-side under the lights', VIEW_W / 2, 276);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('A fast indoor derby: dribble, pass, shoot — first to the final whistle wins.', VIEW_W / 2, 310);
    // Kick-off button.
    const pulse = 1 + Math.sin(t * 4) * 0.04;
    ctx.save();
    ctx.translate(VIEW_W / 2, 396);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#e53238';
    rr(ctx, -170, -32, 340, 64, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('▶  KICK OFF  —  press ENTER', 0, 1);
    ctx.restore();
    // Controls card.
    ctx.fillStyle = 'rgba(8,12,30,0.75)';
    rr(ctx, VIEW_W / 2 - 300, 452, 600, 108, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('HOW TO PLAY', VIEW_W / 2, 474);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Move  WASD or Arrow Keys        Shoot / Pass  SPACE        Sprint  SHIFT', VIEW_W / 2, 502);
    ctx.fillText('You control the red player nearest the ball  •  Pause  P  •  Mute  M', VIEW_W / 2, 528);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('No key? The demo kicks off by itself and plays AI vs AI.', VIEW_W / 2, 588);
    if (best) {
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(`Best result: ${best}`, VIEW_W / 2, 616);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Nutmeg Arena — an original game. No network, no downloads, just football.', VIEW_W / 2, 668);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6,9,24,0.66)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 20);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Press P to resume  •  M to mute', VIEW_W / 2, VIEW_H / 2 + 30);
  }

  function drawOver(state) {
    ctx.fillStyle = 'rgba(6,9,24,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const [a, b] = state.score;
    const result = a > b ? 'CENGKEH FC WIN!' : b > a ? 'PALA FC WIN!' : 'DRAW!';
    const resultColor = a > b ? '#7dff8a' : b > a ? '#ffd94d' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5b301';
    rr(ctx, VIEW_W / 2 - 110, 96, 220, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#20242c';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('★  FULL TIME  ★', VIEW_W / 2, 112);
    ctx.font = '900 72px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(6,9,24,0.95)';
    ctx.strokeText(result, VIEW_W / 2, 190);
    ctx.fillStyle = resultColor;
    ctx.fillText(result, VIEW_W / 2, 190);
    // Score panel: names on one line, big score below, scorers at the foot.
    ctx.fillStyle = 'rgba(8,12,30,0.85)';
    rr(ctx, VIEW_W / 2 - 280, 240, 560, 140, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = TEAMS[0].color;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(TEAMS[0].name, VIEW_W / 2 - 90, 274);
    ctx.fillStyle = TEAMS[1].color;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(TEAMS[1].name, VIEW_W / 2 + 90, 274);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${a}  —  ${b}`, VIEW_W / 2, 326);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const scorers = state.goals.length
      ? state.goals.map((g) => `${g.scorer} ${g.minute}' (${TEAMS[g.team].short})`).join('   •   ')
      : 'No goals — a defensive masterclass.';
    ctx.fillText(scorers, VIEW_W / 2, 364);
    // Stats row.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`Shots:  Cengkeh ${state.shots[0]}  •  Pala ${state.shots[1]}`, VIEW_W / 2, 414);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press ENTER to play again', VIEW_W / 2, 470);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Nutmeg Arena — thanks for playing!', VIEW_W / 2, 510);
  }

  function draw(state, screen, best) {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    t += dt;

    drawStadium(state);
    drawPitch();
    drawGoals();
    // Players sorted by y so lower ones overlap upper ones.
    const sorted = [...state.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) drawPlayer(p, !state.demo && state.controlled === p);
    drawBall(state.ball);
    drawParticles(state);

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawHUD(state);
      drawBanner(state);
      if (screen === SCREEN_PAUSED) drawPaused();
    } else if (screen === SCREEN_TITLE) {
      drawMenu(state, best);
    } else if (screen === SCREEN_OVER) {
      drawHUD(state);
      drawOver(state);
    }

    // Goal flash + vignette.
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255,244,200,${state.flash * 0.55})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  return { draw, resize };
}
