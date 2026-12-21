import type { IpcApi } from '../shared/types';

/**
 * Typed access to the Electron preload bridge.
 * In a plain browser (vite dev without electron) a clear error is thrown
 * instead of failing mysteriously.
 */
function getApi(): IpcApi {
  const api = (window as unknown as { api?: IpcApi }).api;
  if (!api) {
    throw new Error('Application bridge unavailable: this window must be opened by the desktop app.');
  }
  return api;
}

export const api: IpcApi = new Proxy({} as IpcApi, {
  get(_t, prop: string) {
    const a = getApi() as unknown as Record<string, unknown>;
    const group = a[prop];
    if (group && typeof group === 'object') return group;
    // allow api.settings etc.
    return group;
  },
});

/** Extract a clean message from any thrown value (IPC errors arrive as Error). */
export function errMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === 'string') return e;
  return 'Unexpected error occurred';
}
