import { useLocalSearchParams, router } from "expo-router";
import { useMemo, useState } from "react";
import {
  Alert,
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BOOST_PLANS, BoostLevel, fakeBoostRequest } from "../../../lib/boost";

export default function BoostRequestScreen() {
  const { width } = useWindowDimensions();
  const styles = createStyles(width);

  const { id } = useLocalSearchParams<{ id: string }>();

  const [selectedPlan, setSelectedPlan] = useState<BoostLevel>("standard");
  const [cardName, setCardName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [loading, setLoading] = useState(false);

  const plan = useMemo(() => BOOST_PLANS[selectedPlan], [selectedPlan]);

  const handleFakePayment = async () => {
    if (!id) return Alert.alert("Error", "Missing request ID");

    if (!cardName || !cardNumber || !expiry || !cvv) {
      return Alert.alert("Missing Fields", "Complete all fields");
    }

    try {
      setLoading(true);
      await new Promise((r) => setTimeout(r, 1500));

      const result = await fakeBoostRequest(String(id), selectedPlan);

      Alert.alert(
        "Success",
        `${plan.label} active\nExpires: ${new Date(
          result.expiry
        ).toLocaleString()}`,
        [{ text: "OK", onPress: () => router.replace("/(tabs)/profile") }]
      );
    } catch (e: any) {
      Alert.alert("Error", e.message || "Failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={["#0B1020", "#151A2F", "#1D2442"]}
      style={styles.container}
    >
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.inner}>
              <Text style={styles.title}>Boost Request</Text>
              <Text style={styles.subtitle}>
                Promote your request
              </Text>

              {/* plans */}
              <View style={styles.planWrap}>
                {(Object.keys(BOOST_PLANS) as BoostLevel[]).map((key) => {
                  const item = BOOST_PLANS[key];
                  const selected = selectedPlan === key;

                  return (
                    <TouchableOpacity
                      key={key}
                      onPress={() => setSelectedPlan(key)}
                      style={[
                        styles.planCard,
                        selected && styles.selected,
                      ]}
                    >
                      <Text style={styles.planTitle}>{item.label}</Text>
                      <Text style={styles.price}>
                        ${item.price.toFixed(2)}
                      </Text>
                      <Text style={styles.meta}>
                        {item.days} days
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* form */}
              <View style={styles.card}>
                <TextInput
                  style={styles.input}
                  placeholder="Name"
                  placeholderTextColor="#aaa"
                  value={cardName}
                  onChangeText={setCardName}
                />

                <TextInput
                  style={styles.input}
                  placeholder="Card Number"
                  placeholderTextColor="#aaa"
                  value={cardNumber}
                  onChangeText={setCardNumber}
                  keyboardType="number-pad"
                />

                <View style={styles.row}>
                  <TextInput
                    style={[styles.input, styles.half]}
                    placeholder="MM/YY"
                    placeholderTextColor="#aaa"
                    value={expiry}
                    onChangeText={setExpiry}
                  />
                  <TextInput
                    style={[styles.input, styles.half]}
                    placeholder="CVV"
                    placeholderTextColor="#aaa"
                    value={cvv}
                    onChangeText={setCvv}
                    keyboardType="number-pad"
                  />
                </View>

                <View style={styles.summary}>
                  <Text style={styles.summaryText}>
                    {plan.label} - ${plan.price}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.button}
                  onPress={handleFakePayment}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.buttonText}>Pay</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

function createStyles(width: number) {
  const small = width < 380;

  return StyleSheet.create({
    container: { flex: 1 },
    safe: { flex: 1 },

    content: {
      flexGrow: 1,
      alignItems: "center",
      padding: small ? 14 : 20,
    },

    inner: {
      width: "100%",
      maxWidth: 600,
    },

    title: {
      fontSize: small ? 22 : 28,
      color: "#fff",
      fontWeight: "800",
    },

    subtitle: {
      color: "#aaa",
      marginBottom: 20,
    },

    planWrap: {
      gap: 10,
      marginBottom: 20,
    },

    planCard: {
      padding: 14,
      borderRadius: 16,
      backgroundColor: "rgba(255,255,255,0.05)",
    },

    selected: {
      borderColor: "#7C5CFF",
      borderWidth: 1,
    },

    planTitle: {
      color: "#fff",
      fontWeight: "700",
    },

    price: {
      color: "#7C5CFF",
      fontSize: 18,
      fontWeight: "800",
    },

    meta: {
      color: "#aaa",
      fontSize: 12,
    },

    card: {
      backgroundColor: "rgba(255,255,255,0.05)",
      padding: 16,
      borderRadius: 20,
    },

    input: {
      backgroundColor: "rgba(255,255,255,0.08)",
      padding: small ? 12 : 14,
      borderRadius: 14,
      color: "#fff",
      marginBottom: 10,
    },

    row: {
      flexDirection: "row",
      gap: 10,
    },

    half: {
      flex: 1,
    },

    summary: {
      padding: 12,
      backgroundColor: "rgba(124,92,255,0.2)",
      borderRadius: 12,
      marginBottom: 14,
    },

    summaryText: {
      color: "#fff",
    },

    button: {
      backgroundColor: "#7C5CFF",
      padding: 14,
      borderRadius: 14,
      alignItems: "center",
    },

    buttonText: {
      color: "#fff",
      fontWeight: "800",
    },
  });
}