import { api } from '@/lib/apiClient';
import type {
  InventoryItem,
  PlayerShip,
  PlayerShipStats,
  User,
} from '@/types/domain';

export const playerApi = {
  me: () => api.get<User>('/player/me'),
  ships: () => api.get<PlayerShip[]>('/player/ships'),
  activeShip: () => api.get<PlayerShip>('/player/ship/active'),
  activeShipStats: () => api.get<PlayerShipStats>('/player/ship/active/stats'),
  activateShip: (shipId: string) =>
    api.post<PlayerShip>(`/player/ship/${shipId}/activate`),
  inventory: () => api.get<InventoryItem[]>('/player/inventory'),
};
