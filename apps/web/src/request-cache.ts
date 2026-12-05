type Entry = { promise: Promise<unknown>; expires: number };

/** Page-local JSON reads only. Invalidation also detaches pre-change in-flight reads. */
export class RequestCache {
  private entries = new Map<string, Entry>();

  clear() {
    this.entries.clear();
  }

  private prune() {
    // Completed reference reads are bounded; pending reads are never evicted by size.
    for (const [key, entry] of this.entries) {
      if (entry.expires <= Date.now() || (this.entries.size > 100 && entry.expires !== Infinity)) this.entries.delete(key);
    }
  }

  async read<T>(key: string, load: () => Promise<T>, ttl = 0): Promise<T> {
    const found = this.entries.get(key);
    if (found && found.expires > Date.now()) return structuredClone(await found.promise) as T;
    const entry: Entry = { promise: Promise.resolve(), expires: Infinity };
    entry.promise = load().then((value) => {
      if (this.entries.get(key) === entry) {
        if (ttl > 0) {
          entry.expires = Date.now() + ttl;
          this.prune();
        }
        else this.entries.delete(key);
      }
      return value;
    }, (reason: unknown) => {
      if (this.entries.get(key) === entry) this.entries.delete(key);
      throw reason;
    });
    this.entries.set(key, entry);
    this.prune();
    return structuredClone(await entry.promise) as T;
  }
}
