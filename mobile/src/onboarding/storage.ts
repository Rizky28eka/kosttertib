import AsyncStorage from "@react-native-async-storage/async-storage";
import { createOnboardingStore, type FlagStorage } from "./store";

const KEY = "kosttertib.onboarding.seen";
const storage: FlagStorage = {
  get: () => AsyncStorage.getItem(KEY),
  set: (v) => AsyncStorage.setItem(KEY, v),
  clear: () => AsyncStorage.removeItem(KEY),
};
export const onboarding = createOnboardingStore(storage);
