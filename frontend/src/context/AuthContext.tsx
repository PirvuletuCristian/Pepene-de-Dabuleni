import React, { createContext, useContext, useEffect, useState } from "react";
import { login as apiLogin, logout as apiLogout, checkAuth, AdminRole, Producer } from "../services/api";

interface AuthState {
  authenticated: boolean;
  userId: number | null;
  username: string | null;
  role: AdminRole | null;
  loading: boolean;
}

interface AuthContextValue extends AuthState {
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Maintainers can manage every location; admins only the ones they created. */
  canManage: (producer: Producer) => boolean;
}

const signedOut: AuthState = { authenticated: false, userId: null, username: null, role: null, loading: false };

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AuthState>({ ...signedOut, loading: true });

  useEffect(() => {
    checkAuth()
      .then((result) => {
        if (!result.authenticated) {
          setState(signedOut);
          return;
        }
        setState({
          authenticated: true,
          userId: result.userId ?? null,
          username: result.username ?? null,
          role: result.role ?? "admin",
          loading: false,
        });
      })
      .catch(() => {
        setState(signedOut);
      });
  }, []);

  const signIn = async (username: string, password: string) => {
    const result = await apiLogin(username, password);
    setState({
      authenticated: true,
      userId: result.userId,
      username: result.username,
      role: result.role ?? "admin",
      loading: false,
    });
  };

  const signOut = async () => {
    await apiLogout();
    setState(signedOut);
  };

  const canManage = (producer: Producer) =>
    state.role === "maintainer" || (state.userId !== null && producer.created_by === state.userId);

  return (
    <AuthContext.Provider value={{ ...state, signIn, signOut, canManage }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
