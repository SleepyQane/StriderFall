import { useEffect, useState } from 'react';
import { render3DArtwork } from '../game/weaponArtRenderer';
import { CharacterId, EvolutionId, UpgradeChoice, WeaponId } from '../game/types';

function getArtKey(choice: UpgradeChoice): string {
  if (choice.evolutionId) return `evo_${choice.evolutionId}`;
  if (choice.weaponId) return choice.weaponId;
  if (choice.artKey) return choice.artKey;
  if (choice.applyKey.startsWith('stat:')) {
    return `stat_${choice.applyKey.split(':')[1]}`;
  }
  return 'stat_dmg';
}

export function WeaponArtwork({
  id,
  className = 'w-full h-full object-cover',
}: {
  id: WeaponId | EvolutionId | string;
  className?: string;
}) {
  const [src, setSrc] = useState<string | null>(() => render3DArtwork(id));

  useEffect(() => {
    let active = true;
    const url = render3DArtwork(id);
    if (active) setSrc(url);
    return () => {
      active = false;
    };
  }, [id]);

  if (!src) {
    return (
      <div className={`flex items-center justify-center bg-[#121922] ${className}`}>
        <div className="h-8 w-8 rounded-full border-2 border-white/15 border-t-[#fbbf24] animate-spin" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={id.replace(/_/g, ' ')}
      className={className}
      draggable={false}
    />
  );
}

export function CharacterPortrait3D({
  id,
  className = 'w-full h-full object-cover',
}: {
  id: CharacterId;
  className?: string;
}) {
  return <WeaponArtwork id={`char_${id}`} className={className} />;
}

export function UpgradeArtwork({
  choice,
  className = 'w-full h-full object-cover',
}: {
  choice: UpgradeChoice;
  className?: string;
}) {
  return <WeaponArtwork id={getArtKey(choice)} className={className} />;
}
