// main.js — match flow and rendering: best-of-3 rounds, a 99-second timer,
// hit sparks and hitstop on contact, screen shake on heavy hits, and the
// HUD (health bars, round pips, announcements). Two humans share the
// keyboard, or M hands P2 to the sparring AI for solo practice.


const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const ROUND_SECONDS = 99;
const WINS_NEEDED = 2;

const ember = new Fighter(280, 1, { body: '#e8641e', trim: '#ffd166', pants: '#7a2d12', skin: '#f2b183', crown: 'headband' }, 'EMBER');
const frost = new Fighter(680, -1, { body: '#2e7fd9', trim: '#aee6ff', pants: '#173d66', skin: '#e8c39e', crown: 'spikes' }, 'FROST');
const ai = new SparringAI();
const demoAi = new SparringAI();
const demoMode = new URLSearchParams(location.search).has('demo');

let aiMode = new URLSearchParams(location.search).has('demo');
let phase = 'intro';           // intro | fight | roundEnd | matchEnd
let phaseFrames = 0;
let roundNumber = 1;
let timerFrames = ROUND_SECONDS * 60;
let hitstopFrames = 0;
let shakeFrames = 0;
let sparks = [];
let bannerText = 'ROUND 1';
let winner = null;

function startRound() {
  ember.reset(ember.roundWins);
  frost.reset(frost.roundWins);
  ember.facing = 1; frost.facing = -1;
  timerFrames = ROUND_SECONDS * 60;
  sparks = [];
  phase = 'intro';
  phaseFrames = 0;
  bannerText = 'ROUND ' + roundNumber;
  winner = null;
}

function endRound(w) {
  winner = w;
  phase = 'roundEnd';
  phaseFrames = 0;
  if (w) {
    w.roundWins++;
    if (w === ember) frost.state = frost.health <= 0 ? 'ko' : frost.state;
    else ember.state = ember.health <= 0 ? 'ko' : ember.state;
  }
}

function resolveHits(attacker, defender) {
  const box = attacker.attackBox();
  if (!box || attacker.attack.hasHit) return;
  const body = defender.bodyBox();
  if (box.x2 < body.x1 || box.x1 > body.x2 || box.y2 < body.y1 || box.y1 > body.y2) return;
  attacker.attack.hasHit = true;
  const blocked = defender.state === 'block';
  const result = defender.takeHit(box.move, attacker.facing, blocked);
  hitstopFrames = Math.max(hitstopFrames, box.move.hitstop);
  if (box.move.damage >= 10 && !blocked) shakeFrames = 7;
  const sparkX = (Math.max(box.x1, body.x1) + Math.min(box.x2, body.x2)) / 2;
  const sparkY = (box.y1 + box.y2) / 2;
  for (let i = 0; i < (blocked ? 6 : 12); i++) {
    sparks.push({
      x: sparkX, y: sparkY,
      vx: (Math.random() - 0.3) * attacker.facing * 6 + (Math.random() - 0.5) * 3,
      vy: (Math.random() - 0.5) * 6,
      life: 14 + Math.random() * 8,
      color: blocked ? '#9fdcff' : (attacker === ember ? '#ffb347' : '#bfe9ff'),
    });
  }
  if (result.killed) endRound(attacker);
}

function update() {
  phaseFrames++;
  if (wasPressed('KeyM') && phase === 'fight') aiMode = !aiMode;
  if (phase === 'intro' && phaseFrames > 70) { phase = 'fight'; phaseFrames = 0; bannerText = 'FIGHT!'; }
  if (phase === 'roundEnd' && phaseFrames > 150) {
    if (ember.roundWins >= WINS_NEEDED || frost.roundWins >= WINS_NEEDED) {
      phase = 'matchEnd'; phaseFrames = 0;
    } else { roundNumber++; startRound(); }
  }
  if (phase === 'matchEnd' && wasPressed('KeyR')) {
    ember.roundWins = 0; frost.roundWins = 0; roundNumber = 1; startRound();
  }
  if (phase !== 'fight') { updateSparks(); return; }

  if (hitstopFrames > 0) { hitstopFrames--; updateSparks(); return; }
  timerFrames--;
  if (timerFrames <= 0) {
    endRound(ember.health === frost.health ? null : (ember.health > frost.health ? ember : frost));
    return;
  }
  const c1 = demoMode ? demoAi.readControls(ember, frost) : readControls(P1_KEYS);
  const c2 = aiMode ? ai.readControls(frost, ember) : readControls(P2_KEYS);
  ember.update(c1, frost);
  frost.update(c2, ember);
  resolveHits(ember, frost);
  resolveHits(frost, ember);
  updateSparks();
}

function updateSparks() {
  for (const s of sparks) { s.x += s.vx; s.y += s.vy; s.vy += 0.25; s.life--; }
  sparks = sparks.filter((s) => s.life > 0);
}

// ---------- drawing ----------

