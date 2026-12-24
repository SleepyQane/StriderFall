import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Play, Volume2, VolumeX } from 'lucide-react';
import { GameHUD } from './components/GameHUD';
import {
  Award,
  BarChart3,
  BestiaryPanel,
  BookOpen,
  HelpCircle,
  HowToPlayPanel,
  LoadoutPanel,
  MenuPanel,
  PauseModal,
  RunSummaryModal,
  SettingsIcon,
  SettingsPanel,
  ShoppingBag,
  StatsPanel,
  UpgradesPanel,
  AchievementsPanel,
} from './components/SubScreens';
import { LevelUpModal } from './components/LevelUpModal';
import { MobileControls } from './components/MobileControls';
import { RunSetupScreen, SetupStep } from './components/RunSetupScreen';
import { Coins } from './components/GameIcons';
import { sound } from './game/audio';
import { cgLoadingStart, cgLoadingStop, cgRequestRewardedAd, initCrazyGames } from './game/crazygames';
import { CHARACTERS, getModeUnlockStatus, MAPS, MODE_INFO } from './game/data';
import { StriderfallEngine } from './game/engine';
import { loadSave, persistSave, resetSave } from './game/save';
import { GameModeId, HudSnapshot, SaveData } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<StriderfallEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [menuPanel, setMenuPanel] = useState<MenuPanel>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [pauseSettingsOpen, setPauseSettingsOpen] = useState(false);

  const isTouchDevice = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }, []);

  const showMobileControls =
    hud?.phase === 'playing' &&
    (save.settings.mobileControls === 'on' ||
      (save.settings.mobileControls === 'auto' && isTouchDevice));

  const handleSaveUpdate = useCallback((next: SaveData) => {
    setSave(next);
    persistSave(next);
    engineRef.current?.updateSave(next);
  }, []);

  useEffect(() => {
    cgLoadingStart();
    void initCrazyGames().then(() => {
      cgLoadingStop();
    });

    const container = mountRef.current;
    if (!container) return;

    const initialSave = loadSave();
    const engine = new StriderfallEngine(
      container,
      initialSave,
      (snapshot) => {
        setHud(snapshot);
      },
      (updatedSave) => {
        setSave({ ...updatedSave });
        persistSave(updatedSave);
      }
    );
    engineRef.current = engine;
    cgLoadingStop();

    // Unlock Web Audio music & SFX reliably on user gestures, and give every UI button musical feedback
    const unlockAudio = () => {
      sound.unlock();
    };
    const handleGlobalClick = (e: MouseEvent) => {
      sound.unlock();
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button');
      if (!btn || btn.dataset.sfx === 'none') return;
      if (btn.disabled) {
        sound.playError();
        return;
      }
      const label = (btn.getAttribute('aria-label') || btn.textContent || '').trim().toLowerCase();
      if (
        label.includes('back') ||
        label.includes('close') ||
        label.includes('cancel') ||
        label.includes('main menu') ||
        label.includes('return')
      ) {
        sound.playBack();
      } else if (label.includes('start run') || label.includes('play again')) {
        sound.playStartRun();
      } else {
        sound.playSelect();
      }
    };
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    document.addEventListener('click', handleGlobalClick, true);

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      document.removeEventListener('click', handleGlobalClick, true);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleOpenSetup = () => {
    setMenuPanel(null);
    setShowSetup(true);
    engineRef.current?.setPreviewMode('hero');
  };

  const handleSetupStepChange = useCallback((step: SetupStep) => {
    engineRef.current?.setPreviewMode(step === 'character' ? 'hero' : 'biome');
  }, []);

  const handleCloseSetup = () => {
    setShowSetup(false);
    engineRef.current?.setPreviewMode('none');
  };

  const handlePlay = () => {
    setMenuPanel(null);
    setShowSetup(false);
    setPauseSettingsOpen(false);
    engineRef.current?.setPreviewMode('none');
    engineRef.current?.startRun();
  };

  const handleFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    } catch {
      // ignore fullscreen restrictions inside sandboxed iframes
    }
  };

  const handleRewardedDouble = async () => {
    let mutedByAd = false;
    const wasMuted = hud?.muted ?? false;
    const ok = await cgRequestRewardedAd(() => {
      if (!wasMuted) {
        mutedByAd = true;
        engineRef.current?.toggleMute();
      }
    });
    if (mutedByAd) {
      engineRef.current?.toggleMute();
    }
    if (ok) {
      engineRef.current?.claimRewardedDoubleCoins();
    }
  };

  const selectedChar = CHARACTERS[save.selectedCharacter];
  const selectedMap = MAPS[save.selectedMap];
  const selectedMode = MODE_INFO[save.selectedMode];

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0e1417]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {/* Main Menu Overlay (live 3D arena visible behind!) */}
      {hud?.phase === 'menu' && !menuPanel && !showSetup && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10">
          {/* Top Bar */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-4xl font-extrabold tracking-tight text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)] sm:text-6xl">
                Striderfall
              </h1>
              <p className="mt-1.5 max-w-md text-sm font-medium text-white/85 drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)] sm:text-base">
                {selectedChar.name} · {selectedMap.name} · {selectedMode.name}
              </p>
            </div>

            <div className="pointer-events-auto flex items-center gap-2.5">
              <button
                onClick={() => {
                  sound.unlock();
                  engineRef.current?.toggleMute();
                }}
                aria-label={hud?.muted ? 'Unmute music' : 'Mute music'}
                title={hud?.muted ? 'Unmute music' : 'Mute music'}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#0d1418]/85 text-white/85 transition hover:border-white/35 hover:text-white"
              >
                {hud?.muted ? <VolumeX className="h-4 w-4 text-white/55" /> : <Volume2 className="h-4 w-4 text-[#fbbf24]" />}
              </button>
              <div className="font-mono-num flex items-center gap-2 rounded-xl border border-white/15 bg-[#0d1418]/82 px-4 py-2 text-sm font-bold text-[#fbbf24]">
                <Coins className="h-4 w-4" />
                <span>{save.coins}</span>
              </div>
            </div>
          </div>

          {/* Bottom-Left Game Mode Selector + Primary Action + Navigation Dock */}
          <div className="pointer-events-auto flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-3">
              {/* Direct Main-Menu Game Mode Selector with Quest Locks */}
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'classic' as GameModeId, accent: '#fbbf24' },
                    { id: 'daily' as GameModeId, accent: '#2dd4bf' },
                    { id: 'endless' as GameModeId, accent: '#38bdf8' },
                    { id: 'boss_rush' as GameModeId, accent: '#f43f5e' },
                    { id: 'challenge' as GameModeId, accent: '#e879f9' },
                  ] as const
                ).map(({ id, accent }) => {
                  const status = getModeUnlockStatus(id, save.stats);
                  const active = save.selectedMode === id && status.unlocked;
                  return (
                    <button
                      key={id}
                      disabled={!status.unlocked}
                      title={
                        status.unlocked
                          ? MODE_INFO[id].description
                          : `Locked: ${status.quest.questDescription} (${status.progress}/${status.target})`
                      }
                      onClick={() => {
                        sound.unlock();
                        handleSaveUpdate({ ...save, selectedMode: id });
                      }}
                      style={{
                        borderColor: active ? accent : undefined,
                        boxShadow: active ? `0 0 18px ${accent}40` : undefined,
                        backgroundColor: active ? `${accent}24` : undefined,
                      }}
                      className={`flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition whitespace-nowrap shrink-0 ${
                        active
                          ? 'text-white'
                          : status.unlocked
                          ? 'border-white/15 bg-[#0b1117]/86 text-white/75 hover:border-white/35 hover:text-white'
                          : 'cursor-not-allowed border-white/10 bg-[#0b1117]/72 text-white/40'
                      }`}
                    >
                      {!status.unlocked && <Lock className="h-3 w-3 text-[#fbbf24]" />}
                      <span>{MODE_INFO[id].name.replace(' Mode', '').replace(' Survival', '')}</span>
                      {!status.unlocked && (
                        <span className="font-mono-num text-[10px] text-[#fbbf24]/85">
                          {status.progress}/{status.target}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => {
                  sound.unlock();
                  handleOpenSetup();
                }}
                className="flex h-14 w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-[#fbbf24] via-[#f59e0b] to-[#ea580c] px-10 font-display text-xl font-extrabold tracking-tight text-[#14110a] shadow-[0_12px_32px_rgba(245,158,11,0.38)] ring-1 ring-[#fde68a]/60 transition hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 sm:w-fit"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>Play</span>
              </button>

              <div className="flex flex-wrap items-center gap-2.5">
                {[
                  { id: 'upgrades' as const, label: 'Upgrades', icon: ShoppingBag, color: '#fbbf24', bg: 'rgba(251,191,36,0.16)', border: 'rgba(251,191,36,0.36)' },
                  { id: 'achievements' as const, label: 'Achievements', icon: Award, color: '#34d399', bg: 'rgba(52,211,153,0.16)', border: 'rgba(52,211,153,0.36)' },
                  { id: 'bestiary' as const, label: 'Bestiary', icon: BookOpen, color: '#c084fc', bg: 'rgba(192,132,252,0.16)', border: 'rgba(192,132,252,0.36)' },
                  { id: 'stats' as const, label: 'Stats', icon: BarChart3, color: '#38bdf8', bg: 'rgba(56,189,248,0.16)', border: 'rgba(56,189,248,0.36)' },
                  { id: 'howto' as const, label: 'How to Play', icon: HelpCircle, color: '#2dd4bf', bg: 'rgba(45,212,191,0.16)', border: 'rgba(45,212,191,0.36)' },
                  { id: 'settings' as const, label: 'Settings', icon: SettingsIcon, color: '#cbd5e1', bg: 'rgba(148,163,184,0.16)', border: 'rgba(148,163,184,0.32)' },
                ].map(({ id, label, icon: Icon, color, bg, border }) => (
                  <button
                    key={id}
                    onClick={() => setMenuPanel(id)}
                    style={{ borderColor: border }}
                    className="group flex h-11 items-center gap-2.5 rounded-xl border bg-[#0b1117]/90 pr-4 pl-1.5 text-xs font-bold text-white/92 shadow-lg transition hover:-translate-y-0.5 hover:bg-[#131e28] hover:text-white whitespace-nowrap shrink-0"
                  >
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg transition group-hover:scale-105"
                      style={{ backgroundColor: bg, color }}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="hidden text-right text-xs font-medium text-white/70 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] md:block">
              <div>WASD Move · Space Dash · Esc Pause</div>
              <div className="mt-0.5 text-white/50">Auto-attack enabled</div>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated 3-Step Pre-Run Setup Screens after pressing Play */}
      {hud?.phase === 'menu' && showSetup && (
        <RunSetupScreen
          save={save}
          onUpdate={handleSaveUpdate}
          onBack={handleCloseSetup}
          onStartRun={handlePlay}
          onStepChange={handleSetupStepChange}
        />
      )}

      {/* Menu Sub-panels */}
      {hud?.phase === 'menu' && menuPanel === 'loadout' && (
        <LoadoutPanel
          save={save}
          onUpdate={handleSaveUpdate}
          onClose={() => setMenuPanel(null)}
          onPlay={handlePlay}
        />
      )}
      {hud?.phase === 'menu' && menuPanel === 'upgrades' && (
        <UpgradesPanel
          save={save}
          onUpdate={handleSaveUpdate}
          onClose={() => setMenuPanel(null)}
        />
      )}
      {hud?.phase === 'menu' && menuPanel === 'achievements' && (
        <AchievementsPanel save={save} onClose={() => setMenuPanel(null)} />
      )}
      {hud?.phase === 'menu' && menuPanel === 'bestiary' && (
        <BestiaryPanel save={save} onClose={() => setMenuPanel(null)} />
      )}
      {hud?.phase === 'menu' && menuPanel === 'stats' && (
        <StatsPanel save={save} onClose={() => setMenuPanel(null)} />
      )}
      {hud?.phase === 'menu' && menuPanel === 'howto' && (
        <HowToPlayPanel
          onClose={() => setMenuPanel(null)}
          onReplayTutorial={() => {
            setMenuPanel(null);
            setShowSetup(false);
            engineRef.current?.setPreviewMode('none');
            engineRef.current?.replayTutorial();
          }}
        />
      )}
      {hud?.phase === 'menu' && menuPanel === 'settings' && (
        <SettingsPanel
          save={save}
          onUpdate={handleSaveUpdate}
          onReset={() => handleSaveUpdate(resetSave())}
          onClose={() => setMenuPanel(null)}
        />
      )}

      {/* In-Game HUD */}
      {hud && (hud.phase === 'playing' || hud.phase === 'paused' || hud.phase === 'levelup') && (
        <GameHUD
          hud={hud}
          onPause={() => engineRef.current?.pauseGame()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onFullscreen={handleFullscreen}
          onSkipTutorial={() => engineRef.current?.skipTutorial()}
        />
      )}

      {/* Touch Controls */}
      {showMobileControls && hud && (
        <MobileControls
          onMove={(dx, dz) => engineRef.current?.setTouchMove(dx, dz)}
          onDash={() => engineRef.current?.triggerDash()}
          dashReadyRatio={hud.dashReadyRatio}
        />
      )}

      {/* Level-Up Upgrade Selection */}
      {hud?.phase === 'levelup' && (
        <LevelUpModal
          level={hud.level}
          queueCount={hud.levelUpQueue}
          choices={hud.levelUpChoices}
          rerollsLeft={hud.rerollsLeft}
          banishesLeft={hud.banishesLeft}
          activeSynergies={hud.activeSynergies}
          onSelect={(id) => engineRef.current?.selectUpgrade(id)}
          onReroll={() => engineRef.current?.rerollUpgrades()}
          onBanish={(id) => engineRef.current?.banishUpgrade(id)}
        />
      )}

      {/* Pause Modal */}
      {hud?.phase === 'paused' && !pauseSettingsOpen && (
        <PauseModal
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={handlePlay}
          onMenu={() => engineRef.current?.returnToMenu()}
          onSettings={() => setPauseSettingsOpen(true)}
        />
      )}
      {hud?.phase === 'paused' && pauseSettingsOpen && (
        <SettingsPanel
          save={save}
          onUpdate={handleSaveUpdate}
          onReset={() => handleSaveUpdate(resetSave())}
          onClose={() => setPauseSettingsOpen(false)}
        />
      )}

      {/* Run Summary (Game Over / Victory) */}
      {hud && (hud.phase === 'gameover' || hud.phase === 'victory') && hud.runSummary && (
        <RunSummaryModal
          summary={hud.runSummary}
          onPlayAgain={handlePlay}
          onMenu={() => engineRef.current?.returnToMenu()}
          onRewardedDouble={() => void handleRewardedDouble()}
        />
      )}
    </div>
  );
}
