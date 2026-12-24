import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '../ui/Button.tsx';

/** Looks for a new version when the app comes back to the front: on a phone it is seldom loaded from scratch. */
function lookForUpdates(registration: ServiceWorkerRegistration | undefined) {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registration?.update().catch(() => {}); // offline: next time
  });
}

/** Shows a banner when a new app version is ready; it applies only when tapped, never during a lesson. */
export function UpdateBanner({ hidden }: { hidden: boolean }) {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ onRegisteredSW: (_url, registration) => lookForUpdates(registration) });

  if (!needRefresh || hidden) return null;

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
