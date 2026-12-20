import { useEffect, useState } from 'react';
import { todayTaipei } from '../../shared/dates';
import { money } from '../../shared/format';
import type { Card, MemberStats } from '../../shared/types';
import { AddedCards } from '../components/AddedCards';
import { MemberStatBody } from '../components/MemberStatBody';
import { PeriodPicker } from '../components/PeriodPicker';
import { api } from '../lib/api';
import { useCards } from '../lib/cards';
import { localBalance } from '../lib/queue';
import { PERIODS, periodRange, useSharedPeriod } from '../lib/period';

export function StatsPage() {
  const { cards, members, pending } = useCards();
  const [period, setPeriod] = useSharedPeriod();
  const [rows, setRows] = useState<MemberStats[] | null>(null);
  const [added, setAdded] = useState<Card[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const { from, to } = periodRange(period, todayTaipei());
    const qs = new URLSearchParams();
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    let live = true;
    setFailed(false);
    Promise.all([api<MemberStats[]>(`/stats?${qs}`), api<Card[]>(`/stats/cards?${qs}`)])
      .then(([r, a]) => { if (live) { setRows(r); setAdded(a); } })
      .catch(() => { if (live) { setRows(null); setAdded(null); setFailed(true); } });
    return () => { live = false; };
  }, [period, members]);

  const total = rows?.reduce((s, r) => s + r.spent, 0) ?? 0;
  const remaining = cards.filter((c) => !c.archived).reduce((s, c) => s + localBalance(c, pending), 0);

  return (
    <>
      <PeriodPicker value={period} onChange={setPeriod} />

      <div className="card">
        <div className="muted small">{PERIODS.find((p) => p.id === period)?.label}共用掉</div>
        <div className="balance">{rows ? money(total) : '—'} 元</div>
        <div className="muted small">目前卡片餘額合計 {money(remaining)} 元</div>
      </div>

      {failed && <p className="muted center-text">需要網路連線才能查看統計</p>}
      {members.length === 0 && !failed && (
        <p className="muted small center-text">到「設定」新增使用者後，就能看每個人各用了多少。</p>
      )}

      <div className="tx-group">
        {rows?.map((r) => (
          <a key={r.member_id ?? 'none'} href={`#/stats/${r.member_id ?? 'none'}`} className="tx-item stat-row">
            <MemberStatBody stats={r} />
            <span className="muted" aria-hidden="true">›</span>
          </a>
        ))}
      </div>

      {added && <AddedCards cards={added} showMember={members.length > 0} />}
    </>
  );
}
