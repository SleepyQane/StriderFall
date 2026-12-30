export type CrazyGamesDeviceType = 'desktop' | 'tablet' | 'mobile';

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

export interface CrazyGamesDataApi {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
  clear: () => void;
}

interface CrazyGamesSdkGlobal {
  init?: () => Promise<void>;
  game?: CrazyGamesGameApi;
  ad?: CrazyGamesAdApi;
  data?: CrazyGamesDataApi;
  user?: {
    systemInfo?: {
      device?: {
        type?: CrazyGamesDeviceType;
      };
    };
  };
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
let gameplayActive = false;
let deviceType: CrazyGamesDeviceType | null = null;

export function getCrazyGamesDeviceType(): CrazyGamesDeviceType | null {
  return deviceType;
}

export function getCrazyGamesDataStore(): CrazyGamesDataApi | null {
  if (!sdkReady) return null;
  const data = window.CrazyGames?.SDK?.data;
  if (
    !data ||
    typeof data.getItem !== 'function' ||
    typeof data.setItem !== 'function' ||
    typeof data.removeItem !== 'function' ||
    typeof data.clear !== 'function'
  ) {
    return null;
  }
  return data;
}

function callGameplayStart(): void {
  try {
    window.CrazyGames?.SDK?.game?.gameplayStart?.();
  } catch {
    // SDK calls must never interrupt gameplay.
  }
}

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
    const reportedDevice = sdk.user?.systemInfo?.device?.type;
    if (reportedDevice === 'desktop' || reportedDevice === 'tablet' || reportedDevice === 'mobile') {
      deviceType = reportedDevice;
    }
    window.dispatchEvent(new Event('crazygames-sdk-ready'));
    // Preserve the first playable event if a player starts before SDK init resolves.
    if (gameplayActive) callGameplayStart();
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
  gameplayActive = true;
  if (sdkReady) callGameplayStart();
}

export function cgGameplayStop(): void {
  gameplayActive = false;
  try {
    if (sdkReady) window.CrazyGames?.SDK?.game?.gameplayStop?.();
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
