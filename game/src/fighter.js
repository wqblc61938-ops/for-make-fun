// fighter.js — one fighter: physics, state machine (idle / walk / jump /
// attack / block / hitstun / ko), hit detection and canvas drawing.
// Fighters are drawn from plain canvas shapes: Ember is a lean orange
// striker with a headband tail, Frost a broad blue bruiser with ice spikes,
// so the two read apart by silhouette and colour at a glance.


const T = FIGHTER_TUNING;
const FLOOR_Y = 452;

class Fighter {
  constructor(x, facing, palette, name) {
    this.name = name;
    this.palette = palette;
    this.homeX = x;
    this.reset(0);
    this.facing = facing;
  }

  reset(roundWins) {
    this.x = this.homeX;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.health = T.maxHealth;
    this.state = 'idle';
    this.stateFrames = 0;
    this.attack = null;      // { move, hasHit } while attacking
    this.roundWins = roundWins;
    this.walkCycle = 0;
    this.flashFrames = 0;    // white flash right after taking a hit
    this.blocking = false;
  }

  get grounded() { return this.y >= FLOOR_Y; }
  get busy() { return this.state === 'attack' || this.state === 'hitstun' || this.state === 'ko'; }

  // The live hitbox of the current attack, or null. Reach extends in the
  // direction the fighter faces.
  attackBox() {
    if (this.state !== 'attack' || !this.attack) return null;
    const m = this.attack.move;
    const phase = this.stateFrames;
    if (phase < m.startup || phase >= m.startup + m.active) return null;
    const front = this.x + this.facing * (T.bodyWidth / 2);
    return {
      x1: Math.min(front, front + this.facing * m.reach),
      x2: Math.max(front, front + this.facing * m.reach),
      y1: this.y - T.bodyHeight + 18,
      y2: this.y - T.bodyHeight + 18 + m.height,
      move: m,
    };
  }

  bodyBox() {
    return {
      x1: this.x - T.bodyWidth / 2, x2: this.x + T.bodyWidth / 2,
      y1: this.y - T.bodyHeight, y2: this.y,
    };
  }

  startAttack(kind) {
    this.state = 'attack';
    this.stateFrames = 0;
    this.attack = { move: MOVES[kind], kind, hasHit: false };
  }

  takeHit(move, attackerFacing, wasBlocked) {
    const damage = wasBlocked ? Math.max(1, Math.round(move.damage * T.chipDamageRatio)) : move.damage;
    this.health = Math.max(0, this.health - damage);
    this.vx = attackerFacing * move.knockback * (wasBlocked ? 0.35 : 1);
    if (!wasBlocked) {
      this.state = 'hitstun';
      this.stateFrames = 0;
      this.attack = null;
      this.flashFrames = 4;
    }
    return { damage, killed: this.health <= 0 };
  }

  update(controls, opponent) {
    this.stateFrames++;
    if (this.flashFrames > 0) this.flashFrames--;
    if (this.state === 'ko') { this.applyPhysics(opponent); return; }

    this.facing = opponent.x >= this.x ? 1 : -1;
    this.blocking = false;

    if (this.state === 'hitstun') {
      if (this.stateFrames > 11) this.state = 'idle';
    } else if (this.state === 'attack') {
      const m = this.attack.move;
      if (this.stateFrames === m.startup) this.vx = this.facing * m.lunge;
      if (this.stateFrames >= m.startup + m.active + m.recovery) {
        this.state = 'idle';
        this.attack = null;
      }
    } else if (controls) {
      // Free to act: attack inputs first, then block, then movement.
      if (controls.lightPressed) this.startAttack('light');
      else if (controls.heavyPressed) this.startAttack('heavy');
      else if (controls.block && this.grounded) { this.blocking = true; this.state = 'block'; }
      else {
        this.state = this.grounded ? 'idle' : 'jump';
        if (controls.left) { this.vx = -T.walkSpeed; this.walkCycle++; }
        else if (controls.right) { this.vx = T.walkSpeed; this.walkCycle++; }
        else this.vx = 0;
        if (controls.jumpPressed && this.grounded) this.vy = T.jumpVelocity;
      }
      if (this.state === 'block') this.vx = 0;
    }
    this.applyPhysics(opponent);
  }

  applyPhysics(opponent) {
    this.vy += T.gravity;
    this.x += this.vx;
    this.y += this.vy;
    if (this.grounded && this.state !== 'attack') this.vx *= 0.6; // friction settles knockback
    if (this.y > FLOOR_Y) { this.y = FLOOR_Y; this.vy = 0; }
    this.x = Math.max(40, Math.min(920, this.x));
    // Bodies cannot pass through each other.
    const minGap = T.bodyWidth;
    if (Math.abs(this.x - opponent.x) < minGap && Math.abs(this.y - opponent.y) < 60) {
      const push = (minGap - Math.abs(this.x - opponent.x)) / 2 * Math.sign(this.x - opponent.x || 1);
      this.x += push;
      opponent.x -= push;
    }
  }

