import { useEffect, useRef, useState } from 'react';
import { Map as MapIcon, Maximize2, Pause, Volume2, VolumeX } from 'lucide-react';
import { getArenaRadiusAtAngle, HudSnapshot, MinimapData, PLAY_RADIUS } from '../game/types';
import { formatTime } from './GameIcons';
import { WeaponArtwork } from './UpgradeArtwork';

interface GameHUDProps {
  hud: HudSnapshot;
  onPause: () => void;
  onToggleMute: () => void;
  onFullscreen: () => void;
  onSkipTutorial: () => void;
}

function MinimapCanvas({ data }: { data: MinimapData }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 148;
    const half = size * 0.5;
    const scale = (half - 10) / (PLAY_RADIUS + 14);

    ctx.clearRect(0, 0, size, size);

    // Subtle obsidian backing disc
    ctx.fillStyle = 'rgba(7, 6, 9, 0.9)';
    ctx.fillRect(0, 0, size, size);

    // Irregular arena polygon matching world geometry
    ctx.beginPath();
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const r = getArenaRadiusAtAngle(a, data.mapId) * scale;
      const px = half + Math.cos(a) * r;
      const py = half + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle =
      data.mapId === 'forgotten_forest'
        ? 'rgba(76, 128, 58, 0.62)'
        : data.mapId === 'volcanic_wasteland'
        ? 'rgba(205, 162, 98, 0.62)'
        : 'rgba(72, 82, 74, 0.62)';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = data.accent;
    ctx.stroke();

    // Soft center landmark ring
    ctx.beginPath();
    ctx.arc(half, half, 7.5 * scale, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Chests (gold squares)
    ctx.fillStyle = '#c98a2e';
    for (let i = 0; i < data.chests.length; i++) {
      const c = data.chests[i];
      ctx.fillRect(half + c.x * scale - 2.5, half + c.z * scale - 2.5, 5, 5);
    }

    // Shrines (cyan diamonds)
    ctx.fillStyle = '#d4625a';
    for (let i = 0; i < data.shrines.length; i++) {
      const s = data.shrines[i];
      const sx = half + s.x * scale;
      const sy = half + s.z * scale;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 3.5);
      ctx.lineTo(sx + 3.5, sy);
      ctx.lineTo(sx, sy + 3.5);
      ctx.lineTo(sx - 3.5, sy);
      ctx.closePath();
      ctx.fill();
    }

    // Field Artifacts (bright colored star dots)
    for (let i = 0; i < data.artifacts.length; i++) {
      const a = data.artifacts[i];
      const ax = half + a.x * scale;
      const ay = half + a.z * scale;
      ctx.fillStyle = a.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(ax, ay, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Portal to next map (pulsing ring beacon)
    if (data.portal) {
      const px0 = half + data.portal.x * scale;
      const py0 = half + data.portal.z * scale;
      const pPulse = 1 + Math.sin(performance.now() * 0.008) * 0.25;
      ctx.strokeStyle = data.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px0, py0, 5.2 * pPulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(px0, py0, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemies, Elites & Bosses
    const pulse = 1 + Math.sin(performance.now() * 0.01) * 0.25;
    for (let i = 0; i < data.enemies.length; i++) {
      const e = data.enemies[i];
      const ex = half + e.x * scale;
      const ey = half + e.z * scale;
      if (e.kind === 'normal') {
        ctx.fillStyle = 'rgba(248, 113, 113, 0.85)';
        ctx.beginPath();
        ctx.arc(ex, ey, 1.9, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'elite') {
        ctx.fillStyle = '#fb923c';
        ctx.strokeStyle = '#fff7ed';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Boss: bright pulsing crimson beacon
        ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
        ctx.beginPath();
        ctx.arc(ex, ey, 7.2 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f43f5e';
        ctx.strokeStyle = '#d9a441';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ex, ey, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Player chevron arrow
    const px = half + data.playerX * scale;
    const py = half + data.playerZ * scale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(data.playerRotY);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 5.2);
    ctx.lineTo(-3.8, -3.8);
    ctx.lineTo(0, -1.6);
    ctx.lineTo(3.8, -3.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [data]);

  return (
    <div className="relative h-[132px] w-[132px] sm:h-[148px] sm:w-[148px]">
      <canvas
        ref={canvasRef}
        width={148}
        height={148}
        className="pixelated h-full w-full rounded-full border-[3px] border-[#120a0c] shadow-[0_0_0_2px_#5e6873,0_4px_0_rgba(0,0,0,0.65)]"
      />
      <span className="px-text-stroke-sm pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 font-display text-[10px] font-bold text-white">
        N
      </span>
      <span className="px-text-stroke-sm pointer-events-none absolute -bottom-2 left-1/2 -translate-x-1/2 font-display text-[10px] font-bold text-white">
        S
      </span>
      <span className="px-text-stroke-sm pointer-events-none absolute top-1/2 -right-2 -translate-y-1/2 font-display text-[10px] font-bold text-white">
        E
      </span>
      <span className="px-text-stroke-sm pointer-events-none absolute top-1/2 -left-2 -translate-y-1/2 font-display text-[10px] font-bold text-white">
        W
      </span>
    </div>
  );
}

export function GameHUD({ hud, onPause, onToggleMute, onFullscreen, onSkipTutorial }: GameHUDProps) {
  const [showMinimap, setShowMinimap] = useState(true);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const shieldPct =
    hud.maxShield > 0 ? Math.max(0, Math.min(100, (hud.shield / hud.maxShield) * 100)) : 0;
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const dashReady = hud.dashReadyRatio >= 0.99;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      <div className="mobile-game-hud">
        <div className="mobile-hud-panel pointer-events-auto">
          <div className="mobile-hud-row">
            <div className="mobile-hud-readouts">
              <span className="mobile-hud-timer">{formatTime(hud.timer)}</span>
              <span className="mobile-hud-gold">{hud.coinsEarned} G</span>
              <span>{hud.kills} KOs</span>
              <strong>LV {hud.level}</strong>
            </div>
            <div className="mobile-hud-actions">
              <button onClick={() => setShowMinimap((v) => !v)} aria-label={showMinimap ? 'Hide map' : 'Show map'} className="mobile-icon-button"><MapIcon /></button>
              <button onClick={onToggleMute} aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'} className="mobile-icon-button">{hud.muted ? <VolumeX /> : <Volume2 />}</button>
              <button onClick={onFullscreen} aria-label="Toggle fullscreen" className="mobile-icon-button"><Maximize2 /></button>
              <button onClick={onPause} aria-label="Pause game" className="mobile-icon-button mobile-pause-button"><Pause /></button>
            </div>
          </div>
          <div className="mobile-vitals">
            <div className="mobile-hp-track" aria-label={`Health ${hud.hp} of ${hud.maxHp}`}>
              <div className="mobile-hp-fill" style={{ width: `${hpPct}%` }} />
              <span>{hud.hp} / {hud.maxHp} HP</span>
            </div>
            {hud.shield > 0 && (
              <div className="mobile-shield-track">
                <div style={{ width: `${shieldPct}%` }} />
                <span>{hud.shield} SHIELD</span>
              </div>
            )}
            <div className="mobile-cooldowns">
              <span>JUMP</span>
              <div className="mobile-cooldown-track"><div className={dashReady ? 'ready' : ''} style={{ width: `${hud.dashReadyRatio * 100}%` }} /></div>
              <span>{hud.overdriveActive > 0 ? 'SURGE' : 'DRV'}</span>
              <div className="mobile-cooldown-track"><div className="surge" style={{ width: `${hud.overdriveActive > 0 ? 100 : hud.overdriveCharge * 100}%` }} /></div>
            </div>
          </div>
          {hud.boss && (
            <div className="mobile-boss-health">
              <div className="mobile-boss-name">
                <span>{hud.boss.name}</span>
                <span>{hud.boss.phase >= 3 ? 'FINAL FORM' : hud.boss.phase === 2 ? 'ENRAGED' : hud.boss.title}</span>
              </div>
              <div className="mobile-boss-track"><div style={{ width: `${Math.max(0, Math.min(100, (hud.boss.hp / hud.boss.maxHp) * 100))}%` }} /></div>
            </div>
          )}
          {hud.weapons.length > 0 && (
            <div className="mobile-weapon-strip">
              {hud.weapons.map((w) => (
                <div key={w.id} className="mobile-weapon-slot" title={w.name}>
                  <div className="mobile-weapon-icon" style={{ borderColor: w.evolved ? '#d9a441' : 'rgba(255,255,255,.2)', color: w.color }}>
                    <WeaponArtwork id={w.evolved || w.id} className="h-full w-full object-cover" />
                    <div style={{ height: `${w.cooldownRatio * 100}%` }} />
                  </div>
                  <span>{w.evolved ? 'MAX' : w.level}</span>
                </div>
              ))}
            </div>
          )}
          {(hud.activeBuff || hud.activeArtifacts.length > 0) && (
            <div className="mobile-buff-strip">
              {hud.activeBuff && <span>{hud.activeBuff.label} · {hud.activeBuff.remaining}s</span>}
              {hud.activeArtifacts.slice(0, 2).map((a) => <span key={a.id} style={{ color: a.color }}>{a.label} · {a.remaining}s</span>)}
            </div>
          )}
        </div>
        {showMinimap && hud.minimap && (
          <div className="mobile-map-popover pointer-events-auto">
            <div className="mobile-map-heading"><span>ARENA MAP</span><button onClick={() => setShowMinimap(false)} aria-label="Close map">×</button></div>
            <MinimapCanvas data={hud.minimap} />
            <div className="mobile-map-legend"><span>● {hud.enemyCount} enemies</span><span>■ {hud.minimap.chests.length} chests</span></div>
          </div>
        )}
        {hud.banner && (
          <div className="mobile-event-banner pointer-events-none">
            <strong style={{ color: hud.banner.accent }}>{hud.banner.title}</strong>
            <span>{hud.banner.subtitle}</span>
          </div>
        )}
        {hud.tutorial && hud.phase === 'playing' && (
          <div className="mobile-tutorial-card pointer-events-auto">
            <div><strong>{hud.tutorial.title}</strong><button onClick={onSkipTutorial}>Skip</button></div>
            <p>{hud.tutorial.description}</p>
            <div className="mobile-tutorial-track"><div style={{ width: `${Math.min(100, hud.tutorial.progress / Math.max(1, hud.tutorial.target) * 100)}%` }} /></div>
          </div>
        )}
      </div>
      <div className="desktop-game-hud">
      {/* Subtle screen flash overlay for level-ups, evolutions, bosses, heavy hits */}
      {hud.flash && (
        <div
          key={`flash-${hud.flash.id}`}
          style={{ backgroundColor: hud.flash.color }}
          className="animate-flash pointer-events-none fixed inset-0"
        />
      )}

      {/* Floating Damage Numbers Layer */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {hud.damageNumbers.map((d) => (
          <div
            key={d.id}
            style={{
              left: `${d.x}px`,
              top: `${d.y}px`,
              color: d.heal ? '#4ade80' : d.color ? d.color : d.crit ? '#d9a441' : '#ffffff',
            }}
            className={`animate-dmg font-display px-text-stroke-sm absolute font-bold ${
              d.crit ? 'text-lg' : 'text-sm'
            }`}
          >
            {d.text}
            {d.crit ? '!' : ''}
          </div>
        ))}
      </div>

      {/* World-projected Labels: Chest Prices, Charge Shrines & Portal */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {hud.worldLabels.map((lbl) => (
          <div
            key={lbl.id}
            style={{
              left: `${lbl.x}px`,
              top: `${lbl.y}px`,
              transform: 'translate(-50%, -100%)',
              borderColor:
                lbl.kind === 'chest'
                  ? lbl.affordable
                    ? '#d9a441'
                    : '#f87171'
                  : lbl.color,
            }}
            className="absolute flex flex-col items-center gap-0.5 border-2 bg-[#120a0c]/92 px-2 py-0.5 text-center shadow-[0_3px_0_rgba(0,0,0,0.75)]"
          >
            <span
              className={`font-display px-text-stroke-sm text-[11px] font-bold tracking-wide ${
                lbl.kind === 'portal' ? 'uppercase' : ''
              }`}
              style={{ color: lbl.color }}
            >
              {lbl.text}
            </span>
            {lbl.subtext && (
              <span className="text-[10px] font-bold text-white/90">{lbl.subtext}</span>
            )}
            {lbl.kind === 'shrine' && (lbl.progress ?? 0) > 0.005 && (
              <div className="h-2 w-16 border border-[#120a0c] bg-[#1e293b]">
                <div
                  className="h-full bg-[#d4625a]"
                  style={{ width: `${Math.min(100, (lbl.progress ?? 0) * 100)}%` }}
                />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Off-screen Directional Indicators for Chests, Shrines, Portal, Boss */}
      {hud.indicators.map((ind) => {
        const cx = 50 + Math.cos(ind.angle) * 41;
        const cy = 50 + Math.sin(ind.angle) * 38;
        const deg = (ind.angle * 180) / Math.PI;
        return (
          <div
            key={ind.id}
            style={{
              left: `${cx}%`,
              top: `${cy}%`,
              transform: 'translate(-50%, -50%)',
              color: ind.color,
            }}
            className="absolute flex flex-col items-center gap-0.5 text-[11px] font-bold"
          >
            <div
              style={{
                borderLeftColor: ind.color,
                transform: `rotate(${deg}deg)`,
              }}
              className="h-0 w-0 border-y-[6px] border-l-[11px] border-y-transparent"
            />
            <span className="font-mono-num px-text-stroke-sm">
              {ind.kind === 'boss'
                ? 'Boss'
                : ind.kind === 'chest'
                ? 'Chest'
                : ind.kind === 'portal'
                ? 'Portal'
                : ind.kind === 'artifact'
                ? 'Artifact'
                : 'Shrine'}{' '}
              {ind.dist}m
            </span>
          </div>
        );
      })}

      {/* Full-width chunky cyan XP bar along top edge */}
      <div className="fixed top-0 right-0 left-0 h-3 border-b-2 border-[#120a0c] bg-[#120a0c]">
        <div
          className="h-full bg-[#d4625a] shadow-[inset_0_2px_0_#7dd3fc] transition-[width] duration-150 ease-out"
          style={{ width: `${xpPct}%` }}
        />
      </div>

      {/* Top Left: Compact Stat Strip + Chunky Red HP Bar + Weapon Squares + Checklist */}
      <div className="mobile-hud-left fixed top-4 left-3 flex max-w-[290px] flex-col gap-1.5 sm:left-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm font-bold text-white">
          <span className="font-mono-num px-text-stroke-sm">{formatTime(hud.timer)}</span>
          <span className="font-mono-num px-text-stroke-sm text-[#d9a441]">{hud.coinsEarned}g</span>
          <span className="font-mono-num px-text-stroke-sm text-[#f4f2ec]">{hud.kills} kills</span>
        </div>

        {/* Blue Shield bar above the HP bar — shrinks on hit and disappears at 0 */}
        {hud.shield > 0 && (
          <div className="relative h-4 w-[210px] border-[3px] border-[#120a0c] bg-[#0f172a] shadow-[0_2px_0_rgba(0,0,0,0.55)]">
            <div
              className="h-full bg-[#38bdf8] shadow-[inset_0_2px_0_#bae6fd] transition-[width] duration-100 ease-out"
              style={{ width: `${shieldPct}%` }}
            />
            <div className="font-mono-num px-text-stroke-sm absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white">
              {hud.shield}
            </div>
          </div>
        )}

        {/* Thick beveled Red HP bar with centered white outlined numbers */}
        <div className="relative h-6 w-[210px] border-[3px] border-[#120a0c] bg-[#1b1114] shadow-[0_3px_0_rgba(0,0,0,0.55)]">
          <div
            className="h-full bg-[#dc2626] shadow-[inset_0_2px_0_#f87171] transition-[width] duration-100 ease-out"
            style={{ width: `${hpPct}%` }}
          />
          <div className="font-mono-num px-text-stroke-sm absolute inset-0 flex items-center justify-center text-xs font-bold text-white">
            {hud.hp}/{hud.maxHp}
          </div>
        </div>

        {/* Compact Jump & Surge bars */}
        <div className="flex w-[210px] items-center gap-2 text-[10px] font-bold">
          <div className="flex flex-1 items-center gap-1">
            <span className="px-text-stroke-sm text-white/90">JMP</span>
            <div className="h-2 flex-1 border-2 border-[#120a0c] bg-[#1b1114]">
              <div
                className={`h-full ${dashReady ? 'bg-[#f7cf6c]' : 'bg-[#94a3b8]'}`}
                style={{ width: `${hud.dashReadyRatio * 100}%` }}
              />
            </div>
          </div>
          <div className="flex flex-1 items-center gap-1">
            <span className={`px-text-stroke-sm ${hud.overdriveActive > 0 ? 'text-[#d9a441]' : 'text-[#c98a2e]'}`}>
              {hud.overdriveActive > 0 ? `${hud.overdriveActive}s` : 'DRV'}
            </span>
            <div className="h-2 flex-1 border-2 border-[#120a0c] bg-[#1b1114]">
              <div
                className={`h-full ${hud.overdriveActive > 0 ? 'bg-[#d9a441]' : 'bg-[#f59e0b]'}`}
                style={{
                  width: `${hud.overdriveActive > 0 ? 100 : hud.overdriveCharge * 100}%`,
                }}
              />
            </div>
          </div>
        </div>

        {/* Square beveled Weapons Strip with LVL label below */}
        <div className="mt-0.5 flex flex-wrap gap-1.5">
          {hud.weapons.map((w) => (
            <div key={w.id} className="flex flex-col items-center">
              <div
                title={w.name}
                className="px-panel-soft relative flex h-11 w-11 items-center justify-center overflow-hidden"
                style={{
                  borderColor: w.evolved ? '#d9a441' : '#120a0c',
                  color: w.color,
                }}
              >
                <WeaponArtwork id={w.evolved || w.id} className="h-full w-full object-cover" />
                <div
                  className="pointer-events-none absolute right-0 bottom-0 left-0 bg-black/55"
                  style={{ height: `${w.cooldownRatio * 100}%` }}
                />
              </div>
              <span className="px-text-stroke-sm font-display -mt-1 text-[9px] font-bold text-white">
                {w.evolved ? 'MAX' : `LVL ${w.level}`}
              </span>
            </div>
          ))}
        </div>

        {/* Compact Stage Objective Checklist (matching Megabonk HUD) */}
        <div className="mobile-objective px-panel-soft mt-0.5 flex w-fit flex-col gap-1 px-2.5 py-1.5 text-[11px] font-bold">
          <div className={`flex items-center gap-1.5 ${hud.finalSwarm ? 'text-[#86efac]' : 'text-white'}`}>
            <span className="inline-flex h-3.5 w-3.5 items-center justify-center border-2 border-white/80 bg-[#120a0c] text-[10px]">
              {hud.finalSwarm ? '✓' : ''}
            </span>
            <span className="px-text-stroke-sm">Defeat the Boss</span>
          </div>
          {hud.finalSwarm && (
            <div className="flex items-center gap-1.5 text-[#7dd3fc]">
              <span className="inline-flex h-3.5 w-3.5 items-center justify-center border-2 border-[#7dd3fc] bg-[#120a0c] text-[10px]" />
              <span className="px-text-stroke-sm">Portal → {hud.finalSwarm.nextMapName}</span>
            </div>
          )}
        </div>

        {/* Weapon Family Set Synergy Badges */}
        {hud.activeSynergies.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {hud.activeSynergies.slice(0, 4).map((s) => (
              <div
                key={s.id}
                title={`${s.label} (${s.count}/${s.target}): ${s.bonus}`}
                style={{
                  borderColor: s.active ? s.color : '#120a0c',
                  color: s.active ? s.color : 'rgba(255,255,255,0.72)',
                }}
                className="border-2 bg-[#1b1114]/92 px-1.5 py-0.5 text-[10px] font-bold"
              >
                {s.label} {s.count}/{s.target}
              </div>
            ))}
          </div>
        )}

        {/* Active Timed Artifact Buffs */}
        {hud.activeArtifacts.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {hud.activeArtifacts.map((a) => (
              <div
                key={a.id}
                style={{ borderColor: a.color, color: a.color }}
                className="border-2 bg-[#1b1114]/92 px-2 py-0.5 text-[10px] font-bold"
              >
                {a.label} · <span className="font-mono-num">{a.remaining}s</span>
              </div>
            ))}
          </div>
        )}

        {hud.activeBuff && (
          <div className="w-fit border-2 border-[#d9a441] bg-[#1b1114]/92 px-2.5 py-0.5 text-[11px] font-bold text-[#d9a441]">
            {hud.activeBuff.label} · {hud.activeBuff.remaining}s
          </div>
        )}

        {hud.killStreak >= 5 && (() => {
          const tier =
            hud.killStreak >= 35
              ? { label: 'GODLIKE', color: '#f0abfc' }
              : hud.killStreak >= 20
                ? { label: 'UNSTOPPABLE', color: '#d9a441' }
                : hud.killStreak >= 10
                  ? { label: 'RAMPAGE', color: '#fb923c' }
                  : { label: 'HOT STREAK', color: '#d4625a' };
          return (
            <div
              key={tier.label}
              className="streak-pop flex w-fit items-center gap-2 border-2 bg-[#1b1114]/94 px-2.5 py-1 font-display text-xs font-bold"
              style={{ borderColor: tier.color, color: tier.color }}
              aria-live="polite"
            >
              <span className="font-mono-num text-sm">{hud.killStreak}</span>
              <span>{tier.label}</span>
            </div>
          );
        })()}
      </div>

      {/* Top Center: Stage Timer & Wide Red Boss HP Bar */}
      <div className="mobile-hud-center fixed top-4 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
        <div className="flex items-center gap-2 text-base font-bold text-white">
          <span className="font-display px-text-stroke-sm text-xs text-[#7dd3fc]">S{hud.stage}</span>
          <span className="font-mono-num px-text-stroke text-lg">{formatTime(hud.timer)}</span>
          {hud.targetTime !== null && (
            <span className="font-mono-num px-text-stroke-sm text-xs text-white/75">
              / {formatTime(hud.targetTime)}
            </span>
          )}
        </div>

        {hud.finalSwarm && (
          <div className="flex items-center gap-2 border-2 border-[#120a0c] bg-[#991b1b] px-3 py-1 font-display text-xs font-bold text-white shadow-[0_3px_0_rgba(0,0,0,0.65)]">
            <span className="px-text-stroke-sm uppercase text-[#d9a441]">
              Final Swarm · T{hud.finalSwarm.tier}
            </span>
          </div>
        )}

        {hud.tutorial && hud.phase === 'playing' && (
          <div className="px-panel pointer-events-auto flex w-[min(260px,70vw)] origin-top scale-90 flex-col gap-1 px-2.5 py-1.5 opacity-90">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="border border-[#120a0c] bg-[#2f7db8] px-1.5 py-0.5 font-display text-[10px] font-bold text-white">
                  {hud.tutorial.step}/{hud.tutorial.totalSteps}
                </span>
                {hud.tutorial.actionKey && (
                  <span className="font-mono-num border border-[#120a0c] bg-[#363c44] px-1.5 py-0.5 text-[10px] font-bold text-[#d9a441]">
                    {hud.tutorial.actionKey}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onSkipTutorial}
                className="text-[11px] font-bold text-white/65 transition hover:text-white"
              >
                Skip
              </button>
            </div>
            <div className="font-display px-text-stroke-sm text-xs font-bold text-white">
              {hud.tutorial.title}
            </div>
            <div className="text-[11px] leading-snug text-white/85">{hud.tutorial.description}</div>
            <div className="mt-0.5 h-2 w-full border-2 border-[#120a0c] bg-[#0f1419]">
              <div
                className="h-full bg-[#d4625a] transition-[width] duration-150"
                style={{
                  width: `${Math.min(100, (hud.tutorial.progress / Math.max(1, hud.tutorial.target)) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {hud.boss && (
          <div className="flex w-[min(440px,82vw)] flex-col items-center gap-1">
            <div className="flex items-baseline gap-2">
              <span className="font-display px-text-stroke text-base font-bold text-white">
                {hud.boss.name}
              </span>
              <span className="px-text-stroke-sm text-xs font-bold text-[#fca5a5]">
                {hud.boss.phase === 2 ? 'Enraged' : hud.boss.title}
              </span>
            </div>
            <div className="relative h-5 w-full border-[3px] border-[#120a0c] bg-[#1b1114] shadow-[0_3px_0_rgba(0,0,0,0.65)]">
              <div
                className="h-full bg-[#ef4444] shadow-[inset_0_2px_0_#fca5a5] transition-[width] duration-100 ease-out"
                style={{ width: `${Math.max(0, Math.min(100, (hud.boss.hp / hud.boss.maxHp) * 100))}%` }}
              />
              <span className="font-mono-num px-text-stroke-sm absolute inset-0 flex items-center justify-center text-[11px] font-bold text-white">
                {hud.boss.hp} / {hud.boss.maxHp}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Top Right: Bold LVL Readout + Buttons + Circular N/E/S/W Minimap */}
      <div className="mobile-hud-right pointer-events-auto fixed top-4 right-3 flex flex-col items-end gap-2 sm:right-4">
        <div className="flex items-center gap-2">
          <div className="font-display px-text-stroke mr-1 text-lg font-bold text-white">
            LVL {hud.level}
          </div>
          <button
            onClick={() => setShowMinimap((v) => !v)}
            aria-label={showMinimap ? 'Hide minimap' : 'Show minimap'}
            title={showMinimap ? 'Hide Map' : 'Show Map'}
            className="px-btn flex h-9 w-9 items-center justify-center"
          >
            <MapIcon className="h-4 w-4" style={{ color: showMinimap ? '#d9a441' : '#cbd5e1' }} />
          </button>
          <button
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            className="px-btn flex h-9 w-9 items-center justify-center"
          >
            {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            onClick={onFullscreen}
            aria-label="Toggle fullscreen"
            className="px-btn hidden h-9 w-9 items-center justify-center sm:flex"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
          <button
            onClick={onPause}
            aria-label="Pause game"
            className="px-btn flex h-9 w-9 items-center justify-center"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>

        {showMinimap && hud.minimap && (
          <div className="mt-1 flex flex-col items-center gap-1.5 pr-1">
            <div className="mobile-minimap"><MinimapCanvas data={hud.minimap} /></div>
            <div className="flex items-center gap-3 text-[10px] font-bold text-white">
              <span className="px-text-stroke-sm flex items-center gap-1">
                <span className="inline-block h-2 w-2 border border-[#120a0c] bg-[#f87171]" />
                {hud.enemyCount}
              </span>
              <span className="px-text-stroke-sm flex items-center gap-1 text-[#d9a441]">
                <span className="inline-block h-2 w-2 border border-[#120a0c] bg-[#c98a2e]" />
                {hud.minimap.chests.length}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Event / Boss / Evolution Banner */}
      {hud.banner && (
        <div
          key={`banner-${hud.banner.id}`}
          className="animate-banner px-panel fixed top-28 left-1/2 px-6 py-3 text-center"
        >
          <div className="font-display px-text-stroke-sm text-xl font-bold uppercase tracking-wide" style={{ color: hud.banner.accent }}>
            {hud.banner.title}
          </div>
          <div className="mt-0.5 text-xs font-bold text-white/90">{hud.banner.subtitle}</div>
        </div>
      )}

      {/* Subtle Bottom Desktop Key Hint */}
      <div className="px-text-stroke-sm fixed bottom-3 left-1/2 hidden -translate-x-1/2 items-center gap-3 text-xs font-bold text-white/90 md:flex">
        <span>W/S Move</span>
        <span>·</span>
        <span>A/D Turn</span>
        <span>·</span>
        <span>Space Jump</span>
        <span>·</span>
        <span>Esc Pause</span>
      </div>
      </div>
    </div>
  );
}
