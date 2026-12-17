import React from "react";
import { createContext, useEffect, useState } from "react";
import { handleGetMeFunction } from "../api.js";
export const UserContext = createContext(null);
export function UserProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user")) || null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(
    Boolean(localStorage.getItem("token")),
  );
  useEffect(() => {
    let active = true;
    if (localStorage.getItem("token")) {
      handleGetMeFunction()
        .then((res) => {
          if (active) {
            setUser(res.data.user);
            localStorage.setItem("user", JSON.stringify(res.data.user));
          }
        })
        .catch(() => {
          if (active) {
            setUser(null);
            localStorage.removeItem("user");
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }
    return () => {
      active = false;
    };
  }, []);
  function login(data) {
    setUser(data.user);
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));
  }
  function logout() {
    setUser(null);
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  }
  return (
    <UserContext.Provider value={{ user, setUser, login, logout, loading }}>
      {children}
    </UserContext.Provider>
  );
}
