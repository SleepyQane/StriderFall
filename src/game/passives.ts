// Each hero has a signature rule that changes how you want to play
export const SIGNATURES: Record<string, string> = {
  wanderer: "Hunter's Stride: +25% damage while running",
  berserker: 'Blood Rage: up to +40% damage as health drops',
  arcanist: 'Still Mind: stand 1s for +35% damage',
  engineer: 'Trapper: drops a blast trap every 5s',
  pyromancer: 'Blood Feast: every 3rd kill heals you',
  plague_doctor: 'Miasma: nearby foes rot each second',
  grim_reaper: 'Execution: nearby foes under 15% health die',
  anubis: 'Judgement: every 25th kill smites the area',
};

let owner: object | null = null; // stats object of the current run
let applied = 1;
let timer = 0;
let still = 0;
let kills = 0;
let trap: { x: number; z: number; fuse: number } | null = null;

function sync(g: any): void {
  if (owner === g.stats) return;
  owner = g.stats;
  applied = 1;
  timer = still = kills = 0;
  trap = null;
}

function area(g: any, x: number, z: number, radius: number, damage: number, color: number): void {
  g.spawnSlashRing(x, z, color, 0.3, radius, 1.2, 0.35);
  for (const o of [...g.enemies]) {
    if (Math.hypot(o.x - x, o.z - z) <= radius + o.radius) g.damageEnemy(o, damage * g.stats.damageMult, undefined, 2, x, z);
  }
}

export function updatePassive(g: any, dt: number): void {
  sync(g);
  const id: string = g.currentCharId;
  const speed = Math.hypot(g.playerVx, g.playerVz);
  timer += dt;
  still = speed < 1 ? still + dt : 0;

  let next = 1;
  if (id === 'wanderer' && speed > g.stats.moveSpeed * 0.8) next = 1.25;
  if (id === 'berserker') next = 1 + 0.4 * (1 - Math.max(0, g.stats.hp) / g.stats.maxHp);
  if (id === 'arcanist' && still >= 1) next = 1.35;
  // swap the old temporary bonus for the new one, leaving permanent upgrades intact
  g.stats.damageMult = (g.stats.damageMult / applied) * next;
  applied = next;

  if (id === 'engineer') {
    if (!trap && timer >= 5) {
      timer = 0;
      trap = { x: g.playerX, z: g.playerZ, fuse: 1.2 };
      g.spawnSlashRing(trap.x, trap.z, 0x38bdf8, 0.2, 1.5, 1.1, 1.2);
    }
    if (trap && (trap.fuse -= dt) <= 0) {
      area(g, trap.x, trap.z, 4.5, 30, 0x38bdf8);
      trap = null;
    }
  } else if (id === 'plague_doctor' && timer >= 1) {
    timer = 0;
    area(g, g.playerX, g.playerZ, 4, 6, 0x84cc16);
  } else if (id === 'grim_reaper') {
    for (const o of [...g.enemies]) {
      if (!o.bossId && o.hp < o.maxHp * 0.15 && Math.hypot(o.x - g.playerX, o.z - g.playerZ) < 5) {
        g.damageEnemy(o, o.hp * 3, undefined, 0, g.playerX, g.playerZ);
      }
    }
  }
}

export function passiveKill(g: any): void {
  sync(g);
  kills++;
  if (g.currentCharId === 'pyromancer' && kills % 3 === 0) g.stats.hp = Math.min(g.stats.maxHp, g.stats.hp + 1);
  if (g.currentCharId === 'anubis' && kills % 25 === 0) area(g, g.playerX, g.playerZ, 7, 40, 0xfbbf24);
}
