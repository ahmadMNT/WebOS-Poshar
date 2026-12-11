/** The only place the app talks to playlist servers. */
import { t } from '../i18n';

export function proxied(url: string): string {
  // A desktop browser blocks most IPTV servers (CORS), so `npm run dev` goes through a local proxy.
  // The packaged TV app calls the server directly.
  if (import.meta.env.DEV && /^https?:\/\//i.test(url) && !url.startsWith(location.origin)) {
    return `/__proxy?url=${encodeURIComponent(url)}`;
  }
  return url;
}

export async function getText(url: string, timeoutMs = 60000): Promise<string> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const response = await fetch(proxied(url), { signal: abort.signal });
    if (!response.ok) throw new Error(t('errorStatus', { status: response.status }));
    return await response.text();
  } catch (error) {
    if (abort.signal.aborted) throw new Error(t('errorSlow'));
    if (error instanceof TypeError) throw new Error(t('errorReach'));
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function getJson(url: string): Promise<unknown> {
  const body = await getText(url);
  try {
    return JSON.parse(body);
  } catch {
    throw new Error(t('errorAnswer'));
  }
}
