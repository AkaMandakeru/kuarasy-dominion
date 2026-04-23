import { api } from '@/lib/apiClient';
import type { EquippedItem } from '@/types/domain';

export const equipmentApi = {
  equip: (slot_definition_id: string, item_id: string) =>
    api.post<EquippedItem>('/equipment/equip', { slot_definition_id, item_id }),
  unequip: (slot_definition_id: string) =>
    api.delete<void>(`/equipment/unequip/${slot_definition_id}`),
};
