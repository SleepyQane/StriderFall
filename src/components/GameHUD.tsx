import { useEffect, useRef, useState } from 'react';
import { Map as MapIcon, Maximize2, Pause, Volume2, VolumeX } from 'lucide-react';
import { getArenaRadiusAtAngle, HudSnapshot, MinimapData, PLAY_RADIUS } from '../game/types';
import { formatTime, WeaponIcon } from './GameIcons';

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
    ctx.fillStyle = '#fbbf24';
    for (let i = 0; i < data.chests.length; i++) {
      const c = data.chests[i];
      ctx.fillRect(half + c.x * scale - 2.5, half + c.z * scale - 2.5, 5, 5);
    }

    // Shrines (cyan diamonds)
    ctx.fillStyle = '#38bdf8';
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
        ctx.strokeStyle = '#fde047';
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
    <canvas
      ref={canvasRef}
      width={148}
      height={148}
      className="h-[132px] w-[132px] rounded-xl sm:h-[148px] sm:w-[148px]"
    />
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
              color: d.heal ? '#4ade80' : d.color ? d.color : d.crit ? '#fbbf24' : '#f8fafc',
              textShadow: '0 2px 6px rgba(0,0,0,0.85)',
            }}
            className={`animate-dmg font-mono-num absolute font-bold ${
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
                    ? 'rgba(251,191,36,0.72)'
                    : 'rgba(248,113,113,0.72)'
                  : `${lbl.color}88`,
            }}
            className="absolute flex flex-col items-center gap-0.5 rounded-md border bg-[#09080c]/90 px-2 py-0.5 text-center shadow-lg"
          >
            <span
              className={`font-mono-num text-[11px] font-bold tracking-wide ${
                lbl.kind === 'portal' ? 'uppercase' : ''
              }`}
              style={{ color: lbl.color }}
            >
              {lbl.text}
            </span>
            {lbl.subtext && (
              <span className="text-[10px] font-semibold text-white/80">{lbl.subtext}</span>
            )}
            {lbl.kind === 'shrine' && (lbl.progress ?? 0) > 0.005 && (
              <div className="h-1 w-16 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full bg-[#7dd3fc]"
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
            className="absolute flex flex-col items-center gap-0.5 text-[11px] font-semibold"
          >
            <div
              style={{
                borderLeftColor: ind.color,
                transform: `rotate(${deg}deg)`,
              }}
              className="h-0 w-0 border-y-[6px] border-l-[11px] border-y-transparent"
            />
            <span className="font-mono-num drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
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

      {/* Full-width slim XP bar along top edge */}
      <div className="fixed top-0 right-0 left-0 h-1.5 bg-black/70">
        <div
          className="h-full bg-[#9bc2cf] transition-[width] duration-150 ease-out"
          style={{ width: `${xpPct}%` }}
        />
      </div>

      {/* Top Left: Level, Health, Shield & Weapons */}
      <div className="fixed top-4 left-4 flex max-w-[340px] flex-col gap-2">
        <div className="flex items-center gap-3 rounded-xl border border-[#d8b468]/20 bg-[#09080c]/90 px-3.5 py-2.5">
          <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border border-[#d8b468]/30 bg-[#d8b468]/12 text-[#d8b468]">
            <span className="text-[9px] font-semibold uppercase leading-none opacity-80">Lv</span>
            <span className="font-mono-num text-base font-bold leading-tight">{hud.level}</span>
          </div>

          <div className="flex min-w-[160px] flex-1 flex-col gap-1.5">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-semibold text-white/90">Health</span>
              <span className="font-mono-num text-white/80">
                {hud.hp} / {hud.maxHp}
                {hud.shield > 0 ? ` (+${hud.shield})` : ''}
              </span>
            </div>
            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-white/12">
              <div
                className="h-full bg-[#ef4444] transition-[width] duration-100 ease-out"
                style={{ width: `${hpPct}%` }}
              />
              {shieldPct > 0 && (
                <div
                  className="absolute top-0 bottom-0 left-0 bg-[#67e8f9]/75 transition-[width] duration-100 ease-out"
                  style={{ width: `${shieldPct}%` }}
                />
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-white/60">
              <span>Jump</span>
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/12">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    dashReady ? 'bg-[#d8b468]' : 'bg-[#94a3b8]'
                  }`}
                  style={{ width: `${hud.dashReadyRatio * 100}%` }}
                />
              </div>
              <span className="font-mono-num text-white/75">{dashReady ? 'Space' : '...'}</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-white/60">
              <span className={hud.overdriveActive > 0 ? 'font-bold text-[#fbbf24]' : ''}>
                {hud.overdriveActive > 0 ? 'Surge!' : 'Drive'}
              </span>
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/12">
                <div
                  className={`h-full transition-[width] duration-100 ${
                    hud.overdriveActive > 0 ? 'bg-[#fbbf24]' : 'bg-[#f59e0b]/75'
                  }`}
                  style={{
                    width: `${hud.overdriveActive > 0 ? 100 : hud.overdriveCharge * 100}%`,
                  }}
                />
              </div>
              <span className="font-mono-num text-[#fbbf24]/90">
                {hud.overdriveActive > 0
                  ? `${hud.overdriveActive}s`
                  : `${Math.round(hud.overdriveCharge * 100)}%`}
              </span>
            </div>
          </div>
        </div>

        {/* Weapons Strip */}
        <div className="flex flex-wrap gap-1.5">
          {hud.weapons.map((w) => (
            <div
              key={w.id}
              title={w.name}
              className="relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-lg border bg-[#09080c]/90"
              style={{ borderColor: w.evolved ? '#d8b468' : 'rgba(235,231,223,0.14)', color: w.color }}
            >
              <WeaponIcon id={w.id} className="h-5 w-5" />
              <div
                className="pointer-events-none absolute right-0 bottom-0 left-0 bg-black/55"
                style={{ height: `${w.cooldownRatio * 100}%` }}
              />
              <span className="font-mono-num absolute right-0.5 bottom-0 text-[10px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
                {w.evolved ? '★' : w.level}
              </span>
            </div>
          ))}
        </div>

        {/* Weapon Family Set Synergy Badges */}
        {hud.activeSynergies.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {hud.activeSynergies.slice(0, 4).map((s) => (
              <div
                key={s.id}
                title={`${s.label} (${s.count}/${s.target}): ${s.bonus}`}
                style={{
                  borderColor: s.active ? s.color : 'rgba(255,255,255,0.14)',
                  color: s.active ? s.color : 'rgba(255,255,255,0.58)',
                }}
                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                  s.active ? 'bg-[#0e171f]/92 shadow-sm' : 'bg-[#0b1117]/75'
                }`}
              >
                {s.label} {s.count}/{s.target}
              </div>
            ))}
          </div>
        )}

        {/* Active Timed Artifact Buffs */}
        {hud.activeArtifacts.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {hud.activeArtifacts.map((a) => (
              <div
                key={a.id}
                style={{ borderColor: `${a.color}70`, color: a.color }}
                className="rounded-lg border bg-[#0d1418]/90 px-2.5 py-0.5 text-[11px] font-bold"
              >
                {a.label} · <span className="font-mono-num">{a.remaining}s</span>
              </div>
            ))}
          </div>
        )}

        {hud.activeBuff && (
          <div className="w-fit rounded-lg border border-[#fbbf24]/35 bg-[#0d1418]/85 px-3 py-1 text-xs font-semibold text-[#fbbf24]">
            {hud.activeBuff.label} · {hud.activeBuff.remaining}s
          </div>
        )}

        {hud.killStreak >= 5 && (() => {
          const tier =
            hud.killStreak >= 35
              ? { label: 'GODLIKE', color: '#f0abfc' }
              : hud.killStreak >= 20
                ? { label: 'UNSTOPPABLE', color: '#fbbf24' }
                : hud.killStreak >= 10
                  ? { label: 'RAMPAGE', color: '#fb923c' }
                  : { label: 'HOT STREAK', color: '#38bdf8' };
          return (
            <div
              key={tier.label}
              className="streak-pop flex w-fit items-center gap-2 rounded-lg border bg-[#0d1418]/90 px-3 py-1.5 text-xs font-black tracking-wider shadow-[0_4px_22px_rgba(0,0,0,0.4)]"
              style={{ borderColor: `${tier.color}70`, color: tier.color, boxShadow: `0 0 18px ${tier.color}22` }}
              aria-live="polite"
            >
              <span className="font-mono-num text-base">{hud.killStreak}</span>
              <span>{tier.label}</span>
            </div>
          );
        })()}
      </div>

      {/* Top Center: Timer & Boss Bar */}
      <div className="fixed top-4 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
        <div className="flex items-center gap-3.5 rounded-xl border border-[#d8b468]/18 bg-[#09080c]/90 px-4 py-2 text-sm">
          <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#7dd3fc]">
            S{hud.stage}
          </span>
          <span className="text-[#ebe7df]/25">·</span>
          <span className="font-mono-num text-lg font-bold tracking-tight text-[#ebe7df]">
            {formatTime(hud.timer)}
          </span>
          {hud.targetTime !== null && (
            <>
              <span className="text-[#ebe7df]/25">/</span>
              <span className="font-mono-num text-xs text-[#ebe7df]/58">{formatTime(hud.targetTime)}</span>
            </>
          )}
          <span className="text-[#ebe7df]/25">·</span>
          <span className="font-mono-num text-xs font-semibold text-[#ebe7df]/85">
            {hud.kills} Kills
          </span>
          <span className="text-[#ebe7df]/25">·</span>
          <span className="font-mono-num text-xs font-semibold text-[#d8b468]">
            {hud.coinsEarned} Gold
          </span>
        </div>

        {hud.finalSwarm && (
          <div className="flex items-center gap-2 rounded-lg border border-[#f43f5e]/60 bg-[#2a0c14]/92 px-3.5 py-1 text-xs font-bold text-[#fda4af]">
            <span className="uppercase tracking-wider text-[#f43f5e]">Final Swarm · Tier {hud.finalSwarm.tier}</span>
            <span className="text-white/35">|</span>
            <span className="text-white/85">Portal → {hud.finalSwarm.nextMapName}</span>
          </div>
        )}

        {hud.tutorial && hud.phase === 'playing' && (
          <div className="pointer-events-auto flex w-[min(360px,84vw)] flex-col gap-1.5 rounded-xl border border-[#38bdf8]/45 bg-[#0b151e]/92 px-4 py-2.5 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="rounded bg-[#38bdf8]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#7dd3fc]">
                  Step {hud.tutorial.step}/{hud.tutorial.totalSteps}
                </span>
                {hud.tutorial.actionKey && (
                  <span className="font-mono-num rounded border border-white/20 bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {hud.tutorial.actionKey}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onSkipTutorial}
                className="text-[11px] font-semibold text-white/50 transition hover:text-white"
              >
                Skip
              </button>
            </div>
            <div className="font-display text-sm font-bold text-white">{hud.tutorial.title}</div>
            <div className="text-[11px] leading-snug text-white/75">{hud.tutorial.description}</div>
            <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-white/12">
              <div
                className="h-full bg-[#38bdf8] transition-[width] duration-150"
                style={{
                  width: `${Math.min(100, (hud.tutorial.progress / Math.max(1, hud.tutorial.target)) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {hud.boss && (
          <div className="w-[min(420px,82vw)] rounded-xl border border-[#f43f5e]/45 bg-[#120b0f]/90 px-4 py-2.5">
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <div className="truncate">
                <span className="font-display text-sm font-bold text-white">{hud.boss.name}</span>
                <span className="ml-2 text-xs text-[#fda4af]">
                  {hud.boss.phase === 2 ? 'Enraged' : hud.boss.title}
                </span>
              </div>
              <span className="font-mono-num shrink-0 text-xs font-bold text-white/90">
                {hud.boss.hp} / {hud.boss.maxHp}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-white/12">
              <div
                className="h-full bg-[#f43f5e] transition-[width] duration-100 ease-out"
                style={{ width: `${Math.max(0, Math.min(100, (hud.boss.hp / hud.boss.maxHp) * 100))}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Top Right: Controls + Toggleable Minimap */}
      <div className="pointer-events-auto fixed top-4 right-4 flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowMinimap((v) => !v)}
            aria-label={showMinimap ? 'Hide minimap' : 'Show minimap'}
            title={showMinimap ? 'Hide Map' : 'Show Map'}
            className={`flex h-10 w-10 items-center justify-center rounded-lg border transition ${
              showMinimap
                ? 'border-[#d8b468]/45 bg-[#121016]/92 text-[#d8b468]'
                : 'border-white/12 bg-[#09080c]/90 text-white/75 hover:border-white/30 hover:text-white'
            }`}
          >
            <MapIcon className="h-4 w-4" />
          </button>
          <button
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/12 bg-[#09080c]/90 text-white/85 transition hover:border-white/30 hover:text-white"
          >
            {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            onClick={onFullscreen}
            aria-label="Toggle fullscreen"
            className="hidden h-10 w-10 items-center justify-center rounded-lg border border-white/12 bg-[#09080c]/90 text-white/85 transition hover:border-white/30 hover:text-white sm:flex"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
          <button
            onClick={onPause}
            aria-label="Pause game"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/12 bg-[#09080c]/90 text-white/85 transition hover:border-white/30 hover:text-white"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>

        {showMinimap && hud.minimap && (
          <div className="overflow-hidden rounded-xl border border-[#d8b468]/20 bg-[#070609]/92 p-1 shadow-xl">
            <MinimapCanvas data={hud.minimap} />
            <div className="flex items-center justify-between px-1.5 pb-0.5 text-[10px] font-semibold text-white/60">
              <span className="flex items-center gap-1">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#f87171]" />
                {hud.enemyCount}
              </span>
              {hud.boss && (
                <span className="font-bold text-[#f43f5e]">BOSS</span>
              )}
              <span className="flex items-center gap-1">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#fbbf24]" />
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
          className="animate-banner fixed top-28 left-1/2 rounded-xl border border-[#d8b468]/25 bg-[#09080c]/94 px-6 py-3 text-center"
        >
          <div className="font-display text-xl font-bold tracking-tight" style={{ color: hud.banner.accent }}>
            {hud.banner.title}
          </div>
          <div className="text-xs font-medium text-white/75">{hud.banner.subtitle}</div>
        </div>
      )}

      {/* Subtle Bottom Desktop Key Hint */}
      <div className="fixed bottom-4 left-1/2 hidden -translate-x-1/2 items-center gap-3 text-xs text-white/55 md:flex">
        <span>W/S move</span>
        <span>·</span>
        <span>A/D turn</span>
        <span>·</span>
        <span>Space jump</span>
        <span>·</span>
        <span>Esc pause</span>
      </div>
    </div>
  );
}
