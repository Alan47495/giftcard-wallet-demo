import { useCards } from '../lib/cards';

interface Props { label: string; value: number | null; onChange: (id: number | null) => void }

/** 選擇使用者。還沒建立任何使用者時不顯示。 */
export function MemberPicker({ label, value, onChange }: Props) {
  const { members } = useCards();
  if (members.length === 0) return null;
  return (
    <label className="field"><span>{label}</span>
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
        <option value="">未指定</option>
        {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
    </label>
  );
}
