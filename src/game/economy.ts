// One gate for all run income, so no source can flood the wallet
const RATE = 0.45; // share of raw gold kept
const PER_STAGE = 800; // lifetime earnings per stage before income slows
const OVER_CAP = 0.12;

export class Wallet {
  private gold = 0;
  private earned = 0;

  get value(): number {
    return Math.floor(this.gold);
  }

  // Increases are treated as income and throttled; decreases are purchases and pass straight through
  set(next: number, stage: number): void {
    if (next <= 0) {
      this.gold = 0;
      this.earned = 0;
      return;
    }
    const delta = next - this.value;
    if (delta <= 0) {
      this.gold += delta;
      return;
    }
    const full = delta * RATE;
    const room = Math.max(0, PER_STAGE * Math.max(1, stage) - this.earned);
    const gain = Math.min(full, room) + Math.max(0, full - room) * OVER_CAP;
    this.gold += gain;
    this.earned += gain;
  }
}
