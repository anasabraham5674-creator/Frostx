/**
 * Where is this build running?
 *
 * Inside the packaged Android app the WebView runs on a local origin and fetches
 * go through Capacitor's native bridge, so a request to the board carries the
 * key header without a CORS preflight and `http://` is not mixed content. In a
 * browser neither is true, which decides whether the LAN channel may command.
 */

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
}

export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const capacitor = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  if (!capacitor) return false;
  if (typeof capacitor.isNativePlatform === 'function') return capacitor.isNativePlatform();
  if (typeof capacitor.getPlatform === 'function') return capacitor.getPlatform() !== 'web';
  return false;
}
