import { useEffect, useState } from 'react';
import { dayKey } from '../progress/dates.ts';

/** Today as "YYYY-MM-DD", up to date also when the app is opened again the next morning without reloading. */
export function useToday(): string {
  const [today, setToday] = useState(dayKey);
  useEffect(() => {
    const look = () => setToday(dayKey());
    const timer = setInterval(look, 60_000);
    document.addEventListener('visibilitychange', look);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, []);
  return today;
}
