type AuthExpiredListener = () => void;

const listeners = new Set<AuthExpiredListener>();

export function onAuthExpired(listener: AuthExpiredListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitAuthExpired() {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // ignore listener failures; auth cleanup should still continue
    }
  }
}
