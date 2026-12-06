import { useRouter } from "expo-router";
import React from "react";
import { onboarding } from "../src/onboarding/storage";
import { Onboarding } from "../src/screens/Onboarding";

export default function OnboardingRoute() {
  const router = useRouter();
  return (
    <Onboarding
      onDone={async () => {
        await onboarding.markSeen();
        router.replace("/login");
      }}
    />
  );
}
