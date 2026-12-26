import { pbkdf2Async } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import { isAuthRetryableFetchError, isAuthSessionMissingError } from "@supabase/supabase-js";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { supabase } from "./supabase";

type User = { id: string; email: string };
type OfflineRecord = User & { salt: string; hash: string; lastOnline: number };

type Auth = {
  user: User | null;
  ready: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
};

const CURRENT_USER = "current_user";
const OFFLINE_LIMIT_MS = 7 * 24 * 60 * 60 * 1000;
const recordKey = (email: string) => `offline_${bytesToHex(utf8ToBytes(email))}`;

async function hashPassword(password: string, salt: string) {
  return bytesToHex(
    await pbkdf2Async(sha256, password, salt, { c: 10000, dkLen: 32 })
  );
}

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    restore().finally(() => setReady(true));
  }, []);

  async function restore() {
    const saved = await SecureStore.getItemAsync(CURRENT_USER);
    if (!saved) return;
    const current: User = JSON.parse(saved);
    const stored = await SecureStore.getItemAsync(recordKey(current.email));
    if (!stored) return;
    const record: OfflineRecord = JSON.parse(stored);
    if (Date.now() - record.lastOnline <= OFFLINE_LIMIT_MS) setUser(current);
    verify(current, record); // runs in the background
  }

  async function verify(current: User, record: OfflineRecord) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user.id !== current.id) return;

    const { error } = await supabase.auth.getUser();
    const key = recordKey(current.email);

    if (!error) {
      const updated = { ...record, lastOnline: Date.now() };
      await SecureStore.setItemAsync(key, JSON.stringify(updated));
      setUser(current);
    } else if (
      isAuthSessionMissingError(error) ||
      error.status === 401 ||
      error.status === 403
    ) {
      await SecureStore.deleteItemAsync(key);
      await signOut();
    }
  }

  async function start(next: User) {
    await SecureStore.setItemAsync(CURRENT_USER, JSON.stringify(next));
    setUser(next);
  }

  async function signIn(rawEmail: string, password: string) {
    const email = rawEmail.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (!error) {
      const salt = Crypto.randomUUID();
      const record: OfflineRecord = {
        id: data.user.id,
        email,
        salt,
        hash: await hashPassword(password, salt),
        lastOnline: Date.now(),
      };
      await SecureStore.setItemAsync(recordKey(email), JSON.stringify(record));
      await start({ id: record.id, email });
      return null;
    }

    // Only use the offline check when the server can't be reached
    if (!isAuthRetryableFetchError(error)) return error.message;

    const saved = await SecureStore.getItemAsync(recordKey(email));
    if (!saved) return "Connect to the internet for your first sign-in on this phone.";
    const record: OfflineRecord = JSON.parse(saved);
    if (Date.now() - record.lastOnline > OFFLINE_LIMIT_MS)
      return "Offline access has expired. Connect to the internet.";
    if ((await hashPassword(password, record.salt)) !== record.hash)
      return "Wrong password.";

    await start({ id: record.id, email });
    return null;
  }

  async function signOut() {
    await SecureStore.deleteItemAsync(CURRENT_USER);
    setUser(null);
    supabase.auth.signOut({ scope: "local" });
  }

  return (
    <AuthContext.Provider value={{ user, ready, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider");
  return auth;
}