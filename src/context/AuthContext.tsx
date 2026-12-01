import {
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ADMIN_EMAIL } from '../constants/restaurant';
import { auth, db, googleProvider, isFirebaseConfigured } from '../firebase';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  isUnverifiedAdminEmail: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  sendAdminVerificationEmail: () => Promise<void>;
  refreshAuthSession: () => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasAdminDoc, setHasAdminDoc] = useState(false);
  const [emailVerifiedState, setEmailVerifiedState] = useState(false);

  const checkAdminDoc = useCallback(async (uid: string): Promise<boolean> => {
    if (!isFirebaseConfigured) return false;
    try {
      const snap = await getDoc(doc(db, 'admins', uid));
      return snap.exists();
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      if (!nextUser) {
        setUser(null);
        setEmailVerifiedState(false);
        setHasAdminDoc(false);
        setLoading(false);
        return;
      }

      setLoading(true);
      setUser(nextUser);
      setEmailVerifiedState(Boolean(nextUser.emailVerified));

      const matchesAdminEmail =
        nextUser.email?.trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();

      if (matchesAdminEmail && nextUser.emailVerified) {
        setHasAdminDoc(false);
        setLoading(false);
        return;
      }

      const docExists = await checkAdminDoc(nextUser.uid);
      if (!active) return;
      setHasAdminDoc(docExists);
      setLoading(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [checkAdminDoc]);

  const matchesAdminEmail = Boolean(
    user && user.email?.trim().toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  const isAdmin = Boolean(
    user && ((matchesAdminEmail && emailVerifiedState) || hasAdminDoc)
  );

  const isUnverifiedAdminEmail = Boolean(
    user && matchesAdminEmail && !emailVerifiedState && !hasAdminDoc
  );

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const sendAdminVerificationEmail = async () => {
    if (!auth.currentUser) {
      throw new Error('لا يوجد حساب مسجل حالياً.');
    }
    await sendEmailVerification(auth.currentUser);
  };

  const refreshAuthSession = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    await auth.currentUser.getIdToken(true);
    const verified = Boolean(auth.currentUser.emailVerified);
    setEmailVerifiedState(verified);
    const docExists = await checkAdminDoc(auth.currentUser.uid);
    setHasAdminDoc(docExists);
    const emailMatches =
      auth.currentUser.email?.trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();
    return (emailMatches && verified) || docExists;
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        isUnverifiedAdminEmail,
        signInWithGoogle,
        signInWithEmail,
        sendAdminVerificationEmail,
        refreshAuthSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
