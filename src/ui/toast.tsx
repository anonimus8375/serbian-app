import { useEffect, useState } from 'react';

type Listener = (message: string) => void;
const listeners = new Set<Listener>();

/** Shows a short message at the top of the screen. */
export function toast(message: string): void {
  for (const l of listeners) l(message);
}

export function Toaster() {
  const [message, setMessage] = useState<string | null>(null);
  const [key, setKey] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show: Listener = (m) => {
      setMessage(m);
      setKey((k) => k + 1);
      clearTimeout(timer);
      timer = setTimeout(() => setMessage(null), 3200);
    };
    listeners.add(show);
    return () => {
      listeners.delete(show);
      clearTimeout(timer);
    };
  }, []);

  if (!message) return null;
  return (
    <div key={key} className="toast" role="status" onClick={() => setMessage(null)}>
      {message}
    </div>
  );
}
