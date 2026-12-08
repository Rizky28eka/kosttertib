/** Pengganti react-native untuk tes komponen di Node: elemen host sederhana yang bisa ditelusuri. */
import React from "react";

const host = (name: string) => {
  const C = ({ children, ...p }: Record<string, unknown> & { children?: React.ReactNode }) =>
    React.createElement(name, p, children);
  C.displayName = name;
  return C;
};

export const View = host("View");
export const Text = host("Text");
export const ScrollView = host("ScrollView");
export const Pressable = host("Pressable");
export const TextInput = host("TextInput");
export const KeyboardAvoidingView = host("KeyboardAvoidingView");
export const ActivityIndicator = host("ActivityIndicator");
export const Platform = { OS: "ios" };
export const StyleSheet = { create: <T,>(x: T) => x, absoluteFill: {} };
export const testState = { scheme: "light" as "light" | "dark" };
export const useColorScheme = () => testState.scheme;
export type TextInputProps = Record<string, unknown>;
export const Image = host("Image");
export const RefreshControl = host("RefreshControl");
