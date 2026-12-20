import { lastFour } from '../../shared/barcode';
import { money } from '../../shared/format';
import { useCards } from '../lib/cards';
import { localBalance } from '../lib/queue';

export function CardListPage() {
  const { cards, pending } = useCards();
  const active = cards.filter((c) => !c.archived);
  const total = active.reduce((sum, c) => sum + localBalance(c, pending), 0);

  return (
    <>
      <div className="card">
        <div className="muted small">合計</div>
        <div className="balance">{money(total)} 元</div>
        <div className="muted small">{active.length} 張卡</div>
        {active.length > 1 && <a href="#/checkout" className="btn block">多張結帳</a>}
      </div>
      {active.length === 0 && <p className="muted center-text">還沒有卡片，按右下「＋ 加卡」掃描第一張。</p>}
      <div className="tx-group">
        {active.map((c) => {
          const b = localBalance(c, pending);
          return (
            <a key={c.id} href={`#/card/${c.id}`} className={`tx-item${b === 0 ? ' faded' : ''}`}>
              <div className="tx-main">
                <span className="ellipsis">{c.name}</span>
                <span className="muted small">末4碼 {lastFour(c.barcode1)}{b === 0 && ' · 可封存'}</span>
              </div>
              <span className="tx-amount">{money(b)} 元</span>
            </a>
          );
        })}
      </div>
      <a href="#/add" className="btn btn-primary fab">＋ 加卡</a>
    </>
  );
}
