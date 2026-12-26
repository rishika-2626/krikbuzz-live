import { createContext, useContext } from "react";

import type {
  User,
  LoginInput,
  SignupInput,
} from "../types/auth";

interface AuthContextValue {
  user: User | null;
  token: string | null;
  initializing: boolean;
  sessionError: string | null;

  isAuthenticated: boolean;
  isFan: boolean;
  isAdmin: boolean;

  login: (input: LoginInput) => Promise<void>;
  signup: (input: SignupInput) => Promise<void>;
  logout: () => void;
  retrySession: () => void;

  authenticatedRequest: <T>(
    path: string,
    options?: RequestInit
  ) => Promise<T>;
}

export const AuthContext =
  createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used within AuthProvider"
    );
  }

  return context;
}