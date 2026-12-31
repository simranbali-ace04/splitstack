import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { isUnauthorizedError } from "../services/api.js";
import * as authService from "../services/authService.js";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authStatus, setAuthStatus] = useState("loading");
  const [sessionError, setSessionError] = useState("");
  const sessionRequestId = useRef(0);

  const restoreSession = useCallback(async () => {
    const requestId = ++sessionRequestId.current;
    setUser(null);
    setSessionError("");
    setAuthStatus("loading");

    try {
      const response = await authService.getCurrentUser();
      if (requestId !== sessionRequestId.current) return;

      if (response?.user && typeof response.user === "object") {
        setUser(response.user);
        setAuthStatus("authenticated");
      } else {
        setUser(null);
        setSessionError("The server returned an unexpected session response.");
        setAuthStatus("error");
      }
    } catch (error) {
      if (requestId !== sessionRequestId.current) return;

      if (isUnauthorizedError(error) || error?.status === 401) {
        setUser(null);
        setSessionError("");
        setAuthStatus("unauthenticated");
      } else {
        setUser(null);
        setSessionError(
          error?.message ||
            "Unable to verify your session. Please try again.",
        );
        setAuthStatus("error");
      }
    }
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const login = useCallback(async (credentials) => {
    sessionRequestId.current += 1;
    await authService.loginUser(credentials);
    const response = await authService.getCurrentUser();

    if (!response?.user || typeof response.user !== "object") {
      throw new Error("Unable to load your account after login.");
    }

    setUser(response.user);
    setSessionError("");
    setAuthStatus("authenticated");
    return response.user;
  }, []);

  const register = useCallback(async (details) => {
    return authService.registerUser(details);
  }, []);

  const logout = useCallback(async () => {
    sessionRequestId.current += 1;
    await authService.logoutUser();
    setUser(null);
    setSessionError("");
    setAuthStatus("unauthenticated");
  }, []);

  const value = useMemo(
    () => ({
      user,
      authStatus,
      sessionError,
      isAuthenticated: authStatus === "authenticated",
      isSessionLoading: authStatus === "loading",
      isSessionError: authStatus === "error",
      retrySession: restoreSession,
      login,
      register,
      logout,
    }),
    [user, authStatus, sessionError, restoreSession, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
