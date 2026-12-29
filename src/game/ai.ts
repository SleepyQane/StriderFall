// Behaviour layered on top of basic chasing, plus the boss shockwave
type Wave = { x: number; z: number; r: number; hit: boolean; damage: number; next: number };
let waves: Wave[] = [];
let owner: object | null = null;

export function updateAI(g: any, dt: number): void {
  if (owner !== g.stats) {
    owner = g.stats;
    waves = [];
  }
  const px: number = g.playerX;
  const pz: number = g.playerZ;
  for (const e of g.enemies) {
    if (e.freezeTimer > 0) continue;
    const dx = px - e.x;
    const dz = pz - e.z;
    const d = Math.hypot(dx, dz) || 1;
    e.skill = (e.skill ?? Math.random() * 3) - dt;

    if (e.bossId) {
      // Expanding ground ring: the answer is to jump it
      if (e.skill <= 0 && d < 24) {
        e.skill = e.phase >= 3 ? 4.2 : e.phase === 2 ? 5 : 8;
        waves.push({ x: e.x, z: e.z, r: 2, hit: false, damage: Math.round(e.damage * 0.7), next: 0 });
        if (e.phase >= 2) waves.push({ x: e.x, z: e.z, r: -7, hit: false, damage: Math.round(e.damage * (e.phase >= 3 ? 0.55 : 0.7)), next: 0 });
        g.showBanner('Shockwave', 'JUMP!', '#f97316');
      }
    } else if (e.type === 'swarmer' && d > 4) {
      // Half the pack curls left and half right, so they surround instead of queueing
      const side = e.animSeed % 2 > 1 ? 1 : -1;
      const s = e.speed * 0.65 * dt * side;
      e.x += (-dz / d) * s;
      e.z += (dx / d) * s;
    } else if (e.type === 'brute' && d < 5.5 && e.skill <= 0) {
      e.skill = 4;
      g.spawnZone(e.x, e.z, 4, 0.9, e.damage, 'boss_slam');
    } else if (e.type === 'splitter' && e.skill <= 0 && d < 20) {
      e.skill = 3.5;
      g.spawnZone(e.x, e.z, 2.2, 1.4, Math.round(e.damage * 0.6), 'boss_slam');
    } else if (e.type === 'shielded' && e.skill <= 0) {
      // Mends its neighbours: kill it first
      e.skill = 2;
      let healed = false;
      for (const o of g.enemies) {
        if (o !== e && !o.bossId && o.hp < o.maxHp && Math.hypot(o.x - e.x, o.z - e.z) < 6) {
          o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.15);
          healed = true;
        }
      }
      if (healed) g.spawnSlashRing(e.x, e.z, 0x4ade80, 0.3, 6, 1.2, 0.4);
    } else if (e.type === 'elite' && e.skill <= 0 && d < 18) {
      // War cry: the pack around it lunges
      e.skill = 6;
      g.spawnSlashRing(e.x, e.z, 0xef4444, 0.3, 8, 1.2, 0.5);
      for (const o of g.enemies) {
        if (o.bossId || Math.hypot(o.x - e.x, o.z - e.z) > 8) continue;
        const od = Math.hypot(px - o.x, pz - o.z) || 1;
        o.x += ((px - o.x) / od) * Math.min(3, od * 0.5);
        o.z += ((pz - o.z) / od) * Math.min(3, od * 0.5);
      }
    }
  }

  for (const w of waves) {
    w.r += (w.damage > 0 ? 11 : 11) * dt;
    if (w.r < 2) continue;
    w.next -= dt;
    if (w.next <= 0) {
      w.next = 0.09;
      g.spawnSlashRing(w.x, w.z, 0xf97316, w.r - 0.5, w.r, 1, 0.14);
    }
    if (!w.hit && g.playerY < 0.7 && Math.abs(Math.hypot(px - w.x, pz - w.z) - w.r) < 0.9) {
      w.hit = true;
      g.damagePlayer(w.damage);
    }
  }
  waves = waves.filter((w) => w.r < 28);
}
