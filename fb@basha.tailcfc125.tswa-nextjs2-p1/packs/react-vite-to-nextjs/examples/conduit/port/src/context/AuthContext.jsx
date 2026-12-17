"use client";

import { createContext, useContext, useEffect, useState } from "react";
import "../helpers/api";
import getUser from "../services/getUser";

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

const authState = {
  headers: null,
  isAuth: false,
  loggedUser: {
    bio: null,
    email: "",
    image: null,
    token: "",
    username: "",
  },
};

function AuthProvider({ children }) {
  const [{ headers, isAuth, loggedUser }, setAuthState] = useState(authState);
  const [ready, setReady] = useState(false);

  // The original read localStorage while its module loaded. The server has no localStorage, so the first render (server and
  // browser) is signed out, and the saved session is read once after mount. `ready` tells the consumers that it was read.
  useEffect(() => {
    const loggedIn = JSON.parse(localStorage.getItem("loggedUser"));

    if (loggedIn) setAuthState(loggedIn);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!headers) return;

    getUser({ headers })
      .then((loggedUser) => setAuthState((prev) => ({ ...prev, loggedUser })))
      .catch(console.error);
  }, [headers, setAuthState]);

  return (
    <AuthContext.Provider
      value={{ headers, isAuth, loggedUser, ready, setAuthState }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export default AuthProvider;
