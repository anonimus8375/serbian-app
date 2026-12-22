import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '../ui/Button.tsx';

/** Shows a banner when a new app version is ready; it applies only when tapped. */
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div className="banner" role="status">
      <span>A new version is ready.</span>
      <Button size="s" onClick={() => updateServiceWorker(true)}>
        Reload
      </Button>
      <Button size="s" variant="ghost" onClick={() => setNeedRefresh(false)}>
        Later
      </Button>
    </div>
  );
}
