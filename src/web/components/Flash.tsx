import { useCallback, useEffect, useRef, useState } from 'react';

/** 相機畫面以外的狀態列訊息，顯示 1 秒後消失。 */
export function useFlash(): [string | null, (msg: string) => void] {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const flash = useCallback((msg: string) => {
    setMessage(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), 1000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [message, flash];
}

export function Flash({ message }: { message: string | null }) {
  return <p className="flash" aria-live="polite">{message ?? ' '}</p>;
}
