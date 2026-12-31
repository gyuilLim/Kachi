export function isLocalRequest(url: string, origin: string | undefined, fetchSite: string | undefined, allowedHosts: readonly string[] = []) {
  try {
    const parsed = new URL(url);
    if (!['127.0.0.1', 'localhost', '[::1]', ...allowedHosts].includes(parsed.hostname)) return false;
    if (origin && origin !== parsed.origin) return false;
    return fetchSite !== 'cross-site';
  } catch { return false; }
}
