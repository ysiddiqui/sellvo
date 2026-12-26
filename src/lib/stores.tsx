// lib/stores.tsx
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useAuth } from "./auth";
import { supabase } from "./supabase";

export type Business = { id: string; name: string; owner_id: string; currency: string };
export type Store = { id: string; business_id: string; name: string; address: string };
type Data = { userId: string; businesses: Business[]; stores: Store[] };

type Stores = {
  businesses: Business[];
  ownedBusinesses: Business[];
  stores: Store[];
  selected: Store | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  select: (id: string) => void;
};

const cacheKey = (userId: string) => `stores_${userId}`;
const selectedKey = (userId: string) => `selected_store_${userId}`;

function readCache(userId: string): Data | null {
  const saved = localStorage.getItem(cacheKey(userId));
  return saved ? (JSON.parse(saved) as Data) : null;
}

const StoreContext = createContext<Stores | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const currentUser = useRef(userId);
  currentUser.current = userId;

  const [data, setData] = useState<Data | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      // Without a matching server session, keep the saved list
      const { data: auth } = await supabase.auth.getSession();
      if (auth.session?.user.id !== userId) {
        setError("Offline: showing saved stores.");
        return;
      }
      const [b, s] = await Promise.all([
        supabase.from("businesses").select("id, name, owner_id, currency").order("name"),
        supabase.from("stores").select("id, business_id, name, address").order("name"),
      ]);
      if (currentUser.current !== userId) return;
      const failed = b.error ?? s.error;
      if (failed) {
        setError(`Could not load stores: ${failed.message}`);
        return;
      }
      const next: Data = { userId, businesses: b.data ?? [], stores: s.data ?? [] };
      localStorage.setItem(cacheKey(userId), JSON.stringify(next));
      setData(next);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    setData(readCache(userId));
    setSelectedId(localStorage.getItem(selectedKey(userId)));
    reload();
  }, [userId, reload]);

  function select(id: string) {
    if (!userId) return;
    localStorage.setItem(selectedKey(userId), id);
    setSelectedId(id);
  }

  // Never show one user's data to another
  const mine = data && data.userId === userId ? data : null;
  const businesses = mine?.businesses ?? [];
  const stores = mine?.stores ?? [];

  return (
    <StoreContext.Provider
      value={{
        businesses,
        ownedBusinesses: businesses.filter((b) => b.owner_id === userId),
        stores,
        selected: stores.find((s) => s.id === selectedId) ?? null,
        loading,
        error,
        reload,
        select,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStores() {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStores must be used inside StoreProvider");
  return value;
}
