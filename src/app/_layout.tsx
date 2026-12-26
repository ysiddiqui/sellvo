// app/_layout.tsx
import { Stack } from "expo-router";
import { AuthProvider, useAuth } from "../lib/auth";
import { StoreProvider } from "../lib/stores";

function Screens() {
  const { user, ready } = useAuth();
  if (!ready) return null;

  return (
    <Stack>
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="index" options={{ title: "Sellvo" }} />
        <Stack.Screen name="new-store" options={{ title: "New store" }} />
      </Stack.Protected>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="sign-in" options={{ title: "Sign in" }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StoreProvider>
        <Screens />
      </StoreProvider>
    </AuthProvider>
  );
}
