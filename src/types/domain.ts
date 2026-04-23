export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type CrewRole = 'captain' | 'gunner' | 'engineer' | 'medic' | 'pilot' | 'scout';

export interface User {
  id: string;
  username: string;
  email: string;
  title: string;
  level: number;
  points: number;
  money: number;
  /** Client-only — API doesn't persist this yet. Stored in localStorage. */
  avatar?: string;
  /** Client-only — collected at registration for future use. */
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

/** Matches backend `SlotType`. */
export type SlotType = 'gun' | 'engine' | 'shield' | 'cockpit';

export interface ItemSkill {
  id: string;
  name: string;
  description: string;
  damage_multiplier: number;
  cooldown_turns: number;
}

export interface Item {
  id: string;
  name: string;
  description: string;
  slot_type: SlotType;
  tier: number;
  price: number;
  attack_bonus: number;
  defense_bonus: number;
  speed_bonus: number;
  hp_bonus: number;
  skills: ItemSkill[];
}

export interface InventoryItem {
  id: string;              // inventory row id
  item: Item;
}

export interface SlotDefinition {
  id: string;
  slot_type: SlotType;
  slot_index: number;
}

export interface ShipModel {
  id: string;
  name: string;
  description: string;
  tier: number;
  base_attack: number;
  base_defense: number;
  base_speed: number;
  base_hp: number;
  price: number;
  slots: SlotDefinition[];
}

export interface EquippedItem {
  id: string;
  slot_definition: SlotDefinition;
  item: Item;
}

export interface PlayerShip {
  id: string;
  nickname: string;
  is_active: boolean;
  ship_model: ShipModel;
  equipped_items: EquippedItem[];
}

export interface PlayerShipStats {
  ship_id: string;
  nickname: string;
  model_name: string;
  attack: number;
  defense: number;
  speed: number;
  hp: number;
}

export interface DungeonEncounter {
  monster_code: string;
  name: string;
  role: string;
  hp: number;
  attack: number;
}

export interface DungeonRoom {
  room_number: number;
  encounters: DungeonEncounter[];
}

export interface Dungeon {
  code: string;
  name: string;
  description: string;
  min_level: number;
  money_reward: number;
  rooms: DungeonRoom[];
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
  /** True for anyone on the player's team (human or bot). */
  isPlayer: boolean;
  /** True for auto-controlled party members. Implies isPlayer. */
  isBot?: boolean;
  /** Base damage for enemy attacks. Sourced from DungeonEncounter.attack. */
  attack?: number;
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
