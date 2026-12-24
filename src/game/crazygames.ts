interface CrazyGamesGameApi {
  loadingStart?: () => void;
  loadingStop?: () => void;
  gameplayStart?: () => void;
  gameplayStop?: () => void;
  happytime?: () => void;
}

interface CrazyGamesAdApi {
  requestAd?: (
    type: 'midgame' | 'rewarded',
    callbacks: {
      adStarted?: () => void;
      adFinished?: () => void;
      adError?: (err: unknown) => void;
    }
  ) => void;
}

interface CrazyGamesSdkGlobal {
  init?: () => Promise<void>;
  game?: CrazyGamesGameApi;
  ad?: CrazyGamesAdApi;
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSdkGlobal;
    };
  }
}

let sdkReady = false;
let initialized = false;

export async function initCrazyGames(): Promise<boolean> {
  if (initialized) return sdkReady;
  initialized = true;
  const sdk = window.CrazyGames?.SDK;
  if (!sdk || typeof sdk.init !== 'function') {
    sdkReady = false;
    return false;
  }
  try {
    await sdk.init();
    sdkReady = true;
    return true;
  } catch {
    sdkReady = false;
    return false;
  }
}

export function isCrazyGamesAvailable(): boolean {
  return sdkReady && Boolean(window.CrazyGames?.SDK);
}

export function cgLoadingStart(): void {
  try {
    window.CrazyGames?.SDK?.game?.loadingStart?.();
  } catch {
    // noop
  }
}

export function cgLoadingStop(): void {
  try {
    window.CrazyGames?.SDK?.game?.loadingStop?.();
  } catch {
    // noop
  }
}

export function cgGameplayStart(): void {
  try {
    window.CrazyGames?.SDK?.game?.gameplayStart?.();
  } catch {
    // noop
  }
}

export function cgGameplayStop(): void {
  try {
    window.CrazyGames?.SDK?.game?.gameplayStop?.();
  } catch {
    // noop
  }
}

export function cgHappyTime(): void {
  try {
    window.CrazyGames?.SDK?.game?.happytime?.();
  } catch {
    // noop
  }
}

export function cgRequestRewardedAd(onStart: () => void): Promise<boolean> {
  const requestAd = window.CrazyGames?.SDK?.ad?.requestAd;
  if (!sdkReady || typeof requestAd !== 'function') {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    try {
      requestAd('rewarded', {
        adStarted: onStart,
        adFinished: () => resolve(true),
        adError: () => resolve(false),
      });
    } catch {
      resolve(false);
    }
  });
}