  draw(ctx) {
    const p = this.palette;
    const x = this.x, groundY = this.y;
    const bob = this.state === 'idle' ? Math.sin(this.walkCycle * 0.2 + performance.now() / 300) * 2 : 0;
    const hipY = groundY - 58 + bob;
    const shoulderY = groundY - 104 + bob;
    const flash = this.flashFrames > 0;
    const body = flash ? '#ffffff' : p.body;
    const trim = flash ? '#ffffff' : p.trim;

    ctx.save();
    if (this.state === 'ko') { // tipped over on the floor
      ctx.translate(x, groundY - 8);
      ctx.rotate(this.facing * -Math.PI / 2.15);
      ctx.translate(-x, -(groundY - 8));
    }
    ctx.translate(x, 0);
    ctx.scale(this.facing, 1);

    // Legs: a wide stance, front leg bent; in hitstun the body leans back.
    const lean = this.state === 'hitstun' ? -10 : 0;
    ctx.strokeStyle = p.pants; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, hipY); ctx.lineTo(16, groundY - 26); ctx.lineTo(20, groundY);
    ctx.moveTo(0, hipY); ctx.lineTo(-14, groundY - 28); ctx.lineTo(-18, groundY);
    ctx.stroke();

    // Torso.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-15 + lean, shoulderY);
    ctx.lineTo(15 + lean, shoulderY);
    ctx.lineTo(10, hipY + 4);
    ctx.lineTo(-10, hipY + 4);
    ctx.closePath(); ctx.fill();
    // Belt / sash.
    ctx.fillStyle = trim;
    ctx.fillRect(-11, hipY - 4, 22, 6);

    // Arms: pose depends on the state — guard, block wall, or the strike.
    ctx.strokeStyle = body; ctx.lineWidth = 9;
    const shoulderX = 8 + lean;
    ctx.beginPath();
    if (this.state === 'attack' && this.attack) {
      const m = this.attack.move;
      const t = this.stateFrames;
      const extended = t >= m.startup && t < m.startup + m.active + 4;
      if (this.attack.kind === 'light') {
        const reach = extended ? m.reach : 18;
        ctx.moveTo(shoulderX, shoulderY + 8); ctx.lineTo(shoulderX + reach, shoulderY + 4);
        ctx.moveTo(shoulderX - 4, shoulderY + 10); ctx.lineTo(shoulderX + 10, shoulderY + 26);
      } else {
        // Heavy kick: the front leg sweeps up instead of the arm.
        ctx.moveTo(shoulderX, shoulderY + 8); ctx.lineTo(shoulderX + 16, shoulderY + 22);
        ctx.moveTo(shoulderX - 4, shoulderY + 10); ctx.lineTo(shoulderX - 12, shoulderY + 24);
        ctx.stroke();
        ctx.strokeStyle = p.pants; ctx.lineWidth = 11;
        ctx.beginPath();
        const legReach = extended ? m.reach : 22;
        ctx.moveTo(0, hipY); ctx.lineTo(legReach * 0.55, hipY - 16); ctx.lineTo(legReach, hipY - 30);
        ctx.stroke();
        ctx.beginPath(); ctx.strokeStyle = body; ctx.lineWidth = 9;
        ctx.moveTo(shoulderX, shoulderY + 8); ctx.lineTo(shoulderX + 16, shoulderY + 22);
      }
    } else if (this.state === 'block') {
      ctx.moveTo(shoulderX, shoulderY + 6); ctx.lineTo(shoulderX + 18, shoulderY + 16);
      ctx.moveTo(shoulderX - 2, shoulderY + 12); ctx.lineTo(shoulderX + 16, shoulderY + 30);
    } else {
      const sway = Math.sin(performance.now() / 240 + x) * 3;
      ctx.moveTo(shoulderX, shoulderY + 8); ctx.lineTo(shoulderX + 18, shoulderY + 20 + sway);
      ctx.moveTo(shoulderX - 4, shoulderY + 10); ctx.lineTo(shoulderX + 8, shoulderY + 28 - sway);
    }
    ctx.stroke();

    // Head with the fighter's signature silhouette on top.
    const headX = 2 + lean, headY = shoulderY - 16;
    ctx.fillStyle = p.skin;
    ctx.beginPath(); ctx.arc(headX, headY, 13, 0, Math.PI * 2); ctx.fill();
    if (p.crown === 'headband') {
      ctx.fillStyle = trim;
      ctx.fillRect(headX - 13, headY - 6, 26, 6);
      ctx.strokeStyle = trim; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(headX - 12, headY - 3);
      ctx.quadraticCurveTo(headX - 26, headY + 4 + Math.sin(performance.now() / 180) * 3, headX - 30, headY + 14);
      ctx.stroke();
    } else { // ice spikes
      ctx.fillStyle = trim;
      for (const [dx, h] of [[-9, 14], [-2, 20], [6, 15]]) {
        ctx.beginPath();
        ctx.moveTo(headX + dx - 4, headY - 8);
        ctx.lineTo(headX + dx, headY - 8 - h);
        ctx.lineTo(headX + dx + 4, headY - 8);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();

    // Block shield reads as a bright arc in front of the fighter.
    if (this.state === 'block') {
      ctx.strokeStyle = 'rgba(140,220,255,0.9)'; ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(this.x + this.facing * 30, this.y - 62, 42, -1.1, 1.1, this.facing < 0);
      ctx.stroke();
    }
    // KO: tipped over.
    if (this.state === 'ko') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(this.x, FLOOR_Y + 6, 52, 8, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}
