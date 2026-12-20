import { money } from '../../shared/format';
import type { MemberStats } from '../../shared/types';
import { usage } from '../lib/usage';

/** 一位使用者的統計摘要：期間花費、累計花費占儲值的比例、次數。 */
export function MemberStatBody({ stats: r }: { stats: MemberStats }) {
  const u = usage(r.total_spent, r.total_face);
  return (
    <div className="tx-main">
      <div className="row between">
        <strong className="ellipsis">{r.name}</strong>
        <span className="tx-amount">{money(r.spent)} 元</span>
      </div>
      <div className="stat-bar"><div className={u.over ? 'over' : undefined} style={{ width: `${u.width}%` }} /></div>
      <span className={`small${u.over ? ' stat-over' : ' muted'}`}>
        累計花費 {money(r.total_spent)}／儲值 {money(r.total_face)} 元{u.percent !== null && `（${money(u.percent)}%）`}
      </span>
      <span className="muted small">
        扣款 {r.spend_count} 次 · 加卡 {r.cards_added} 張{r.cards_added > 0 && `（面額 ${money(r.face_added)} 元）`}
      </span>
    </div>
  );
}
