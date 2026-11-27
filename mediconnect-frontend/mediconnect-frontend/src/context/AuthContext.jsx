import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { authService } from "../services/authService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("mediconnect_user")); }
    catch { return null; }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem("mediconnect_token");
    if (!token) {
      setLoading(false);
      return;
    }
    authService.me()
      .then((data) => {
        if (!active) return;
        const currentUser = data?.user || data;
        setUser(currentUser);
        localStorage.setItem("mediconnect_user", JSON.stringify(currentUser));
      })
      .catch(() => {
        if (!active) return;
        localStorage.removeItem("mediconnect_token");
        localStorage.removeItem("mediconnect_user");
        setUser(null);
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const login = async (credentials, expectedRole) => {
    const result = await authService.login({ ...credentials, expectedRole });
    const token = result.token || result.data?.token;
    const currentUser = result.user || result.data?.user;
    if (!token || !currentUser) {
      throw new Error("The server did not return a valid sign-in session. Please try again.");
    }
    if (currentUser.role !== expectedRole) {
      throw new Error("Choose the account type that matches your account.");
    }

    localStorage.setItem("mediconnect_token", token);
    setUser(currentUser);
    localStorage.setItem("mediconnect_user", JSON.stringify(currentUser));
    return result;
  };

  const register = (payload) => authService.register(payload);

  const logout = async () => {
    try { await authService.logout(); } catch { /* local logout still proceeds */ }
    localStorage.removeItem("mediconnect_token");
    localStorage.removeItem("mediconnect_user");
    setUser(null);
  };

  const value = useMemo(
    () => ({ user, loading, login, register, logout, setUser }),
    [user, loading]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
