import * as SecureStore from "expo-secure-store";
import type { TokenStorage, Tokens } from "./session";

const KEY = "kosttertib.tokens";

/** Token disimpan di Keychain (iOS) / Keystore (Android), bukan penyimpanan biasa. */
export const secureTokenStorage: TokenStorage = {
  async get() {
    const raw = await SecureStore.getItemAsync(KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as Tokens;
    } catch {
      return null;
    }
  },
  async set(t) {
    await SecureStore.setItemAsync(KEY, JSON.stringify(t));
  },
  async clear() {
    await SecureStore.deleteItemAsync(KEY);
  },
};
