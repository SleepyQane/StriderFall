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

      {/* Main Menu Overlay (open bright retro 3D world visible behind!) */}
      {hud?.phase === 'menu' && !menuPanel && !showSetup && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-7">
          {/* Top Bar: Subtle Run Info Left, Mute + Coins Right */}
          <div className="flex items-start justify-between gap-4">
            <div className="px-text-stroke-sm hidden text-[11px] font-bold tracking-wide text-[#f4f2ec]/90 sm:block">
              <span>{selectedChar.name}</span>
              <span aria-hidden="true" className="mx-1.5 text-[#f7cf6c]">·</span>
              <span style={{ color: selectedMap.accent }}>{selectedMap.name}</span>
              <span aria-hidden="true" className="mx-1.5 text-[#f7cf6c]">·</span>
              <span>{selectedMode.name}</span>
              {activeMutators.length > 0 && (
                <>
                  <span aria-hidden="true" className="mx-1.5 text-[#f7cf6c]">·</span>
                  <span className="font-mono-num text-[#fde047]">+{mutatorBonusPct}%</span>
                </>
              )}
            </div>

            <div className="pointer-events-auto ml-auto flex items-center gap-2">
              <button
                onClick={() => {
                  sound.unlock();
                  engineRef.current?.toggleMute();
                }}
                aria-label={hud?.muted ? 'Unmute audio' : 'Mute audio'}
                title={hud?.muted ? 'Unmute audio' : 'Mute audio'}
                className="px-btn flex h-10 w-10 items-center justify-center"
              >
                {hud?.muted ? <VolumeX className="h-4 w-4 text-white/55" /> : <Volume2 className="h-4 w-4 text-[#f7cf6c]" />}
              </button>
              <div className="px-panel-soft font-mono-num flex h-10 items-center gap-2 px-3.5 text-sm font-bold text-[#fde047]">
                <Coins className="h-4 w-4" />
                <span className="px-text-stroke-sm">{save.coins}</span>
              </div>
            </div>
          </div>

          {/* Centered Title & Corner-Bracketed PLAY Button over open 3D scene */}
          <div className="pointer-events-none flex flex-1 flex-col items-center justify-center gap-6 px-4">
            <div className="text-center">
              <h1 className="font-display px-title-stroke text-4xl font-bold uppercase tracking-[0.06em] text-white sm:text-7xl">
                Striderfall
              </h1>
              <p className="px-text-stroke-sm mt-2 text-xs font-bold tracking-wider text-[#f7cf6c] sm:text-sm">
                Best {formatBestTime(save.stats.bestTime)} · {save.stats.totalRuns} Runs · {dailyDone ? 'Daily Claimed' : 'Daily Bounty +150'}
              </p>
            </div>

            <div className="pointer-events-auto flex flex-col items-center gap-3">
              <div className="px-corners">
                <button
                  onClick={() => {
                    sound.unlock();
                    handlePlay();
                  }}
                  className="px-btn px-btn-blue flex h-16 min-w-[210px] items-center justify-center gap-3 px-10 font-display text-2xl font-bold uppercase tracking-[0.12em] text-white"
                >
                  <Play className="h-5 w-5 fill-current" />
                  <span className="px-text-stroke">Play</span>
                </button>
              </div>

              <button
                onClick={() => {
                  sound.unlock();
                  handleOpenSetup();
                }}
                className="px-btn-blue flex h-11 items-center justify-center gap-2 px-6 font-display text-xs font-bold uppercase tracking-wider text-white sm:text-sm"
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span className="px-text-stroke-sm">Heroes & Biomes</span>
              </button>

              {/* Compact Mode Switcher Row */}
              <div className="mt-1 flex max-w-xl flex-wrap items-center justify-center gap-1.5">
                {(
                  [
                    { id: 'classic' as GameModeId, accent: '#f7cf6c' },
                    { id: 'daily' as GameModeId, accent: '#5eead4' },
                    { id: 'endless' as GameModeId, accent: '#7dd3fc' },
                    { id: 'boss_rush' as GameModeId, accent: '#fb7185' },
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
                        background: active ? accent : undefined,
                        color: active ? '#120a0c' : undefined,
                        borderColor: active ? '#120a0c' : undefined,
                      }}
                      className={`flex h-8 items-center gap-1.5 px-2.5 text-[11px] font-bold uppercase tracking-wide transition whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-2 shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_3px_0_#0b0e12]'
                          : status.unlocked
                          ? 'px-panel-soft text-[#f4f2ec]/90 hover:brightness-115'
                          : 'px-panel-soft cursor-not-allowed opacity-55'
                      }`}
                    >
                      {!status.unlocked && <Lock className="h-3 w-3 text-[#f7cf6c]" />}
                      <span>{MODE_INFO[id].name.replace(' Mode', '').replace(' Survival', '')}</span>
                      {!status.unlocked && (
                        <span className="font-mono-num text-[10px] text-[#f7cf6c]">
                          {status.progress}/{status.target}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Left Vertical Matte Beveled Button Stack (matching reference menu) */}
          <div className="pointer-events-auto fixed bottom-6 left-4 hidden flex-col gap-2 sm:left-6 md:flex">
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
                className={`${
                  highlight ? 'px-btn-gold' : 'px-btn'
                } flex h-10 w-[164px] items-center gap-2.5 px-3 font-display text-xs font-bold uppercase tracking-wide whitespace-nowrap`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className={highlight ? '' : 'px-text-stroke-sm'}>{label}</span>
              </button>
            ))}
          </div>

          {/* Bottom Row: Mobile Navigation + Right Next Unlock / Controls */}
          <div className="pointer-events-auto flex flex-col gap-2 md:flex-row md:items-end md:justify-end">
            <div className="flex flex-wrap justify-center gap-1.5 md:hidden">
              {[
                { id: 'upgrades' as const, label: 'Upgrades', icon: ShoppingBag, highlight: canAffordUpgrade },
                { id: 'achievements' as const, label: 'Awards', icon: Award, highlight: false },
                { id: 'bestiary' as const, label: 'Bestiary', icon: BookOpen, highlight: false },
                { id: 'stats' as const, label: 'Stats', icon: BarChart3, highlight: false },
                { id: 'howto' as const, label: 'Guide', icon: HelpCircle, highlight: false },
                { id: 'settings' as const, label: 'Settings', icon: SettingsIcon, highlight: false },
              ].map(({ id, label, icon: Icon, highlight }) => (
                <button
                  key={id}
                  onClick={() => setMenuPanel(id)}
                  className={`${
                    highlight ? 'px-btn-gold' : 'px-btn'
                  } flex h-9 items-center gap-1.5 px-2.5 font-display text-[10px] font-bold uppercase`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-col items-end gap-2">
              {nextGoal && (
                <div className="px-panel-soft hidden w-64 p-3 sm:block">
                  <div className="flex items-baseline justify-between gap-2 text-[10px] font-bold uppercase tracking-wide text-[#cbd5e1]">
                    <span>Next Unlock</span>
                    <span className="font-mono-num text-[#fde047]">
                      {nextGoal.progress}/{nextGoal.target}
                    </span>
                  </div>
                  <div className="px-text-stroke-sm mt-1 font-display text-xs font-bold text-white">
                    {nextGoal.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#cbd5e1]/85">{nextGoal.desc}</div>
                  <div className="mt-2 h-2.5 w-full border-2 border-[#0b0e12] bg-[#0f1419]">
                    <div
                      className="h-full bg-[#38bdf8] transition-all"
                      style={{ width: `${Math.max(4, nextGoal.pct)}%` }}
                    />
                  </div>
                </div>
              )}
              <div className="px-text-stroke-sm hidden text-right text-[11px] font-bold tracking-wide text-[#f4f2ec]/90 lg:block">
                W/S Move · A/D Turn · Space Jump · Esc Pause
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
