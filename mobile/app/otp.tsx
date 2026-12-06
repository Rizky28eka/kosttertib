import { useRouter } from "expo-router";
import React from "react";
import { OtpScreen } from "../src/screens/NotConnected";

export default function Otp() {
  const router = useRouter();
  return <OtpScreen onBack={() => router.back()} />;
}
