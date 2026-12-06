import { useRouter } from "expo-router";
import React from "react";
import { RoomCodeScreen } from "../src/screens/NotConnected";

export default function KodeKamar() {
  const router = useRouter();
  return <RoomCodeScreen onBack={() => router.back()} />;
}
