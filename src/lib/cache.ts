const entries = new Map<string, { expires: number; value: Promise<any> }>();
export function cached<T>(
  key: string,
  load: () => Promise<T>,
  ttl = 120000,
): Promise<T> {
  const hit = entries.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const entry = {
    expires: Date.now() + ttl,
    value: Promise.resolve().then(load),
  };
  entries.set(key, entry);
  entry.value.catch(() => {
    if (entries.get(key) === entry) entries.delete(key);
  });
  return entry.value;
}
export function clearPublicCache() {
  entries.clear();
}
