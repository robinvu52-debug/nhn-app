import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Animated,
  Easing,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { supabase } from "../../lib/supabase";

type DashboardStats = {
  totalRequests: number;
  pendingRequests: number;
  inProgressRequests: number;
  completedRequests: number;
  incomingOffers: number;
};

const { width } = Dimensions.get("window");

function normalize(value: string | null | undefined) {
  return (value || "").trim().toLowerCase();
}

function useLoopAnimation(duration: number, outputRange: number[]) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(anim, {
        toValue: 1,
        duration,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      })
    );

    loop.start();

    return () => {
      loop.stop();
    };
  }, [anim, duration]);

  return anim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange,
  });
}

export default function DashboardScreen() {
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("User");
  const [stats, setStats] = useState<DashboardStats>({
    totalRequests: 0,
    pendingRequests: 0,
    inProgressRequests: 0,
    completedRequests: 0,
    incomingOffers: 0,
  });

  const heroFade = useRef(new Animated.Value(0)).current;
  const heroSlide = useRef(new Animated.Value(25)).current;

  const card1 = useRef(new Animated.Value(0)).current;
  const card2 = useRef(new Animated.Value(0)).current;
  const card3 = useRef(new Animated.Value(0)).current;
  const card4 = useRef(new Animated.Value(0)).current;
  const card5 = useRef(new Animated.Value(0)).current;
  const buttonAnim = useRef(new Animated.Value(1)).current;
  const glowScale = useRef(new Animated.Value(1)).current;

  const bubbleY1 = useLoopAnimation(7000, [0, -12, 0]);
  const bubbleY2 = useLoopAnimation(5200, [0, 10, 0]);
  const bubbleY3 = useLoopAnimation(6400, [0, -16, 0]);

  const animateIn = () => {
    heroFade.setValue(0);
    heroSlide.setValue(25);
    card1.setValue(0);
    card2.setValue(0);
    card3.setValue(0);
    card4.setValue(0);
    card5.setValue(0);

    Animated.parallel([
      Animated.timing(heroFade, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
      Animated.timing(heroSlide, {
        toValue: 0,
        duration: 450,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    Animated.stagger(110, [
      Animated.timing(card1, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
      Animated.timing(card2, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
      Animated.timing(card3, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
      Animated.timing(card4, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
      Animated.timing(card5, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
    ]).start();
  };

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(buttonAnim, {
          toValue: 1.04,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(buttonAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );

    const glow = Animated.loop(
      Animated.sequence([
        Animated.timing(glowScale, {
          toValue: 1.08,
          duration: 1400,
          useNativeDriver: true,
        }),
        Animated.timing(glowScale, {
          toValue: 1,
          duration: 1400,
          useNativeDriver: true,
        }),
      ])
    );

    pulse.start();
    glow.start();

    return () => {
      pulse.stop();
      glow.stop();
    };
  }, [buttonAnim, glowScale]);

  const loadDashboard = async () => {
    setLoading(true);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setLoading(false);
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, username, email")
      .eq("id", user.id)
      .single();

    const displayName =
      profile?.full_name || profile?.username || profile?.email || "User";
    setName(displayName);

    const { data: myRequests } = await supabase
      .from("requests")
      .select("id, status")
      .eq("user_id", user.id);

    const requests = myRequests || [];

    const pendingRequests = requests.filter((r) => {
      const status = normalize(r.status);
      return status === "pending" || status === "";
    }).length;

    const inProgressRequests = requests.filter((r) => {
      const status = normalize(r.status);
      return status === "in progress" || status === "in_progress";
    }).length;

    const completedRequests = requests.filter((r) => {
      const status = normalize(r.status);
      return status === "completed";
    }).length;

    const requestIds = requests.map((r) => r.id);

    let incomingOffers = 0;

    if (requestIds.length > 0) {
      const { data: offers } = await supabase
        .from("help_offers")
        .select("id, status, request_id")
        .in("request_id", requestIds)
        .eq("status", "pending");

      incomingOffers = offers?.length || 0;
    }

    setStats({
      totalRequests: requests.length,
      pendingRequests,
      inProgressRequests,
      completedRequests,
      incomingOffers,
    });

    setLoading(false);
    requestAnimationFrame(animateIn);
  };

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [])
  );

  const greeting = useMemo(() => {
    const first = name.split(" ")[0] || "User";
    return `Welcome back, ${first}`;
  }, [name]);

  const cardStyle = (anim: Animated.Value, translateY = 18) => ({
    opacity: anim,
    transform: [
      {
        translateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [translateY, 0],
        }),
      },
      {
        scale: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0.96, 1],
        }),
      },
    ],
  });

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#5B8CFF" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Animated.View
        pointerEvents="none"
        style={[styles.bubble, styles.bubbleOne, { transform: [{ translateY: bubbleY1 }] }]}
      />
      <Animated.View
        pointerEvents="none"
        style={[styles.bubble, styles.bubbleTwo, { transform: [{ translateY: bubbleY2 }] }]}
      />
      <Animated.View
        pointerEvents="none"
        style={[styles.bubble, styles.bubbleThree, { transform: [{ translateY: bubbleY3 }] }]}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[
            styles.heroWrap,
            {
              opacity: heroFade,
              transform: [{ translateY: heroSlide }],
            },
          ]}
        >
          <Animated.View
            style={[
              styles.heroGlow,
              {
                transform: [{ scale: glowScale }],
              },
            ]}
          />
          <LinearGradient
            colors={["#7C5CFF", "#4FC3F7", "#79E2A0"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <Text style={styles.heading}>Dashboard</Text>
            <Text style={styles.subheading}>{greeting}</Text>
            <Text style={styles.heroLine}>
              Your neighbourhood activity is moving. Track requests, progress, and energy here.
            </Text>

            <View style={styles.heroPills}>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillText}>{stats.totalRequests} requests</Text>
              </View>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillText}>{stats.incomingOffers} offers</Text>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>

        <View style={styles.grid}>
          <Animated.View style={[styles.funCard, styles.cardPurple, cardStyle(card1)]}>
            <Text style={styles.emoji}>📦</Text>
            <Text style={styles.cardNumber}>{stats.totalRequests}</Text>
            <Text style={styles.cardLabel}>Total Requests</Text>
          </Animated.View>

          <Animated.View style={[styles.funCard, styles.cardYellow, cardStyle(card2)]}>
            <Text style={styles.emoji}>⏳</Text>
            <Text style={styles.cardNumber}>{stats.pendingRequests}</Text>
            <Text style={styles.cardLabel}>Pending</Text>
          </Animated.View>

          <Animated.View style={[styles.funCard, styles.cardBlue, cardStyle(card3)]}>
            <Text style={styles.emoji}>🚀</Text>
            <Text style={styles.cardNumber}>{stats.inProgressRequests}</Text>
            <Text style={styles.cardLabel}>In Progress</Text>
          </Animated.View>

          <Animated.View style={[styles.funCard, styles.cardGreen, cardStyle(card4)]}>
            <Text style={styles.emoji}>✅</Text>
            <Text style={styles.cardNumber}>{stats.completedRequests}</Text>
            <Text style={styles.cardLabel}>Completed</Text>
          </Animated.View>
        </View>

        <Animated.View style={[styles.offerCardWrap, cardStyle(card5, 24)]}>
          <LinearGradient
            colors={["#1F2937", "#2D3C58"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.wideCard}
          >
            <Text style={styles.wideTitle}>Incoming Help Offers</Text>
            <Text style={styles.wideNumber}>{stats.incomingOffers}</Text>
            <Text style={styles.wideText}>Pending offers waiting on your requests</Text>

            <View style={styles.sparkRow}>
              <View style={styles.sparkDot} />
              <View style={[styles.sparkDot, styles.sparkDotMid]} />
              <View style={styles.sparkDot} />
            </View>
          </LinearGradient>
        </Animated.View>

        <Animated.View style={{ transform: [{ scale: buttonAnim }] }}>
          <TouchableOpacity
            style={styles.primaryButton}
            activeOpacity={0.9}
            onPress={() => router.push("/(tabs)/profile")}
          >
            <LinearGradient
              colors={["#FF7EB3", "#FF758C", "#FF9A5A"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.primaryGradient}
            >
              <Text style={styles.primaryButtonText}>Open My Profile</Text>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F5F7FF",
  },
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F5F7FF",
  },
  bubble: {
    position: "absolute",
    borderRadius: 999,
    opacity: 0.16,
  },
  bubbleOne: {
    width: 180,
    height: 180,
    backgroundColor: "#7C5CFF",
    top: 80,
    left: -50,
  },
  bubbleTwo: {
    width: 140,
    height: 140,
    backgroundColor: "#4FC3F7",
    top: 260,
    right: -35,
  },
  bubbleThree: {
    width: 110,
    height: 110,
    backgroundColor: "#79E2A0",
    bottom: 120,
    left: width * 0.15,
  },
  heroWrap: {
    marginTop: 6,
    marginBottom: 18,
  },
  heroGlow: {
    position: "absolute",
    top: 8,
    left: 10,
    right: 10,
    bottom: -8,
    backgroundColor: "#B8A8FF",
    borderRadius: 34,
    opacity: 0.18,
  },
  heroCard: {
    borderRadius: 30,
    padding: 22,
    overflow: "hidden",
  },
  heading: {
    fontSize: 32,
    fontWeight: "900",
    color: "#FFFFFF",
  },
  subheading: {
    fontSize: 16,
    color: "#F4F7FF",
    marginTop: 6,
    fontWeight: "700",
  },
  heroLine: {
    marginTop: 12,
    fontSize: 14,
    lineHeight: 21,
    color: "#EFF6FF",
    maxWidth: "92%",
  },
  heroPills: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
    flexWrap: "wrap",
  },
  heroPill: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  heroPillText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 12,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  funCard: {
    width: "48%",
    borderRadius: 26,
    padding: 18,
    marginBottom: 14,
    minHeight: 145,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  cardPurple: {
    backgroundColor: "#EEE8FF",
  },
  cardYellow: {
    backgroundColor: "#FFF2C7",
  },
  cardBlue: {
    backgroundColor: "#DDF4FF",
  },
  cardGreen: {
    backgroundColor: "#E2F8EA",
  },
  emoji: {
    fontSize: 26,
    marginBottom: 12,
  },
  cardNumber: {
    fontSize: 30,
    fontWeight: "900",
    color: "#20263A",
  },
  cardLabel: {
    fontSize: 13,
    color: "#5E677D",
    marginTop: 8,
    fontWeight: "700",
  },
  offerCardWrap: {
    marginTop: 4,
  },
  wideCard: {
    borderRadius: 28,
    padding: 20,
    overflow: "hidden",
  },
  wideTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: "#FFFFFF",
  },
  wideNumber: {
    fontSize: 38,
    fontWeight: "900",
    color: "#79E2A0",
    marginTop: 8,
  },
  wideText: {
    fontSize: 13,
    color: "#D7E1F0",
    marginTop: 6,
  },
  sparkRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
    alignItems: "center",
  },
  sparkDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
    backgroundColor: "#79E2A0",
  },
  sparkDotMid: {
    opacity: 0.55,
  },
  primaryButton: {
    marginTop: 18,
    borderRadius: 18,
    overflow: "hidden",
  },
  primaryGradient: {
    paddingVertical: 16,
    borderRadius: 18,
    alignItems: "center",
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.3,
  },
});