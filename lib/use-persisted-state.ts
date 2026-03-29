import { useReducer, useEffect, useRef, useState, useCallback } from "react";

const STORAGE_PREFIX = "leadfish:";

function readStorage<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = localStorage.getItem(STORAGE_PREFIX + key);
    if (stored) return JSON.parse(stored) as T;
  } catch {}
  return null;
}

function writeStorage<T>(key: string, value: T) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {}
}

// ── Persisted reducer (for queue page) ──
// Initializes with defaultState on server+first render, then hydrates from localStorage after mount.

export function usePersistedReducer<S, A>(
  key: string,
  reducer: (state: S, action: A) => S,
  defaultState: S,
  sanitize?: (state: S) => S
): [S, React.ActionDispatch<[action: A]>] {
  const [state, dispatch] = useReducer(reducer, defaultState);
  const hydrated = useRef(false);

  // Hydrate from localStorage after first mount
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    const stored = readStorage<S>(key);
    if (stored) {
      const clean = sanitize ? sanitize(stored) : stored;
      // Dispatch a special HYDRATE action — we'll add it to the reducer
      // Instead, we'll use a workaround: dispatch multiple actions to rebuild state
      // Actually, the cleanest way: use a HYDRATE action
      (dispatch as unknown as (action: { type: "__HYDRATE__"; state: S }) => void)({
        type: "__HYDRATE__",
        state: clean,
      });
    }
  }, [key, sanitize]);

  // Save to localStorage on every state change (after hydration)
  useEffect(() => {
    if (!hydrated.current) return;
    writeStorage(key, state);
  }, [state, key]);

  return [state, dispatch];
}

// ── Persisted state (for trawl page) ──
// Renders with `initial` on server, hydrates from localStorage after mount to avoid mismatch.

export function usePersistedState<T>(key: string, initial: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(initial);
  const hydrated = useRef(false);

  // Hydrate after mount
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    const stored = readStorage<T>(key);
    if (stored) setValue(stored);
  }, [key]);

  // Persist on change (after hydration)
  useEffect(() => {
    if (!hydrated.current) return;
    writeStorage(key, value);
  }, [value, key]);

  return [value, setValue];
}
