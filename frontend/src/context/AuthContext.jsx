import { createContext, useContext, useEffect, useState } from "react";
import client from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("agroguard_token");
    if (!token) {
      setLoading(false);
      return;
    }
    client
      .get("/profile")
      .then((res) => setUser(res.data.user))
      .catch(() => localStorage.removeItem("agroguard_token"))
      .finally(() => setLoading(false));
  }, []);

  function login(token, userData) {
    localStorage.setItem("agroguard_token", token);
    setUser(userData);
  }

  function logout() {
    localStorage.removeItem("agroguard_token");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, setUser, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
