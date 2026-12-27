import { useSyncExternalStore } from "react";

export type SessionRole = "sender" | "courier";

export interface Session {
  userId: string;
  phone: string;
  at: number;
}

const key = (role: SessionRole): string => `nur.session.${role}`;
const listeners = new Set<() => void>();
const cache: Record<SessionRole, { raw: string | null; value: Session | null }> = {
  sender: { raw: null, value: null },
  courier: { raw: null, value: null },
};

function read(role: SessionRole): Session | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key(role));
  } catch {
    raw = null;
  }
  const c = cache[role];
  if (raw === c.raw) return c.value;
  let value: Session | null = null;
  try {
    value = raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    value = null;
  }
  cache[role] = { raw, value };
  return value;
}

export function setSession(role: SessionRole, session: Session | null): void {
  try {
    if (session) localStorage.setItem(key(role), JSON.stringify(session));
    else localStorage.removeItem(key(role));
  } catch {
    // ignore storage errors
  }
  listeners.forEach((l) => l());
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** The signed-in sender or courier for this browser (persists across visits). */
export function useSession(role: SessionRole): Session | null {
  return useSyncExternalStore(
    subscribe,
    () => read(role),
    () => null,
  );
}