function drawStage() {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#2b2145'); sky.addColorStop(0.7, '#4a2c50'); sky.addColorStop(1, '#6b3049');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // Distant rooftops and a big moon: a rooftop duel at dusk.
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(800, 84, 40, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d1533';
  ctx.fillRect(0, 330, 150, 122); ctx.fillRect(180, 290, 120, 162);
  ctx.fillRect(640, 300, 170, 152); ctx.fillRect(850, 340, 110, 112);
  ctx.fillStyle = '#ffca7a';
  for (const [wx, wy] of [[40, 360], [90, 400], [220, 330], [680, 340], [740, 390], [880, 380]]) ctx.fillRect(wx, wy, 10, 13);
  // The rooftop floor.
  ctx.fillStyle = '#3a2b4f'; ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
  ctx.fillStyle = '#57406e'; ctx.fillRect(0, FLOOR_Y, W, 6);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
  for (let x = 30; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, FLOOR_Y + 12); ctx.lineTo(x - 18, H); ctx.stroke(); }
}

function drawHealthBar(fighter, x, alignRight) {
  const w = 380, h = 22, y = 18;
  const ratio = fighter.health / 100;
  ctx.fillStyle = '#120c22'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#5c1f1f'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fighter === ember ? '#ff9f2e' : '#39b6ff';
  const filled = Math.round(w * ratio);
  if (alignRight) ctx.fillRect(x + (w - filled), y, filled, h);
  else ctx.fillRect(x, y, filled, h);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 15px Verdana';
  ctx.textAlign = alignRight ? 'right' : 'left';
  ctx.fillText(fighter.name + (fighter === frost && aiMode ? ' (AI)' : ''), alignRight ? x + w : x, y + h + 18);
  // Round pips.
  ctx.fillStyle = '#ffd166';
  for (let i = 0; i < fighter.roundWins; i++) {
    const px = alignRight ? x + w - 12 - i * 20 : x + 12 + i * 20;
    ctx.beginPath(); ctx.arc(px, y + h + 32, 6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBanner() {
  ctx.textAlign = 'center';
  if (phase === 'intro') {
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 54px Verdana';
    ctx.fillText(bannerText, W / 2, 210);
  } else if (phase === 'fight' && phaseFrames < 40) {
    ctx.fillStyle = '#ff5252'; ctx.font = 'bold 54px Verdana';
    ctx.fillText('FIGHT!', W / 2, 210);
  } else if (phase === 'roundEnd') {
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 48px Verdana';
    ctx.fillText(winner ? winner.name + ' WINS THE ROUND' : 'DRAW', W / 2, 210);
    if (winner && winner.health > 0 && (ember.health <= 0 || frost.health <= 0)) {
      ctx.fillStyle = '#ff5252'; ctx.font = 'bold 30px Verdana';
      ctx.fillText('K.O.!', W / 2, 160);
    }
  } else if (phase === 'matchEnd') {
    const champ = ember.roundWins > frost.roundWins ? ember : frost;
    ctx.fillStyle = 'rgba(10,6,24,0.55)'; ctx.fillRect(0, 130, W, 150);
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 50px Verdana';
    ctx.fillText(champ.name + ' WINS THE MATCH!', W / 2, 195);
    ctx.fillStyle = '#fff'; ctx.font = '20px Verdana';
    ctx.fillText('Press R for a rematch', W / 2, 240);
  }
}

function draw() {
  ctx.save();
  if (shakeFrames > 0) {
    shakeFrames--;
    ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6);
  }
  drawStage();
  ember.draw(ctx);
  frost.draw(ctx);
  for (const s of sparks) {
    ctx.globalAlpha = Math.max(0, s.life / 18);
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x - 3, s.y - 3, 6, 6);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  drawHealthBar(ember, 26, false);
  drawHealthBar(frost, W - 26 - 380, true);
  // Timer.
  ctx.fillStyle = '#120c22'; ctx.fillRect(W / 2 - 30, 12, 60, 40);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 28px Verdana'; ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(timerFrames / 60))), W / 2, 43);
  ctx.font = '13px Verdana'; ctx.fillStyle = '#bdb2d9';
  ctx.fillText(aiMode ? 'P2 is AI — press M for 2P' : '2P VERSUS', W / 2, 74);
  drawBanner();
}

const shotScene = new URLSearchParams(location.search).get('shot');
function stageShotScene() {
  phase = 'fight'; bannerText = ''; phaseFrames = 100;
  if (shotScene === 'fight') {
    ember.x = 330; frost.x = 610; ember.health = 100; frost.health = 84;
    timerFrames = 81 * 60;
  } else if (shotScene === 'hit') {
    ember.x = 400; frost.x = 486; ember.health = 88; frost.health = 46;
    timerFrames = 57 * 60;
    ember.startAttack('heavy'); ember.stateFrames = 12; ember.attack.hasHit = true;
    frost.state = 'hitstun'; frost.stateFrames = 2; frost.flashFrames = 4;
    for (let i = 0; i < 14; i++) sparks.push({ x: 462, y: 372, vx: Math.random() * 6, vy: (Math.random() - 0.5) * 6, life: 16, color: '#ffb347' });
  } else if (shotScene === 'ko') {
    ember.x = 380; frost.x = 520; ember.health = 64; frost.health = 0;
    ember.roundWins = 1; endRound(ember); frost.state = 'ko';
  }
}

function frame() {
  if (!shotScene) update();
  draw();
  endFrame();
  requestAnimationFrame(frame);
}

// Demo mode (?demo=1, used for screenshots): both fighters are AI-driven
// and already mid-match when the page settles.
if (aiMode && !shotScene) {
  ember.roundWins = 0;
  phase = 'fight'; bannerText = '';
  timerFrames = 74 * 60;
  ember.health = 72; frost.health = 58;
}
if (shotScene) stageShotScene();
requestAnimationFrame(frame);
