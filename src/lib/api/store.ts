import { api } from '@/lib/apiClient';
import type { Item, ShipModel, SlotType } from '@/types/domain';

function qs(params: Record<string, string | number | undefined>): string {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== '');
  if (entries.length === 0) return '';
  return '?' + entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&');
}

export const storeApi = {
  items: (filter?: { slot_type?: SlotType; tier?: number }) =>
    api.get<Item[]>(`/store/items${qs(filter ?? {})}`),
  ships: (filter?: { tier?: number }) =>
    api.get<ShipModel[]>(`/store/ships${qs(filter ?? {})}`),
  buyItem: (itemId: string) => api.post<Item>(`/store/items/${itemId}/buy`),
};
