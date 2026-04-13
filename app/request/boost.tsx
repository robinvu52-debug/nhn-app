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
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BOOST_PLANS, BoostLevel, fakeBoostRequest } from "../../lib/boost";

export default function BoostRequestScreen() {
  const { requestId } = useLocalSearchParams<{ requestId: string }>();

  const [selectedPlan, setSelectedPlan] = useState<BoostLevel>("standard");
  const [cardName, setCardName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [loading, setLoading] = useState(false);

  const plan = useMemo(() => BOOST_PLANS[selectedPlan], [selectedPlan]);

  const handleFakePayment = async () => {
    if (!requestId) {
      Alert.alert("Error", "Missing request ID");
      return;
    }

    if (!cardName.trim() || !cardNumber.trim() || !expiry.trim() || !cvv.trim()) {
      Alert.alert("Missing Fields", "Please complete all payment fields");
      return;
    }

    if (cardNumber.replace(/\s/g, "").length < 12) {
      Alert.alert("Invalid Card", "Enter a valid card number");
      return;
    }

    if (cvv.length < 3) {
      Alert.alert("Invalid CVV", "Enter a valid CVV");
      return;
    }

    try {
      setLoading(true);

      await new Promise((resolve) => setTimeout(resolve, 1800));

      const result = await fakeBoostRequest(String(requestId), selectedPlan);

      Alert.alert(
        "Payment Successful",
        `${plan.label} activated.\nBoost expires: ${new Date(
          result.expiry
        ).toLocaleString()}`,
        [
          {
            text: "OK",
            onPress: () => router.replace("/(tabs)/feed"),
          },
        ]
      );
    } catch (error: any) {
      Alert.alert("Payment Failed", error.message || "Something went wrong");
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
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>Boost Your Request</Text>
          <Text style={styles.subtitle}>
            Put your request in front of more users with a featured boost.
          </Text>

          <Text style={styles.sectionTitle}>Choose a boost plan</Text>

          <View style={styles.planWrap}>
            {(Object.keys(BOOST_PLANS) as BoostLevel[]).map((key) => {
              const item = BOOST_PLANS[key];
              const selected = selectedPlan === key;

              return (
                <TouchableOpacity
                  key={key}
                  style={[styles.planCard, selected && styles.planCardSelected]}
                  onPress={() => setSelectedPlan(key)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.planTitle}>{item.label}</Text>
                  <Text style={styles.planPrice}>${item.price.toFixed(2)}</Text>
                  <Text style={styles.planMeta}>{item.days} day boost</Text>
                  <Text style={styles.planMeta}>Priority score: {item.score}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.sectionTitle}>Payment details</Text>

          <View style={styles.formCard}>
            <TextInput
              style={styles.input}
              placeholder="Cardholder Name"
              placeholderTextColor="#8A93B2"
              value={cardName}
              onChangeText={setCardName}
            />

            <TextInput
              style={styles.input}
              placeholder="Card Number"
              placeholderTextColor="#8A93B2"
              value={cardNumber}
              onChangeText={setCardNumber}
              keyboardType="number-pad"
              maxLength={19}
            />

            <View style={styles.row}>
              <TextInput
                style={[styles.input, styles.halfInput]}
                placeholder="MM/YY"
                placeholderTextColor="#8A93B2"
                value={expiry}
                onChangeText={setExpiry}
                maxLength={5}
              />
              <TextInput
                style={[styles.input, styles.halfInput]}
                placeholder="CVV"
                placeholderTextColor="#8A93B2"
                value={cvv}
                onChangeText={setCvv}
                keyboardType="number-pad"
                maxLength={4}
                secureTextEntry
              />
            </View>

            <View style={styles.summaryBox}>
              <Text style={styles.summaryText}>Selected: {plan.label}</Text>
              <Text style={styles.summaryText}>
                Amount: ${plan.price.toFixed(2)} AUD
              </Text>
              <Text style={styles.summaryText}>Duration: {plan.days} day(s)</Text>
            </View>

            <TouchableOpacity
              style={styles.payButton}
              onPress={handleFakePayment}
              activeOpacity={0.85}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.payButtonText}>Pay Now</Text>
              )}
            </TouchableOpacity>

            <Text style={styles.fakeNote}>
              Demo payment portal for project use only. No real transaction is made.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: "#AAB3D1",
    marginBottom: 24,
    lineHeight: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#F4F7FF",
    marginBottom: 12,
    marginTop: 8,
  },
  planWrap: {
    gap: 12,
    marginBottom: 24,
  },
  planCard: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    padding: 16,
    borderRadius: 18,
  },
  planCardSelected: {
    borderColor: "#7C5CFF",
    backgroundColor: "rgba(124,92,255,0.16)",
  },
  planTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  planPrice: {
    fontSize: 24,
    fontWeight: "800",
    color: "#B9A7FF",
    marginTop: 6,
  },
  planMeta: {
    fontSize: 13,
    color: "#B8C0DD",
    marginTop: 4,
  },
  formCard: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  input: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: "#FFFFFF",
    fontSize: 15,
    marginBottom: 12,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  halfInput: {
    flex: 1,
  },
  summaryBox: {
    marginTop: 8,
    marginBottom: 18,
    padding: 14,
    borderRadius: 14,
    backgroundColor: "rgba(124,92,255,0.12)",
  },
  summaryText: {
    color: "#E7DEFF",
    fontSize: 14,
    marginBottom: 4,
  },
  payButton: {
    backgroundColor: "#7C5CFF",
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: "center",
  },
  payButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 16,
  },
  fakeNote: {
    marginTop: 12,
    fontSize: 12,
    color: "#97A0BE",
    textAlign: "center",
    lineHeight: 18,
  },
});