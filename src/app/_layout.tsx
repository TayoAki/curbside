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
import { Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { C } from "@/components/theme";
import { WebShell } from "@/components/WebShell";
import "@/lib/webAlert";
import { apiEnabled, AuthProvider, useAuth } from "@/lib/api";
import { CloudSync, useCloud } from "@/lib/sync";
import { StoreProvider, useStore } from "@/lib/store";

SplashScreen.preventAutoHideAsync().catch(() => {});

function Gate() {
  const { ready, data } = useStore();
  const { ready: authReady, user } = useAuth();
  const cloud = useCloud();
  const [fontsLoaded] = useFonts({ PlayfairDisplay_600SemiBold, PlayfairDisplay_500Medium, InstrumentSerif_400Regular, Inter_800ExtraBold });
  const segments = useSegments();
  const loading = !ready || !fontsLoaded || (apiEnabled && !authReady) || !cloud.ready;

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync().catch(() => {});
  }, [loading]);

  if (loading) return null;
  const seg = segments[0] as string | undefined;
  const open = seg === 'welcome' || seg === 'legal';
  // The web app needs an account (work lives in the cloud); phones can start on-device and sign in later.
  if (Platform.OS === 'web' && apiEnabled && !user && !open) return <Redirect href="/welcome" />;
  if (user && seg === 'welcome') return <Redirect href="/" />;
  const inOnboarding = seg === 'onboarding';
  if (!data.onboarded && !inOnboarding && !open) return <Redirect href="/onboarding" />;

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
        <Stack.Screen name="welcome" options={{ headerShown: false }} />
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
          <CloudSync>
            <Gate />
          </CloudSync>
        </AuthProvider>
      </StoreProvider>
    </GestureHandlerRootView>
  );
}
