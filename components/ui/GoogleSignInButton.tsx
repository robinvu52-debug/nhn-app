import { Alert, Text, TouchableOpacity, StyleSheet } from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as AuthSession from "expo-auth-session";
import * as QueryParams from "expo-auth-session/build/QueryParams";
import { router } from "expo-router";
import { supabase } from "../../lib/supabase";
import { Colors } from "../../constants/colors";

WebBrowser.maybeCompleteAuthSession();

type Props = {
  mode?: "login" | "signup";
};

async function createSessionFromUrl(url: string) {
  const { params, errorCode } = QueryParams.getQueryParams(url);

  if (errorCode) {
    throw new Error(errorCode);
  }

  const { access_token, refresh_token } = params;

  if (!access_token || !refresh_token) {
    throw new Error("Missing access token or refresh token");
  }

  const { data, error } = await supabase.auth.setSession({
    access_token,
    refresh_token,
  });

  if (error) {
    throw error;
  }

  return data.session;
}

export default function GoogleSignInButton({ mode = "login" }: Props) {
  const handleGoogleSignIn = async () => {
    try {
      const redirectTo = AuthSession.makeRedirectUri({
        scheme: "nhnapp",
        path: "google-auth",
      });

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error) {
        Alert.alert("Google sign-in failed", error.message);
        return;
      }

      if (!data?.url) {
        Alert.alert("Google sign-in failed", "No auth URL returned");
        return;
      }

      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        redirectTo
      );

      if (result.type !== "success") {
        return;
      }

      const session = await createSessionFromUrl(result.url);
      const user = session?.user;

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("id, full_name")
          .eq("id", user.id)
          .maybeSingle();

        if (!profile) {
          await supabase.from("profiles").upsert({
            id: user.id,
          });
        }

        const { data: updatedProfile } = await supabase
          .from("profiles")
          .select("id, full_name")
          .eq("id", user.id)
          .maybeSingle();

        if (!updatedProfile?.full_name) {
          router.replace({
            pathname: "/auth/complete-profile",
            params: { userId: user.id },
          });
          return;
        }
      }

      router.replace("/(tabs)/profile");
    } catch (error: any) {
      Alert.alert(
        "Google sign-in failed",
        error?.message || "Unknown error"
      );
    }
  };

  return (
    <TouchableOpacity style={styles.button} onPress={handleGoogleSignIn}>
      <Text style={styles.buttonText}>
        {mode === "signup" ? "Continue with Google" : "Sign in with Google"}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    marginTop: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  buttonText: {
    color: Colors.text,
    fontWeight: "700",
    fontSize: 16,
  },
});