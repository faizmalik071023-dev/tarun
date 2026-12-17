import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';

interface AdminProfile {
  email: string;
  displayName: string | null;
  role: string;
}

interface AuthContextValue {
  user: User | null;
  adminProfile: AdminProfile | null;
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  getAuthHeaders: () => Promise<Record<string, string>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const verifyAdminSession = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setAdminProfile(null);
      setAuthError(null);
      setLoading(false);
      return;
    }

    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/admin/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const profile = await res.json();
        setAdminProfile(profile);
        setAuthError(null);
      } else {
        const errBody = await res.json().catch(() => ({}));
        setAdminProfile(null);
        setAuthError(errBody.error || 'Administrator privileges are required to access this console.');
      }
    } catch {
      setAdminProfile(null);
      setAuthError('Unable to verify administrator session with the server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      verifyAdminSession(firebaseUser);
    });
    return () => unsubscribe();
  }, [verifyAdminSession]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      setUser(result.user);
      await verifyAdminSession(result.user);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Google Sign-In was cancelled or failed.';
      setAuthError(msg);
      setLoading(false);
    }
  }, [verifyAdminSession]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUser(null);
    setAdminProfile(null);
    setAuthError(null);
  }, []);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    if (!auth.currentUser) {
      throw new Error('You must be signed in as an administrator.');
    }
    const token = await auth.currentUser.getIdToken();
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        adminProfile,
        loading,
        authError,
        signInWithGoogle,
        logout,
        getAuthHeaders,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
