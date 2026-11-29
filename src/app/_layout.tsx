import { Inter_800ExtraBold } from "@expo-google-fonts/inter";
import { InstrumentSerif_400Regular } from "@expo-google-fonts/instrument-serif";
import {
  PlayfairDisplay_500Medium,
  PlayfairDisplay_600SemiBold,
  useFonts,
} from "@expo-google-fonts/playfair-display";
import { Redirect, Stack, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { C } from "@/components/theme";
import { WebShell } from "@/components/WebShell";
import "@/lib/webAlert";
import { AuthProvider } from "@/lib/api";
import { StoreProvider, useStore } from "@/lib/store";

SplashScreen.preventAutoHideAsync().catch(() => {});

function Gate() {
  const { ready, data } = useStore();
  const [fontsLoaded] = useFonts({
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_500Medium,
    InstrumentSerif_400Regular,
    Inter_800ExtraBold,
  });
  const segments = useSegments();

  useEffect(() => {
    if (ready && fontsLoaded) SplashScreen.hideAsync().catch(() => {});
  }, [ready, fontsLoaded]);

  if (!ready || !fontsLoaded) return null;
  const inOnboarding = segments[0] === "onboarding";
  if (!data.onboarded && !inOnboarding) return <Redirect href="/onboarding" />;

  return (
    <WebShell>
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: C.bg },
          headerTintColor: C.ink,
          headerTitleStyle: { fontWeight: "600" },
          headerBackButtonDisplayMode: "minimal",
          contentStyle: { backgroundColor: C.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="onboarding"
          options={{ headerShown: false, gestureEnabled: false }}
        />
        <Stack.Screen
          name="listing/new"
          options={{ presentation: "modal", title: "Listing" }}
        />
        <Stack.Screen name="listing/[id]" options={{ title: "" }} />
        <Stack.Screen
          name="post/[id]"
          options={{
            headerShown: false,
            contentStyle: { backgroundColor: C.editor },
          }}
        />
        <Stack.Screen name="brand" options={{ title: "Brand kit" }} />
        <Stack.Screen
          name="studio/[id]"
          options={{ title: "AI Photo Studio" }}
        />
        <Stack.Screen name="design/[id]" options={{ headerShown: false }} />
        <Stack.Screen
          name="account"
          options={{ presentation: "modal", title: "Account" }}
        />
        <Stack.Screen
          name="page/new"
          options={{ presentation: "modal", title: "New lead page" }}
        />
        <Stack.Screen name="page/[id]" options={{ title: "Lead page" }} />
        <Stack.Screen name="lead/[id]" options={{ title: "Lead" }} />
        <Stack.Screen name="reel/[id]" options={{ title: "Reel" }} />
        <Stack.Screen
          name="publish"
          options={{ presentation: "modal", title: "Post" }}
        />
        <Stack.Screen name="social" options={{ title: "Posting & auto-DMs" }} />
        <Stack.Screen name="brain" options={{ title: "Brand Brain" }} />
        <Stack.Screen
          name="insights"
          options={{ title: "Instagram insights" }}
        />
        <Stack.Screen
          name="report"
          options={{ presentation: "modal", title: "Monthly report" }}
        />
        <Stack.Screen
          name="legal/privacy"
          options={{ title: "Privacy Policy" }}
        />
        <Stack.Screen name="legal/terms" options={{ title: "Terms of Use" }} />
      </Stack>
    </WebShell>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}>
      <StoreProvider>
        <AuthProvider>
          <StatusBar style="dark" />
          <Gate />
        </AuthProvider>
      </StoreProvider>
    </GestureHandlerRootView>
  );
}
