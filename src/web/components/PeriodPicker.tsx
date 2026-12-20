import { PERIODS, type Period } from '../lib/period';

export function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <div className="row segmented">
      {PERIODS.map((p) => (
        <button key={p.id} type="button" className={`btn${value === p.id ? ' btn-primary' : ''}`} onClick={() => onChange(p.id)}>{p.label}</button>
      ))}
    </div>
  );
}
