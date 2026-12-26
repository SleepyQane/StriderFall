import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Play, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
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
import { ShrineModal } from './components/ShrineModal';
import { MobileControls } from './components/MobileControls';
import { RunSetupScreen, SetupStep } from './components/RunSetupScreen';
import { Coins } from './components/GameIcons';
import { sound } from './game/audio';
import { cgLoadingStart, cgLoadingStop, cgRequestRewardedAd, initCrazyGames } from './game/crazygames';
import {
  CHARACTER_LIST,
  CHARACTERS,
  getDailyChallengeInfo,
  getModeUnlockStatus,
  getMutatorCoinBonus,
  MAPS,
  MODE_INFO,
  PERM_UPGRADES,
} from './game/data';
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
  const activeMutators = save.selectedMutators ?? [];
  const mutatorBonusPct = Math.round(getMutatorCoinBonus(activeMutators) * 100);
  const daily = getDailyChallengeInfo();
  const dailyDone = save.dailyCompletedDate === daily.dateKey;

  const canAffordUpgrade = useMemo(() => {
    return PERM_UPGRADES.some((u) => {
      const lv = save.permUpgrades[u.id] ?? 0;
      if (lv >= u.maxLevel) return false;
      const cost = u.baseCost + lv * u.costStep;
      return save.coins >= cost;
    });
  }, [save.coins, save.permUpgrades]);

  const nextGoal = useMemo(() => {
    const lockableModes: GameModeId[] = ['endless', 'boss_rush', 'challenge'];
    for (const id of lockableModes) {
      const st = getModeUnlockStatus(id, save.stats);
      if (!st.unlocked) {
        return {
          title: MODE_INFO[id].name,
          desc: st.quest.questDescription,
          progress: st.progress,
          target: st.target,
          pct: Math.min(100, Math.round((st.progress / Math.max(1, st.target)) * 100)),
        };
      }
    }
    const lockedChar = CHARACTER_LIST.find(
      (c) => c.unlockCost > 0 && !save.unlockedCharacters.includes(c.id)
    );
    if (lockedChar) {
      return {
        title: `Unlock ${lockedChar.name}`,
        desc: lockedChar.unlockHint || `${lockedChar.unlockCost} coins`,
        progress: Math.min(save.coins, lockedChar.unlockCost),
        target: lockedChar.unlockCost,
        pct: Math.min(100, Math.round((save.coins / lockedChar.unlockCost) * 100)),
      };
    }
    return null;
  }, [save.coins, save.stats, save.unlockedCharacters]);

  const formatBestTime = (sec: number) => {
    const s = Math.floor(sec);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#070609]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {/* Subtle Chiaroscuro Vignette framing the live 3D arena (compositor-only, zero blur) */}
      <div className="cinema-vignette pointer-events-none fixed inset-0 z-10" />

      {/* Main Menu Overlay (live surreal 3D sanctuary visible behind!) */}
      {hud?.phase === 'menu' && !menuPanel && !showSetup && (
        <div
          className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10"
          style={{
            background:
              'linear-gradient(90deg, rgba(6,5,10,0.72) 0%, rgba(6,5,10,0.28) 48%, rgba(6,5,10,0.12) 100%)',
          }}
        >
          {/* Top Bar */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-4xl font-bold tracking-[0.08em] text-[#f3efe6] drop-shadow-[0_6px_28px_rgba(0,0,0,0.9)] sm:text-6xl">
                Striderfall
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-medium tracking-wide text-[#c8c0b0]/85 sm:text-sm">
                <span>{selectedChar.name}</span>
                <span aria-hidden="true" className="text-[#c9a45c]/70">·</span>
                <span style={{ color: selectedMap.accent }}>{selectedMap.name}</span>
                <span aria-hidden="true" className="text-[#c9a45c]/70">·</span>
                <span>{selectedMode.name}</span>
                {activeMutators.length > 0 && (
                  <>
                    <span aria-hidden="true" className="text-[#c9a45c]/70">·</span>
                    <span className="font-mono-num text-[#d8b468]">+{mutatorBonusPct}% coins</span>
                  </>
                )}
              </div>
              <div className="font-mono-num mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[#ebe7df]/55">
                <span>Best {formatBestTime(save.stats.bestTime)}</span>
                <span aria-hidden="true">·</span>
                <span>{save.stats.totalRuns} runs</span>
                <span aria-hidden="true">·</span>
                <span>{dailyDone ? 'Daily claimed' : `Daily bounty +150 coins`}</span>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2.5">
              <button
                onClick={() => {
                  sound.unlock();
                  engineRef.current?.toggleMute();
                }}
                aria-label={hud?.muted ? 'Unmute audio' : 'Mute audio'}
                title={hud?.muted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#d6c7a8]/20 bg-[#0b0a10]/88 text-[#ebe7df]/80 transition hover:border-[#c9a45c]/55 hover:text-[#f3efe6]"
              >
                {hud?.muted ? <VolumeX className="h-4 w-4 text-white/45" /> : <Volume2 className="h-4 w-4 text-[#c9a45c]" />}
              </button>
              <div className="font-mono-num flex h-10 items-center gap-2 rounded-lg border border-[#d6c7a8]/20 bg-[#0b0a10]/88 px-3.5 text-sm font-bold text-[#dfbc74]">
                <Coins className="h-4 w-4" />
                <span>{save.coins}</span>
              </div>
            </div>
          </div>

          {/* Bottom Hub: Mode Tabs, One-Click Play + Customize, Navigation Dock, Next Unlock Tracker */}
          <div className="pointer-events-auto flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-3.5">
              {/* Segmented Game Mode Selector */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'classic' as GameModeId, accent: '#d8b468' },
                    { id: 'daily' as GameModeId, accent: '#8ccab4' },
                    { id: 'endless' as GameModeId, accent: '#8dbad6' },
                    { id: 'boss_rush' as GameModeId, accent: '#d66868' },
                    { id: 'challenge' as GameModeId, accent: '#b99de0' },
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
                        backgroundColor: active ? `${accent}20` : undefined,
                      }}
                      className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold tracking-wide transition whitespace-nowrap shrink-0 ${
                        active
                          ? 'text-[#f6f1e6]'
                          : status.unlocked
                          ? 'border-white/12 bg-[#0b0a10]/85 text-[#ebe7df]/70 hover:border-white/30 hover:text-[#f6f1e6]'
                          : 'cursor-not-allowed border-white/8 bg-[#09080d]/70 text-[#ebe7df]/35'
                      }`}
                    >
                      {!status.unlocked && <Lock className="h-3 w-3 text-[#c9a45c]" />}
                      <span>{MODE_INFO[id].name.replace(' Mode', '').replace(' Survival', '')}</span>
                      {!status.unlocked && (
                        <span className="font-mono-num text-[10px] text-[#c9a45c]/80">
                          {status.progress}/{status.target}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Primary Launch Row: 1-Click Play + Customize Loadout */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => {
                    sound.unlock();
                    handlePlay();
                  }}
                  className="flex h-14 items-center justify-center gap-3 rounded-lg border border-[#e3c886]/65 bg-gradient-to-b from-[#d8b468] to-[#a9813c] px-10 font-display text-lg font-bold tracking-[0.12em] text-[#0d0a06] shadow-[0_12px_36px_rgba(0,0,0,0.65)] transition hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 whitespace-nowrap shrink-0"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Play Now</span>
                </button>
                <button
                  onClick={() => {
                    sound.unlock();
                    handleOpenSetup();
                  }}
                  className="flex h-14 items-center justify-center gap-2.5 rounded-lg border border-[#d6c7a8]/24 bg-[#0b0a10]/90 px-6 text-sm font-semibold tracking-wide text-[#ebe7df] transition hover:-translate-y-0.5 hover:border-[#c9a45c]/55 hover:bg-[#14121c] whitespace-nowrap shrink-0"
                >
                  <SlidersHorizontal className="h-4 w-4 text-[#c9a45c]" />
                  <span>Heroes & Biomes</span>
                </button>
              </div>

              {/* Clean Obsidian Navigation Dock */}
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'upgrades' as const, label: 'Upgrades', icon: ShoppingBag, highlight: canAffordUpgrade },
                  { id: 'achievements' as const, label: 'Achievements', icon: Award, highlight: false },
                  { id: 'bestiary' as const, label: 'Bestiary', icon: BookOpen, highlight: false },
                  { id: 'stats' as const, label: 'Stats', icon: BarChart3, highlight: false },
                  { id: 'howto' as const, label: 'Guide', icon: HelpCircle, highlight: false },
                  { id: 'settings' as const, label: 'Settings', icon: SettingsIcon, highlight: false },
                ].map(({ id, label, icon: Icon, highlight }) => (
                  <button
                    key={id}
                    onClick={() => setMenuPanel(id)}
                    className={`flex h-10 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold tracking-wide transition hover:-translate-y-0.5 whitespace-nowrap shrink-0 ${
                      highlight
                        ? 'border-[#c9a45c]/60 bg-[#1a150e]/92 text-[#f3dfb0] hover:border-[#e3c886]'
                        : 'border-white/12 bg-[#0b0a10]/88 text-[#ebe7df]/80 hover:border-white/30 hover:text-[#f6f1e6]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" style={{ color: highlight ? '#dfbc74' : '#a8a298' }} />
                    <span>{label}</span>
                    {highlight && (
                      <span className="font-mono-num text-[10px] text-[#dfbc74]">Ready</span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Right Column: Next Unlock Micro-Goal Retention Card */}
            <div className="flex flex-col items-start gap-2.5 lg:items-end">
              {nextGoal && (
                <div className="w-full max-w-xs rounded-lg border border-[#d6c7a8]/18 bg-[#0b0a10]/88 p-4">
                  <div className="flex items-baseline justify-between gap-2 text-[11px] text-[#c8c0b0]/65">
                    <span>Next Unlock</span>
                    <span className="font-mono-num text-[#dfbc74]">
                      {nextGoal.progress}/{nextGoal.target}
                    </span>
                  </div>
                  <div className="mt-1 font-display text-sm font-bold tracking-wide text-[#f3efe6]">
                    {nextGoal.title}
                  </div>
                  <div className="mt-0.5 text-xs text-[#c8c0b0]/70">{nextGoal.desc}</div>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#8f6c32] to-[#dfbc74] transition-all"
                      style={{ width: `${Math.max(4, nextGoal.pct)}%` }}
                    />
                  </div>
                </div>
              )}
              <div className="hidden text-right text-[11px] tracking-wide text-[#c8c0b0]/55 lg:block">
                WASD Move · Space Jump · Esc Pause
              </div>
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
          onSlideChange={(active) => engineRef.current?.setTouchSlide(active)}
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

      {/* Charge Shrine 1-of-3 Stat Boost */}
      {hud?.phase === 'shrine' && (
        <ShrineModal
          choices={hud.shrineChoices}
          onSelect={(id) => engineRef.current?.selectShrineBoost(id)}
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
