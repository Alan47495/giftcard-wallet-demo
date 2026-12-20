import { createContext, useContext } from 'react';
import type { Card, Member } from '../../shared/types';
import type { Pending } from './queue';
import type { AppStatus } from './startup';

export interface CardsState {
  cards: Card[];
  members: Member[];
  pending: Pending[];
  status: AppStatus;
  /** 重新抓卡片清單並寫入快取。 */
  refresh: () => Promise<void>;
}

export const CardsContext = createContext<CardsState>({ cards: [], members: [], pending: [], status: 'ready', refresh: async () => {} });

export const useCards = () => useContext(CardsContext);

/** 卡片或紀錄有變動時呼叫，App 會重新抓卡片清單。 */
export const notifyCardsChanged = () => dispatchEvent(new Event('cardsChanged'));
