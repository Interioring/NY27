// The sender's health check, kept apart from sender.ts (which reads the build's env) so tests can run it.

/** True only when the sender at `url` answers /health with { ok: true } within `timeoutMs`. */
export async function probeSender(url: string, fetcher: typeof fetch = fetch, timeoutMs = 3000): Promise<boolean> {
  if (!url) return false;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const res = await fetcher(`${url}/health`, { signal: abort.signal, cache: "no-store" });
    if (!res.ok) return false;
    const body = (await res.json().catch(() => null)) as { ok?: unknown } | null;
    return body?.ok === true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
