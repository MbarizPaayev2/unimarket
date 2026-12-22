import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { api, type AuthSession, type Message, type Profile } from '../lib/api';

type MessageListener = (msg: Message) => void;

interface AuthContextValue {
  session: AuthSession | null;
  profile: Profile | null;
  userId: string | null;
  isVerified: boolean;
  isAdmin: boolean;
  loading: boolean;
  unreadCount: number;
  favoriteIds: Set<string>;
  refreshSession: () => Promise<void>;
  setUnreadCount: (count: number) => void;
  toggleFavorite: (listingId: string) => Promise<boolean>;
  subscribeToMessages: (listener: MessageListener) => () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  const favoriteIdsRef = useRef<Set<string>>(favoriteIds);
  favoriteIdsRef.current = favoriteIds;

  const sessionRef = useRef<AuthSession | null>(session);
  sessionRef.current = session;

  // Single centralized realtime listener registry (prevents duplicate SSE / channel collisions)
  const messageListenersRef = useRef<Set<MessageListener>>(new Set());

  const subscribeToMessages = useCallback((listener: MessageListener) => {
    messageListenersRef.current.add(listener);
    return () => {
      messageListenersRef.current.delete(listener);
    };
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const s = await api.getSession();
      setSession(s);
      setUnreadCount(s?.unread_count ?? 0);
      if (s) {
        try {
          const ids = await api.getFavoriteIds();
          setFavoriteIds(new Set(ids));
        } catch {
          setFavoriteIds(new Set());
        }
      } else {
        setFavoriteIds(new Set());
      }
    } catch {
      setSession(null);
      setUnreadCount(0);
      setFavoriteIds(new Set());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  // One realtime subscription per signed-in user; fans out to unread badge + active chat listeners
  useEffect(() => {
    const uid = session?.user.id;
    if (!uid) return;
    const unsubscribe = api.subscribeMessages((msg) => {
      if (msg.sender_id !== uid) {
        setUnreadCount((prev) => prev + 1);
      }
      for (const listener of messageListenersRef.current) {
        listener(msg);
      }
    });
    return unsubscribe;
  }, [session?.user.id]);

  // Stable callback using refs (avoids recreating toggleFavorite on every favorite toggle)
  const toggleFavorite = useCallback(async (listingId: string) => {
    if (!sessionRef.current) return false;
    const isFav = favoriteIdsRef.current.has(listingId);
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (isFav) next.delete(listingId);
      else next.add(listingId);
      return next;
    });
    try {
      if (isFav) await api.removeFavorite(listingId);
      else await api.addFavorite(listingId);
      return true;
    } catch {
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (isFav) next.add(listingId);
        else next.delete(listingId);
        return next;
      });
      return false;
    }
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    setSession(null);
    setUnreadCount(0);
    setFavoriteIds(new Set());
  }, []);

  const profile = session?.profile ?? null;
  const userId = session?.user.id ?? null;
  const isVerified = profile?.verification_status === 'verified';
  const isAdmin = profile?.role === 'admin';

  const value = useMemo(
    () => ({
      session,
      profile,
      userId,
      isVerified,
      isAdmin,
      loading,
      unreadCount,
      favoriteIds,
      refreshSession,
      setUnreadCount,
      toggleFavorite,
      subscribeToMessages,
      logout,
    }),
    [
      session,
      profile,
      userId,
      isVerified,
      isAdmin,
      loading,
      unreadCount,
      favoriteIds,
      refreshSession,
      toggleFavorite,
      subscribeToMessages,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
