import { lastFour } from '../../shared/barcode';
import { todayTaipei } from '../../shared/dates';
import { dateLabel, money } from '../../shared/format';
import type { Card } from '../../shared/types';
import { useCards } from '../lib/cards';
import { memberName } from '../lib/me';

/** 加卡紀錄。showMember：列出是誰加的（個人頁不需要）。 */
export function AddedCards({ cards, showMember }: { cards: Card[]; showMember: boolean }) {
  const { members } = useCards();
  return (
    <>
      <h2>加卡紀錄（{cards.length} 張）</h2>
      {cards.length === 0 && <p className="muted">這段期間沒有加卡</p>}
      <div className="tx-group">
        {cards.map((c) => {
          const body = (
            <>
              <div className="tx-main">
                <span className="ellipsis">{c.name}{c.archived ? <span className="badge">已封存</span> : null}</span>
                <span className="muted small">
                  {dateLabel(todayTaipei(new Date(c.created_at)))}{showMember && ` · ${memberName(members, c.member_id)}加的`} · 末4碼 {lastFour(c.barcode1)}
                </span>
              </div>
              <span className="tx-amount">面額 {money(c.face_value)}</span>
            </>
          );
          // 已封存的卡沒有卡片頁可以開
          return c.archived
            ? <div key={c.id} className="tx-item">{body}</div>
            : <a key={c.id} href={`#/card/${c.id}`} className="tx-item">{body}</a>;
        })}
      </div>
    </>
  );
}
