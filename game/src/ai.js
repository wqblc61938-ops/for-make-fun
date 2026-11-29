// ai.js — a simple sparring-partner brain for P2 when AI mode is on.
// It reads the same control shape a keyboard produces: approach until in
// range, mix light and heavy attacks, sometimes block when the opponent
// starts an attack, and back off after landing a hit so rounds breathe.

class SparringAI {
  constructor() {
    this.thinkFrames = 0;
    this.plan = 'approach';
    this.lightPressed = false;
    this.heavyPressed = false;
    this.jumpPressed = false;
  }

  readControls(me, opponent) {
    this.lightPressed = false;
    this.heavyPressed = false;
    this.jumpPressed = false;
    this.thinkFrames--;
    const distance = Math.abs(opponent.x - me.x);
    const toward = opponent.x > me.x ? 'right' : 'left';
    const away = toward === 'right' ? 'left' : 'right';

    if (this.thinkFrames <= 0) {
      this.thinkFrames = 14 + Math.floor(Math.random() * 18);
      if (opponent.state === 'attack' && distance < 130 && Math.random() < 0.55) this.plan = 'block';
      else if (distance > 150) this.plan = 'approach';
      else if (distance > 95) this.plan = Math.random() < 0.6 ? 'approach' : 'heavy';
      else this.plan = ['light', 'light', 'heavy', 'retreat', 'jumpin'][Math.floor(Math.random() * 5)];
    }

    const c = { left: false, right: false, jump: false, block: false,
                lightPressed: false, heavyPressed: false, jumpPressed: false };
    switch (this.plan) {
      case 'approach': c[toward] = true; break;
      case 'retreat': c[away] = true; break;
      case 'block': c.block = true; break;
      case 'light': if (!me.busy) { c.lightPressed = true; this.plan = 'retreat'; this.thinkFrames = 20; } break;
      case 'heavy': if (!me.busy) { c.heavyPressed = true; this.plan = 'retreat'; this.thinkFrames = 26; } break;
      case 'jumpin':
        if (me.grounded && !me.busy) { c.jumpPressed = true; c[toward] = true; this.plan = 'approach'; }
        break;
    }
    return c;
  }
}
