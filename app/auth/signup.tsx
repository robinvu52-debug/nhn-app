import { useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { supabase } from "../../lib/supabase";
import GoogleSignInButton from "../../components/ui/GoogleSignInButton";

export default function SignupScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const disabled = useMemo(() => loading, [loading]);

  const handleSignup = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("Error", "Enter email and password");
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: password.trim(),
    });

    setLoading(false);

    if (error) {
      Alert.alert("Signup failed", error.message);
      return;
    }

    if (data.session) {
      router.replace("/setup-profile");
      return;
    }

    Alert.alert(
      "Check your email",
      "Your account was created. Verify your email first, then log in to continue."
    );
    router.replace("/auth/login");
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.background}>
        <View style={styles.blobTopLeft} />
        <View style={styles.blobTopRight} />
        <View style={styles.blobBottom} />

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.headerWrap}>
              <View style={styles.logoBadge}>
                <Text style={styles.logoText}>N</Text>
              </View>

              <Text style={styles.appTitle}>NEIGHBOURHOOD HELP NETWORK</Text>
              <Text style={styles.subtitle}>
                Create your account and start helping your local community
              </Text>
            </View>

            <LinearGradient
              colors={["#7466F6", "#55B7F3", "#74D89A"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroCard}
            >
              <Text style={styles.heroTitle}>Join Now</Text>
              <Text style={styles.heroText}>
                Build your profile, connect with neighbours, and post or respond
                to help requests.
              </Text>
            </LinearGradient>

            <View style={styles.formCard}>
              <Text style={styles.formTitle}>Sign Up</Text>

              <View style={styles.inputBlock}>
                <Text style={styles.label}>Email</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your email"
                  placeholderTextColor="#7D86A5"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              <View style={styles.inputBlock}>
                <Text style={styles.label}>Password</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Create a password"
                  placeholderTextColor="#7D86A5"
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                />
              </View>

              <TouchableOpacity
                style={[styles.signupButton, disabled && styles.disabledButton]}
                onPress={handleSignup}
                disabled={disabled}
                activeOpacity={0.9}
              >
                <LinearGradient
                  colors={["#F06FA6", "#FF9C5B"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.signupGradient}
                >
                  <Text style={styles.signupButtonText}>
                    {loading ? "Creating..." : "Sign Up"}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>

              <View style={styles.dividerRow}>
                <View style={styles.divider} />
                <Text style={styles.dividerText}>OR</Text>
                <View style={styles.divider} />
              </View>

              <View style={styles.googleWrap}>
                <GoogleSignInButton mode="signup" />
              </View>

              <TouchableOpacity
                onPress={() => router.push("/auth/login")}
                activeOpacity={0.8}
              >
                <Text style={styles.link}>
                  Already have an account?{" "}
                  <Text style={styles.linkBold}>Login</Text>
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.bottomCard}>
              <Text style={styles.bottomCardTitle}>Start fast</Text>
              <Text style={styles.bottomCardText}>
                After signup, profile setup can continue directly if a session is
                returned. Otherwise email verification will send you back to login.
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: "#EEF0F7",
  },
  background: {
    flex: 1,
    backgroundColor: "#EEF0F7",
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 36,
  },
  headerWrap: {
    alignItems: "center",
    marginBottom: 20,
  },
  logoBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#E8E2F8",
    borderWidth: 1,
    borderColor: "#DDD7F2",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  logoText: {
    fontSize: 20,
    fontWeight: "900",
    color: "#16213E",
  },
  appTitle: {
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 1.4,
    color: "#0F1D3D",
    textAlign: "center",
  },
  subtitle: {
    marginTop: 8,
    fontSize: 14,
    color: "#606A86",
    textAlign: "center",
  },
  heroCard: {
    borderRadius: 28,
    padding: 24,
    marginBottom: 18,
    shadowColor: "#7B7FD6",
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  heroTitle: {
    fontSize: 34,
    fontWeight: "900",
    color: "#FFFFFF",
    marginBottom: 8,
  },
  heroText: {
    fontSize: 16,
    lineHeight: 24,
    color: "rgba(255,255,255,0.95)",
  },
  formCard: {
    backgroundColor: "#F6F2FF",
    borderRadius: 28,
    padding: 20,
    shadowColor: "#8E97B8",
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  formTitle: {
    fontSize: 28,
    fontWeight: "900",
    color: "#1D2747",
    marginBottom: 18,
  },
  inputBlock: {
    marginBottom: 14,
  },
  label: {
    fontSize: 14,
    fontWeight: "800",
    color: "#56627E",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#EAF3FF",
    borderWidth: 1,
    borderColor: "#D5E2F2",
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: "#16213E",
  },
  signupButton: {
    borderRadius: 18,
    overflow: "hidden",
    marginTop: 8,
  },
  disabledButton: {
    opacity: 0.7,
  },
  signupGradient: {
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
  },
  signupButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "900",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 18,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: "#D9DDEE",
  },
  dividerText: {
    marginHorizontal: 10,
    color: "#7A84A0",
    fontWeight: "700",
    fontSize: 12,
    letterSpacing: 1,
  },
  googleWrap: {
    marginBottom: 16,
  },
  link: {
    textAlign: "center",
    fontSize: 15,
    color: "#66708C",
    marginTop: 6,
  },
  linkBold: {
    color: "#2B5FFF",
    fontWeight: "900",
  },
  bottomCard: {
    marginTop: 18,
    backgroundColor: "#1C2740",
    borderRadius: 24,
    padding: 18,
  },
  bottomCardTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#FFFFFF",
    marginBottom: 6,
  },
  bottomCardText: {
    fontSize: 14,
    color: "#B9C3DC",
    lineHeight: 22,
  },
  blobTopLeft: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "#DCCFFC",
    opacity: 0.35,
    top: 80,
    left: -70,
  },
  blobTopRight: {
    position: "absolute",
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: "#C7F0E4",
    opacity: 0.45,
    top: 240,
    right: -55,
  },
  blobBottom: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#D1EFE4",
    opacity: 0.55,
    bottom: 90,
    left: 30,
  },
});