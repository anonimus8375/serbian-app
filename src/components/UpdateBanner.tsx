import { useRegisterSW } from 'virtual:pwa-register/react';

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
      <button className="btn small" onClick={() => updateServiceWorker(true)}>
        Reload
      </button>
      <button className="btn small ghost" onClick={() => setNeedRefresh(false)}>
        Later
      </button>
    </div>
  );
}
