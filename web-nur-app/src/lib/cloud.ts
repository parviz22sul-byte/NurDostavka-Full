import { sync, type PushRecord } from "./api";
import type { PulledRecord } from "./types";

const CACHE_KEY = "nur.cloud.v1";
const POLL_MS = 5000;

type Listener = () => void;

/**
 * In-browser mirror of the shared `records` table — the web twin of the
 * Android AppViewModel sync loop. Records are kept per collection, local
 * writes apply instantly and are pushed (last-write-wins by client time),
 * and a 5-second poll pulls changes made on phones / in the admin panel.
 */
class CloudStore {
  private collections = new Map<string, Map<string, Record<string, unknown>>>();
  private version = 0;
  private pending: PushRecord[] = [];
  private listeners = new Set<Listener>();
  private syncing = false;
  private resyncRequested = false;
  private timer: number | null = null;

  revision = 0;
  loaded = false;
  online = true;

  constructor() {
    this.restore();
  }

  subscribe = (fn: Listener): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getRevision = (): number => this.revision;

  private emit(): void {
    this.revision += 1;
    this.listeners.forEach((l) => l());
  }

  list<T>(collection: string): T[] {
    const map = this.collections.get(collection);
    if (!map) return [];
    return Array.from(map.values()) as T[];
  }

  get<T>(collection: string, id: string): T | undefined {
    return this.collections.get(collection)?.get(id) as T | undefined;
  }

  /** Writes a record locally and queues it for the cloud. */
  put(collection: string, id: string, data: Record<string, unknown>): void {
    this.apply(collection, id, data);
    this.pending.push({ collection, recordId: id, clientUpdatedAt: Date.now(), data });
    this.persist();
    this.emit();
    void this.syncNow();
  }

  private apply(collection: string, id: string, data: Record<string, unknown>): void {
    let map = this.collections.get(collection);
    if (!map) {
      map = new Map();
      this.collections.set(collection, map);
    }
    map.set(id, data);
  }

  start(): void {
    if (this.timer != null) return;
    void this.syncNow();
    this.timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void this.syncNow();
    }, POLL_MS);
    document.addEventListener("visibilitychange", this.onVisible);
    window.addEventListener("online", this.onVisible);
  }

  private onVisible = (): void => {
    if (document.visibilityState === "visible") void this.syncNow();
  };

  /** One push+pull round trip. Concurrent calls coalesce into a follow-up run. */
  async syncNow(): Promise<void> {
    if (this.syncing) {
      this.resyncRequested = true;
      return;
    }
    this.syncing = true;
    const batch = this.pending;
    this.pending = [];
    try {
      const resp = await sync(this.version, batch);
      const pendingKeys = new Set(this.pending.map((p) => `${p.collection}:${p.recordId}`));
      resp.records.forEach((r: PulledRecord) => {
        // A newer local edit waiting to be pushed wins over what we just pulled.
        if (pendingKeys.has(`${r.collection}:${r.recordId}`)) return;
        this.apply(r.collection, r.recordId, r.data ?? {});
      });
      // Server data was reset (restore from backup) — start over from scratch.
      if (resp.serverVersion < this.version) {
        this.version = 0;
        this.collections.clear();
        this.resyncRequested = true;
      } else {
        this.version = resp.version;
      }
      this.online = true;
      this.loaded = true;
      this.persist();
      this.emit();
    } catch (e) {
      console.warn("[cloud] sync failed", e instanceof Error ? e.message : e);
      // Put the batch back so nothing written offline is lost.
      this.pending = [...batch, ...this.pending];
      if (this.online) {
        this.online = false;
        this.emit();
      }
    } finally {
      this.syncing = false;
      if (this.resyncRequested) {
        this.resyncRequested = false;
        void this.syncNow();
      }
    }
  }

  private persist(): void {
    try {
      const collections: Record<string, Record<string, Record<string, unknown>>> = {};
      this.collections.forEach((map, name) => {
        // Large, irrelevant-to-users collections are not cached.
        if (name === "access_log" || name === "fcm_tokens" || name.startsWith("_")) return;
        collections[name] = Object.fromEntries(map);
      });
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ version: this.version, collections, pending: this.pending }),
      );
    } catch {
      // Storage full / private mode — the app still works from memory.
    }
  }

  private restore(): void {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        version: number;
        collections: Record<string, Record<string, Record<string, unknown>>>;
        pending?: PushRecord[];
      };
      this.version = parsed.version ?? 0;
      Object.entries(parsed.collections ?? {}).forEach(([name, recs]) => {
        this.collections.set(name, new Map(Object.entries(recs)));
      });
      this.pending = parsed.pending ?? [];
      this.loaded = this.version > 0;
    } catch {
      localStorage.removeItem(CACHE_KEY);
    }
  }
}

export const cloud = new CloudStore();
