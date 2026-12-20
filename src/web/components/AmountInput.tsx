interface Props {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}

/** 只收數字的金額輸入框（iPhone 會跳出數字鍵盤）。 */
export function AmountInput({ value, onChange, placeholder, autoFocus }: Props) {
  return (
    <input inputMode="numeric" pattern="[0-9]*" placeholder={placeholder} autoFocus={autoFocus}
      value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} />
  );
}

/** '' → null；否則轉成整數。 */
export const parseAmount = (v: string): number | null => (v === '' ? null : Number(v));
