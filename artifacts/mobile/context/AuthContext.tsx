import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { apiFetch } from "@/lib/api";
import {
  decryptPrivateKey,
  encryptPrivateKey,
  generateKeyPair,
  type PrivateKey,
} from "@/lib/crypto";

export type User = {
  id: number;
  username: string;
  email: string;
  avatarUrl: string | null;
};

type AuthState =
  | { status: "loading" }
  | { status: "unauthenticated" }
  | {
      status: "authenticated";
      user: User;
      token: string;
      privateKey: PrivateKey;
    };

type AuthContextValue = {
  state: AuthState;
  login: (email: string, password: string) => Promise<void>;
  register: (
    username: string,
    email: string,
    password: string,
    code: string
  ) => Promise<void>;
  sendCode: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (user: User) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  useEffect(() => {
    restoreSession();
  }, []);

  async function restoreSession() {
    try {
      const token = await AsyncStorage.getItem("auth_token");
      const encryptedKey = await AsyncStorage.getItem("encrypted_private_key");
      const password = await AsyncStorage.getItem("user_password");

      if (!token || !encryptedKey || !password) {
        setState({ status: "unauthenticated" });
        return;
      }

      const user = await apiFetch<User>("/api/users/me");
      const privateKey = await decryptPrivateKey(encryptedKey, password);

      setState({ status: "authenticated", user, token, privateKey });
    } catch {
      setState({ status: "unauthenticated" });
    }
  }

  const sendCode = useCallback(async (email: string) => {
    await apiFetch("/api/auth/send-code", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await apiFetch<{
      token: string;
      encryptedPrivateKey: string;
    }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    await AsyncStorage.setItem("auth_token", result.token);
    await AsyncStorage.setItem(
      "encrypted_private_key",
      result.encryptedPrivateKey
    );
    await AsyncStorage.setItem("user_password", password);

    const privateKey = await decryptPrivateKey(
      result.encryptedPrivateKey,
      password
    );

    const user = await apiFetch<User>("/api/users/me", {
      headers: { Authorization: `Bearer ${result.token}` },
    });

    setState({
      status: "authenticated",
      user,
      token: result.token,
      privateKey,
    });
  }, []);

  const register = useCallback(
    async (
      username: string,
      email: string,
      password: string,
      code: string
    ) => {
      const keyPair = await generateKeyPair();
      const encryptedPrivateKey = await encryptPrivateKey(
        keyPair.privateKeyBase64,
        password
      );

      const result = await apiFetch<{
        token: string;
        encryptedPrivateKey: string;
      }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          username,
          email,
          password,
          code,
          publicKey: keyPair.publicKeyBase64,
          encryptedPrivateKey,
        }),
      });

      await AsyncStorage.setItem("auth_token", result.token);
      await AsyncStorage.setItem(
        "encrypted_private_key",
        result.encryptedPrivateKey
      );
      await AsyncStorage.setItem("user_password", password);

      const privateKey = await decryptPrivateKey(
        result.encryptedPrivateKey,
        password
      );

      const user = await apiFetch<User>("/api/users/me", {
        headers: { Authorization: `Bearer ${result.token}` },
      });

      setState({
        status: "authenticated",
        user,
        token: result.token,
        privateKey,
      });
    },
    []
  );

  const logout = useCallback(async () => {
    await AsyncStorage.multiRemove([
      "auth_token",
      "encrypted_private_key",
      "user_password",
    ]);
    setState({ status: "unauthenticated" });
  }, []);

  const updateUser = useCallback((user: User) => {
    setState((prev) => {
      if (prev.status !== "authenticated") return prev;
      return { ...prev, user };
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{ state, login, register, sendCode, logout, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}

export function useAuthUser() {
  const { state } = useAuth();
  if (state.status !== "authenticated") throw new Error("Not authenticated");
  return state;
}
