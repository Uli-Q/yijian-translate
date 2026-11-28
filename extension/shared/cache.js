(function (root) {
  'use strict';
  const C = root.YijianCore || require('./core.js');
  const TTL = 30 * 24 * 60 * 60 * 1000, MAX_ENTRIES = 2000, MAX_BYTES = 5 * 1024 * 1024;
  async function key(engine, input, config, cryptoImpl = crypto) {
    const raw = engine === 'basic' ? JSON.stringify([C.BASIC_PROVIDER, 'en|zh-Hans', input.selectedText]) : C.cacheKey(input, config);
    const digest = await cryptoImpl.subtle.digest('SHA-256', new TextEncoder().encode(raw));
    return `${engine}:${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')}`;
  }
  class Cache {
    constructor(storage, { now = Date.now, maxEntries = MAX_ENTRIES, maxBytes = MAX_BYTES, ttl = TTL } = {}) {
      this.storage = storage; this.now = now; this.maxEntries = maxEntries; this.maxBytes = maxBytes; this.ttl = ttl;
      this.enabled = true; this.epoch = 0; this.queue = Promise.resolve(); this.entries = null;
    }
    serial(action) { const next = this.queue.then(action); this.queue = next.catch(() => {}); return next; }
    async load() {
      if (this.entries) return;
      const stored = (await this.storage.get('translationCache')).translationCache;
      this.entries = new Map();
      for (const entry of Array.isArray(stored) ? stored : []) {
        if (!entry || typeof entry.key !== 'string' || !['basic', 'ai'].includes(entry.engine) || !Number.isFinite(entry.created) || !Number.isFinite(entry.used)) continue;
        try { this.entries.set(entry.key, { ...entry, result: C.cleanResult(entry.result) }); } catch { /* Discard damaged entries. */ }
      }
      this.prune();
    }
    bytes(entry) { return new TextEncoder().encode(JSON.stringify(entry)).length + 1; }
    prune() {
      const now = this.now();
      for (const [id, entry] of this.entries) if (entry.created > now || now - entry.created >= this.ttl) this.entries.delete(id);
      const sorted = [...this.entries.values()].sort((a, b) => a.used - b.used);
      let bytes = 2 + sorted.reduce((sum, entry) => sum + this.bytes(entry), 0);
      for (const entry of sorted) {
        if (this.entries.size <= this.maxEntries && bytes <= this.maxBytes) break;
        this.entries.delete(entry.key); bytes -= this.bytes(entry);
      }
    }
    async save() { await this.storage.set({ translationCache: [...this.entries.values()] }); }
    configure(enabled) {
      this.enabled = enabled;
      return enabled ? Promise.resolve() : this.clear();
    }
    get(id, { metadata = false } = {}) {
      return this.serial(async () => {
        if (!this.enabled) return null;
        await this.load(); this.prune();
        const entry = this.entries.get(id);
        if (entry) entry.used = this.now();
        await this.save();
        if (!entry) return null;
        return metadata ? { result: structuredClone(entry.result), expiresAt: entry.created + this.ttl } : structuredClone(entry.result);
      });
    }
    put(id, engine, result, epoch = this.epoch) {
      return this.serial(async () => {
        if (!this.enabled || epoch !== this.epoch) return;
        await this.load(); const now = this.now();
        this.entries.set(id, { key: id, engine, result: C.cleanResult(result), created: now, used: now });
        this.prune(); await this.save(); return now + this.ttl;
      });
    }
    clear() {
      this.epoch++;
      return this.serial(async () => { this.entries = new Map(); await this.save(); });
    }
    stats() { return this.serial(async () => { await this.load(); this.prune(); return { count: this.entries.size, bytes: 2 + [...this.entries.values()].reduce((sum, entry) => sum + this.bytes(entry), 0) }; }); }
  }
  root.YijianCache = { Cache, key, TTL, MAX_ENTRIES, MAX_BYTES };
  if (typeof module !== 'undefined') module.exports = { Cache, key, TTL, MAX_ENTRIES, MAX_BYTES };
})(globalThis);
