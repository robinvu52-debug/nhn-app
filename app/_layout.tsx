import { Stack, Redirect, useSegments } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { supabase } from "../lib/supabase";

export default function RootLayout() {
  const segments = useSegments();
  const [loading, setLoading] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [profileComplete, setProfileComplete] = useState(false);

  useEffect(() => {
    let mounted = true;

    const syncAuth = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!mounted) return;

      if (!session) {
        setIsLoggedIn(false);
        setProfileComplete(false);
        setLoading(false);
        return;
      }

      setIsLoggedIn(true);

      const { data: profile } = await supabase
        .from("profiles")
        .select("profile_completed")
        .eq("id", session.user.id)
        .single();

      if (!mounted) return;

      setProfileComplete(!!profile?.profile_completed);
      setLoading(false);
    };

    syncAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      syncAuth();
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const firstSegment = segments[0];

  const isAuthRoute = firstSegment === "auth";
  const isSetupRoute = firstSegment === "setup-profile";
  const isTabsRoute = firstSegment === "(tabs)";
  const isProfileRoute = firstSegment === "profile";
  const isRequestRoute = firstSegment === "request";
  const isMessagesRoute = firstSegment === "messages";
  const isContactRoute = firstSegment === "contact";

  if (!isLoggedIn) {
    if (!isAuthRoute) {
      return <Redirect href="/auth/login" />;
    }
  } else if (!profileComplete) {
    if (!isSetupRoute) {
      return <Redirect href="/setup-profile" />;
    }
  } else {
    const isAllowedRoute =
      isTabsRoute ||
      isProfileRoute ||
      isRequestRoute ||
      isMessagesRoute ||
      isContactRoute;

    if (!isAllowedRoute) {
      return <Redirect href="/(tabs)" />;
    }
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}