import { useCallback, useEffect, useRef, useState } from 'react';
import type { Card, Member } from '../shared/types';
import { TabBar } from './components/TabBar';
import { Toast } from './components/Toast';
import { api, ApiError } from './lib/api';
import { getCachedCards, getCachedMembers, setCachedCards, setCachedMembers } from './lib/cache';
import { CardsContext } from './lib/cards';
import { autoFlush, getPending, type Pending } from './lib/queue';
import { useRoute } from './lib/route';
import { startupState, type AppStatus } from './lib/startup';
import { AddCardPage } from './pages/AddCardPage';
import { BatchAddPage } from './pages/BatchAddPage';
import { CardDetailPage } from './pages/CardDetailPage';
import { CardListPage } from './pages/CardListPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { LoginPage } from './pages/LoginPage';
import { MemberStatsPage } from './pages/MemberStatsPage';
import { SettingsPage } from './pages/SettingsPage';
import { StatsPage } from './pages/StatsPage';

export function App() {
  const route = useRoute();
  const [status, setStatus] = useState<AppStatus | 'loading'>('loading');
  const [cards, setCards] = useState<Card[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [showLogin, setShowLogin] = useState(false);
  const cardsRef = useRef<Card[]>([]);

  const applyCards = (list: Card[]) => { cardsRef.current = list; setCards(list); };

  const refresh = useCallback(async () => {
    try {
      const [list, people] = await Promise.all([api<Card[]>('/cards'), api<Member[]>('/members')]);
      applyCards(list);
      setMembers(people);
      await Promise.all([setCachedCards(list), setCachedMembers(people)]);
      setStatus('ready');
    } catch (e) {
      setStatus(startupState(cardsRef.current, e instanceof ApiError && e.status === 401 ? 'unauthorized' : 'offline'));
    }
  }, []);

  useEffect(() => {
    // 先顯示快取（不需網路），再背景更新
    getCachedMembers().then(setMembers);
    getCachedCards().then((cached) => { applyCards(cached); return refresh(); });
    const reloadPending = () => { getPending().then(setPending).catch(() => {}); };
    reloadPending();
    // 補送後快取餘額已更新：先套用快取，再嘗試重新抓清單
    const onQueue = () => { reloadPending(); getCachedCards().then((c) => { applyCards(c); return refresh(); }); };
    const onChanged = () => { void refresh(); };
    const onUnauthorized = () => setStatus(cardsRef.current.length ? 'stale-auth' : 'login');
    addEventListener('queuechange', onQueue);
    addEventListener('cardsChanged', onChanged);
    addEventListener('unauthorized', onUnauthorized);
    return () => {
      removeEventListener('queuechange', onQueue);
      removeEventListener('cardsChanged', onChanged);
      removeEventListener('unauthorized', onUnauthorized);
    };
  }, [refresh]);

  const canFlush = status === 'ready' || status === 'offline';
  useEffect(() => (canFlush ? autoFlush(window, document) : undefined), [canFlush]);

  const onLogin = async () => { setShowLogin(false); await refresh(); };
  if (status === 'loading') return <div className="center muted">載入中…</div>;
  if (status === 'login' || showLogin) {
    return <LoginPage onLogin={onLogin} onCancel={cards.length ? () => setShowLogin(false) : undefined} />;
  }

  const [page = 'cards', arg] = route.parts;
  let content;
  switch (page) {
    case 'card': content = <CardDetailPage key={arg} id={Number(arg)} />; break;
    case 'add': content = <AddCardPage />; break;
    case 'batch': content = <BatchAddPage />; break;
    case 'checkout': content = <CheckoutPage />; break;
    case 'stats':
      content = arg ? <MemberStatsPage key={arg} member={arg === 'none' ? null : Number(arg)} /> : <StatsPage />;
      break;
    case 'settings': content = <SettingsPage />; break;
    default: content = <CardListPage />;
  }

  return (
    <CardsContext.Provider value={{ cards, members, pending, status, refresh }}>
      {status === 'stale-auth' && (
        <button type="button" className="banner" onClick={() => setShowLogin(true)}>請重新登入以同步</button>
      )}
      {status === 'offline' && <div className="banner muted">離線中，顯示上次的資料</div>}
      <main className="page">{content}</main>
      <Toast />
      <TabBar current={page} />
    </CardsContext.Provider>
  );
}
