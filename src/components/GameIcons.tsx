import {
  Atom,
  Bomb,
  Crosshair,
  Flame,
  Hammer,
  Orbit,
  RefreshCw,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Swords,
  Zap,
  FlaskConical,
  Wind,
  Heart,
  Coins,
  TrendingUp,
  Sun,
  Waves,
  Star,
  Radio,
} from 'lucide-react';
import { UpgradeCategory, WeaponId } from '../game/types';

export function WeaponIcon({ id, className = 'w-5 h-5' }: { id: WeaponId; className?: string }) {
  switch (id) {
    case 'thunder_hammer':
      return <Hammer className={className} />;
    case 'arcane_orb':
      return <Orbit className={className} />;
    case 'void_scythe':
      return <Swords className={className} />;
    case 'fire_wand':
      return <Flame className={className} />;
    case 'lightning_chain':
      return <Zap className={className} />;
    case 'toxic_flask':
      return <FlaskConical className={className} />;
    case 'boomerang_blades':
      return <RefreshCw className={className} />;
    case 'meteor_core':
      return <Bomb className={className} />;
    case 'shadow_daggers':
      return <Wind className={className} />;
    case 'frost_nova':
      return <Snowflake className={className} />;
    case 'spirit_turret':
      return <Crosshair className={className} />;
    case 'gravity_well':
      return <Atom className={className} />;
    case 'wind_blades':
      return <Wind className={className} />;
    case 'arcane_laser':
      return <Sparkles className={className} />;
    case 'sun_lance':
      return <Sun className={className} />;
    case 'seismic_ring':
      return <Waves className={className} />;
    case 'starfall_rain':
      return <Star className={className} />;
    case 'tesla_coil':
      return <Radio className={className} />;
    case 'ice_spear':
      return <Snowflake className={className} />;
    case 'ember_nova':
      return <Flame className={className} />;
    case 'bone_lash':
      return <Wind className={className} />;
    case 'blood_leech':
      return <Heart className={className} />;
    case 'hex_burst':
      return <Skull className={className} />;
    case 'reaping_cross':
      return <Swords className={className} />;
    default:
      return <Swords className={className} />;
  }
}

export function CategoryIcon({
  category,
  className = 'w-5 h-5',
}: {
  category: UpgradeCategory;
  className?: string;
}) {
  switch (category) {
    case 'offensive':
      return <Swords className={className} />;
    case 'defensive':
      return <Shield className={className} />;
    case 'utility':
      return <TrendingUp className={className} />;
    case 'special':
      return <Sparkles className={className} />;
    case 'evolution':
      return <Flame className={className} />;
    case 'weapon':
      return <Zap className={className} />;
  }
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export { Skull, Heart, Coins };
