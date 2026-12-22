
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";

import type {
  ReactNode,
} from "react";

import type {
  User,
  LoginInput,
  SignupInput,
  AuthResponse,
} from "../types/auth";

import {
  login as loginRequest,
  signup as signupRequest,
  fetchCurrentUser,
} from "../services/auth.service";

import {
  ApiError,
  apiRequest,
} from "../services/api";

import {
  getStoredToken,
  storeToken,
  removeStoredToken,
} from "../utils/auth-storage";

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

const AuthContext =
  createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [token, setToken] =
    useState<string | null>(getStoredToken);

  const [user, setUser] =
    useState<User | null>(null);

  const [initializing, setInitializing] =
    useState(Boolean(token));

  const [sessionError, setSessionError] =
    useState<string | null>(null);

  const [retryCount, setRetryCount] =
    useState(0);

  const tokenRef = useRef(token);

  const sessionVersion = useRef(0);

  const logout = useCallback(() => {
    sessionVersion.current += 1;
    tokenRef.current = null;

    removeStoredToken();

    setToken(null);
    setUser(null);
    setInitializing(false);
    setSessionError(null);
  }, []);

  // Restore and validate an existing session.
  useEffect(() => {
    if (!token) {
      setInitializing(false);
      return;
    }

    const controller = new AbortController();

    const version = sessionVersion.current;

    async function restoreSession() {
      setInitializing(true);
      setSessionError(null);

      try {
        const response = await fetchCurrentUser(
          token!,
          controller.signal
        );

        if (
          controller.signal.aborted ||
          version !== sessionVersion.current
        ) {
          return;
        }

        setUser(response.user);
      } catch (error) {
        if (
          controller.signal.aborted ||
          version !== sessionVersion.current
        ) {
          return;
        }

        if (
          error instanceof ApiError &&
          error.status === 401
        ) {
          logout();
          return;
        }

        setSessionError(
          "Unable to verify your session. Please try again."
        );
      } finally {
        if (
          !controller.signal.aborted &&
          version === sessionVersion.current
        ) {
          setInitializing(false);
        }
      }
    }

    void restoreSession();

    return () => {
      controller.abort();
    };
  }, [token, retryCount, logout]);

  function applySession(
    response: AuthResponse
  ) {
    sessionVersion.current += 1;
    tokenRef.current = response.token;

    storeToken(response.token);

    setUser(response.user);
    setToken(response.token);
    setSessionError(null);
    setInitializing(false);
  }

  async function login(
    input: LoginInput
  ): Promise<void> {
    const version = ++sessionVersion.current;

    const response = await loginRequest(input);

    if (version !== sessionVersion.current) {
      return;
    }

    applySession(response);
  }

  async function signup(
    input: SignupInput
  ): Promise<void> {
    const version = ++sessionVersion.current;

    const response = await signupRequest(input);

    if (version !== sessionVersion.current) {
      return;
    }

    applySession(response);
  }

  function retrySession() {
    setRetryCount((count) => count + 1);
  }

  const authenticatedRequest = useCallback(
    async <T,>(
      path: string,
      options: RequestInit = {}
    ): Promise<T> => {
      const currentToken = tokenRef.current;

      if (!currentToken) {
        throw new Error(
          "Please sign in to continue."
        );
      }

      const headers = new Headers(
        options.headers
      );

      headers.set(
        "Authorization",
        `Bearer ${currentToken}`
      );

      try {
        return await apiRequest<T>(
          path,
          {
            ...options,
            headers,
          }
        );
      } catch (error) {
        // Do not invalidate a newer session
        // because an older request failed.
        if (
          error instanceof ApiError &&
          error.status === 401 &&
          tokenRef.current === currentToken
        ) {
          logout();
        }

        throw error;
      }
    },
    [logout]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        initializing,
        sessionError,

        isAuthenticated: Boolean(user && token),
        isFan: user?.role === "FAN",
        isAdmin: user?.role === "ADMIN",

        login,
        signup,
        logout,
        retrySession,
        authenticatedRequest,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used within AuthProvider"
    );
  }

  return context;
}
