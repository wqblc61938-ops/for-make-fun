// moves.js — the move list: every attack's reach, damage, timing and recovery.
// Light punches are fast and short; heavy kicks reach further, hit harder,
// but leave the attacker open for longer (the recovery is the risk you read).

const MOVES = {
  light: {
    name: 'Light Punch',
    damage: 6,
    reach: 62,          // pixels in front of the fighter's centre
    height: 46,         // hitbox height
    startup: 5,         // frames before the hitbox goes live
    active: 4,          // frames the hitbox stays live
    recovery: 8,        // frames after the hit before you can act again
    knockback: 3,
    hitstop: 3,         // frames the whole game freezes on contact
    lunge: 2.2,         // forward step while attacking
  },
  heavy: {
    name: 'Heavy Kick',
    damage: 12,
    reach: 88,
    height: 54,
    startup: 11,
    active: 5,
    recovery: 18,
    knockback: 7,
    hitstop: 6,
    lunge: 3.4,
  },
};

const FIGHTER_TUNING = {
  maxHealth: 100,
  walkSpeed: 3.6,
  jumpVelocity: -14.5,
  gravity: 0.8,
  bodyWidth: 44,
  bodyHeight: 118,
  chipDamageRatio: 0.15, // fraction of damage that leaks through a block
};
