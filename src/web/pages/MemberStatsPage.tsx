import { useEffect, useState } from 'react';
import { lastFour } from '../../shared/barcode';
import { todayTaipei } from '../../shared/dates';
import { dateLabel, money } from '../../shared/format';
import type { Card, MemberStats, SpendRecord } from '../../shared/types';
import { AddedCards } from '../components/AddedCards';
import { EntryEditor } from '../components/EntryEditor';
import { MemberStatBody } from '../components/MemberStatBody';
import { PeriodPicker } from '../components/PeriodPicker';
import { api } from '../lib/api';
import { notifyCardsChanged, useCards } from '../lib/cards';
import { memberName } from '../lib/me';
import { periodRange, useSharedPeriod } from '../lib/period';

interface Data { stats: MemberStats[]; records: SpendRecord[]; added: Card[] }

/** 一位使用者的統計。member 為 null 代表未指定。 */
export function MemberStatsPage({ member }: { member: number | null }) {
  const { members, pending } = useCards();
  const [period, setPeriod] = useSharedPeriod();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [version, setVersion] = useState(0);
  const known = member === null || members.some((m) => m.id === member);

  useEffect(() => {
    if (!known) return;
    const { from, to } = periodRange(period, todayTaipei());
    const range = new URLSearchParams();
    if (from) range.set('from', from);
    if (to) range.set('to', to);
    const mine = new URLSearchParams(range);
    mine.set('member', member === null ? 'none' : String(member));
    let live = true;
    setFailed(false);
    Promise.all([
      api<MemberStats[]>(`/stats?${range}`),
      api<SpendRecord[]>(`/stats/entries?${mine}`),
      api<Card[]>(`/stats/cards?${mine}`),
    ])
      .then(([stats, records, added]) => { if (live) setData({ stats, records, added }); })
      .catch(() => { if (live) { setData(null); setFailed(true); } });
    return () => { live = false; };
  }, [known, member, period, version]);

  const back = <a href="#/stats" className="btn back-link">‹ 統計</a>;
  if (!known) return <>{back}<p className="muted">找不到這位使用者</p></>;

  const changed = () => {
    setEditing(null);
    setVersion((v) => v + 1);
    notifyCardsChanged();
  };

  // 未指定的只在期間內有資料時才有統計列
  const stats = data?.stats.find((r) => r.member_id === member) ?? {
    member_id: member, name: memberName(members, member), spent: 0, spend_count: 0, cards_added: 0, face_added: 0, total_spent: 0, total_face: 0,
  };
  const waiting = pending.filter((p) => p.input.kind === 'spend' && (p.input.member_id ?? null) === member).length;

  return (
    <>
      {back}
      <PeriodPicker value={period} onChange={(p) => { setEditing(null); setPeriod(p); }} />
      {failed && <p className="muted center-text">需要網路連線才能查看統計</p>}
      {data && (
        <>
          <div className="card stat-row"><MemberStatBody stats={stats} /></div>

          <h2>消費紀錄（{data.records.length} 筆）</h2>
          {waiting > 0 && <p className="muted small">另有 {waiting} 筆待上傳的扣款，上傳後才會列在這裡</p>}
          {data.records.length === 0 && <p className="muted">這段期間沒有消費</p>}
          <div className="tx-group">
            {data.records.map((e) => (editing === e.id
              // 編輯區就地展開：清單長的時候不用捲回頂端
              ? <EntryEditor key={e.id} entry={e} onDone={changed} onClose={() => setEditing(null)} />
              : (
                <button key={e.id} type="button" className="tx-item tx-button" onClick={() => setEditing(e.id)}>
                  <div className="tx-main">
                    <span className="ellipsis">{e.note || '扣款'}</span>
                    <span className="muted small ellipsis">{dateLabel(e.date)} · {e.card_name} · 末4碼 {lastFour(e.card_barcode1)}</span>
                  </div>
                  <span className="tx-amount">-{money(e.amount)}</span>
                </button>
              )))}
          </div>

          <AddedCards cards={data.added} showMember={false} />
        </>
      )}
    </>
  );
}
