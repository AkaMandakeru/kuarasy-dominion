import type { Rarity } from '@/types/domain';

export function RarityBadge({ rarity }: { rarity: Rarity }) {
  return (
    <span className={`k-rarity-badge k-rarity-${rarity}`}>
      {rarity}
    </span>
  );
}

export function rarityClass(rarity: Rarity) {
  return `k-rarity-${rarity}`;
}
