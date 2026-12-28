import { ARSENAL, itemIcon } from '../game/arsenal';
import { ArsenalArt } from './ArsenalArt';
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

export function WeaponArtwork(props: { id: WeaponId | EvolutionId | string; className?: string }) {
  const entry = ARSENAL[props.id];
  if (entry) return <ArsenalArt shape={entry[3]} color={entry[7]} className={props.className ?? 'w-full h-full object-cover'} />;
  if (!String(props.id).startsWith('biome_')) {
    const [shape, color] = itemIcon(String(props.id));
    return <ArsenalArt shape={shape} color={color} className={props.className ?? 'w-full h-full object-cover'} />;
  }
  return (
    <span className={`relative block overflow-hidden ${props.className ?? 'w-full h-full'}`}>
      <LegacyArtwork id={props.id} className="h-full w-full object-cover" />
      <span className="art-frame pointer-events-none absolute inset-0" />
    </span>
  );
}

function LegacyArtwork({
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
        <div className="h-8 w-8 rounded-full border-2 border-white/15 border-t-[#c98a2e] animate-spin" />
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
