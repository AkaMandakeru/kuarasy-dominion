export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type CrewRole = 'captain' | 'gunner' | 'engineer' | 'medic' | 'pilot' | 'scout';

export interface User {
  id: string;
  username: string;
  email: string;
  avatar?: string;
  title?: string;
  points: number;
  level: number;
  credits: number;
  birthdate?: string;
}

export interface CrewMember {
  id: string;
  name: string;
  role: CrewRole;
  rarity: Rarity;
  level: number;
  count: number;          // number of duplicate cards owned
  equipped: boolean;
  portrait?: string;
  stats?: {
    attack: number;
    defense: number;
    speed: number;
  };
}

export type ShipPartType = 'gun' | 'shield' | 'cargo' | 'engine' | 'core';

export interface ShipSlot {
  id: string;
  type: ShipPartType;
  equippedItemId?: string;
}

export interface ShipModel {
  id: string;
  code: string;            // e.g. "1-A"
  name: string;
  tier: number;
  slots: ShipSlot[];
  price?: number;
  image?: string;
}

export interface ShipItem {
  id: string;
  name: string;
  type: ShipPartType;
  rarity: Rarity;
  bonuses: Record<string, number>;
  icon?: string;
}

export interface Ship {
  id: string;
  model: ShipModel;
  name: string;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
}

export interface Destination {
  id: string;
  name: string;
  type: 'dungeon' | 'planet' | 'station';
  coords: { x: number; y: number };
  distance: number;
  difficulty?: number;
  description?: string;
}

export interface Combatant {
  id: string;
  name: string;
  portrait?: string;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  initiative: number;
  isPlayer: boolean;
}

export interface Skill {
  id: string;
  name: string;
  icon: string;        // emoji or icon identifier
  description: string;
  cooldown?: number;
  cost?: number;
}

export interface CombatState {
  id: string;
  turn: number;
  activeCombatantId: string;
  turnOrder: string[];
  combatants: Combatant[];
  log: string[];
}

export interface CombatResult {
  victory: boolean;
  playerTeam: Array<Combatant & { reward?: { xp: number; credits: number; loot?: string[] } }>;
  enemyTeam: Combatant[];
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  topic: string;         // e.g. "Navigation"
  subtopic: string;      // e.g. "Planets"
  unlocked: boolean;
  icon?: string;
}
