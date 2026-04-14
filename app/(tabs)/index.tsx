import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Easing,
  useWindowDimensions,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { supabase } from "../../lib/supabase";
import ResponsiveContainer from "../../components/ui/ResponsiveContainer";
import ResponsiveCard from "../../components/ui/ResponsiveCard";

type DashboardStats = {
  totalRequests: number;
  pendingRequests: number;
  inProgressRequests: number;
  completedRequests: number;
  incomingOffers: number;
};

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
  const { width } = useWindowDimensions();
  const isDesktop = width >= 950;
  const isTablet = width >= 680 && width < 950;
  const statCardWidth = isDesktop ? "23.5%" : "48%";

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
  const nearbyAnim = useRef(new Animated.Value(0)).current;
  const urgentAnim = useRef(new Animated.Value(0)).current;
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
    nearbyAnim.setValue(0);
    urgentAnim.setValue(0);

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

    Animated.stagger(100, [
      Animated.timing(card1, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }),
      Animated.timing(card2, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }),
      Animated.timing(card3, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }),
      Animated.timing(card4, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }),
      Animated.timing(card5, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }),
      Animated.timing(nearbyAnim, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }),
      Animated.timing(urgentAnim, {
        toValue: 1,
        duration: 320,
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
      .select("full_name, username, email, suburb")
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

      <ResponsiveContainer
        maxWidth={1180}
        contentStyle={styles.content}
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
            style={[
              styles.heroCard,
              {
                padding: isDesktop ? 30 : 22,
              },
            ]}
          >
            <Text style={[styles.heading, { fontSize: isDesktop ? 38 : 32 }]}>
              Dashboard
            </Text>
            <Text style={styles.subheading}>{greeting}</Text>
            <Text style={styles.heroLine}>
              Your neighbourhood activity is moving. Track requests, progress,
              nearby help, and urgent activity here.
            </Text>

            <View style={styles.heroPills}>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillText}>{stats.totalRequests} requests</Text>
              </View>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillText}>{stats.incomingOffers} offers</Text>
              </View>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillText}>Nearby support</Text>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>

        <View
          style={[
            styles.grid,
            isDesktop ? styles.gridDesktop : styles.gridMobile,
          ]}
        >
          <Animated.View
            style={[
              styles.statCardWrap,
              { width: statCardWidth },
              cardStyle(card1),
            ]}
          >
            <ResponsiveCard style={[styles.funCard, styles.cardPurple]}>
              <Text style={styles.emoji}>📦</Text>
              <Text style={styles.cardNumber}>{stats.totalRequests}</Text>
              <Text style={styles.cardLabel}>Total Requests</Text>
            </ResponsiveCard>
          </Animated.View>

          <Animated.View
            style={[
              styles.statCardWrap,
              { width: statCardWidth },
              cardStyle(card2),
            ]}
          >
            <ResponsiveCard style={[styles.funCard, styles.cardYellow]}>
              <Text style={styles.emoji}>⏳</Text>
              <Text style={styles.cardNumber}>{stats.pendingRequests}</Text>
              <Text style={styles.cardLabel}>Pending</Text>
            </ResponsiveCard>
          </Animated.View>

          <Animated.View
            style={[
              styles.statCardWrap,
              { width: statCardWidth },
              cardStyle(card3),
            ]}
          >
            <ResponsiveCard style={[styles.funCard, styles.cardBlue]}>
              <Text style={styles.emoji}>🚀</Text>
              <Text style={styles.cardNumber}>{stats.inProgressRequests}</Text>
              <Text style={styles.cardLabel}>In Progress</Text>
            </ResponsiveCard>
          </Animated.View>

          <Animated.View
            style={[
              styles.statCardWrap,
              { width: statCardWidth },
              cardStyle(card4),
            ]}
          >
            <ResponsiveCard style={[styles.funCard, styles.cardGreen]}>
              <Text style={styles.emoji}>✅</Text>
              <Text style={styles.cardNumber}>{stats.completedRequests}</Text>
              <Text style={styles.cardLabel}>Completed</Text>
            </ResponsiveCard>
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
            <Text style={styles.wideText}>
              Pending offers waiting on your requests
            </Text>

            <View style={styles.sparkRow}>
              <View style={styles.sparkDot} />
              <View style={[styles.sparkDot, styles.sparkDotMid]} />
              <View style={styles.sparkDot} />
            </View>
          </LinearGradient>
        </Animated.View>

        <View
          style={[
            styles.bottomSection,
            { flexDirection: isDesktop ? "row" : "column" },
          ]}
        >
          <Animated.View
            style={[
              styles.bottomSectionCard,
              isDesktop && styles.bottomSectionCardDesktop,
              cardStyle(nearbyAnim, 22),
            ]}
          >
            <ResponsiveCard style={styles.nearbyCard}>
              <Text style={styles.sectionTitle}>Nearby Requests</Text>
              <Text style={styles.nearbyTitle}>📍 Fast local help discovery</Text>
              <Text style={styles.nearbyDesc}>
                See recent requests in nearby suburbs and respond faster to local
                needs. This improves convenience and reduces response time.
              </Text>

              <TouchableOpacity
                style={styles.nearbyButton}
                activeOpacity={0.9}
                onPress={() => router.push("/(tabs)/feed")}
              >
                <Text style={styles.nearbyButtonText}>Browse Nearby Feed</Text>
              </TouchableOpacity>
            </ResponsiveCard>
          </Animated.View>

          <Animated.View
            style={[
              styles.bottomSectionCard,
              isDesktop && styles.bottomSectionCardDesktop,
              cardStyle(urgentAnim, 22),
            ]}
          >
            <ResponsiveCard style={styles.urgentCard}>
              <Text style={styles.sectionTitle}>Urgent Requests</Text>
              <Text style={styles.urgentTitle}>🔥 Priority response lane</Text>
              <Text style={styles.urgentDesc}>
                Urgent help requests can be highlighted for faster visibility.
                This reduces effort and supports time-sensitive situations.
              </Text>

              <View style={styles.urgentBadge}>
                <Text style={styles.urgentBadgeText}>High Priority Active</Text>
              </View>
            </ResponsiveCard>
          </Animated.View>
        </View>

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
      </ResponsiveContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F5F7FF",
  },
  content: {
    paddingTop: 8,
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
    left: "15%",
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
    overflow: "hidden",
  },
  heading: {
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
    maxWidth: 760,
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
    width: "100%",
    marginBottom: 6,
  },
  gridDesktop: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 0,
  },
  gridMobile: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  statCardWrap: {
    marginBottom: 14,
  },
  funCard: {
    minHeight: 150,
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
  bottomSection: {
    marginTop: 18,
    gap: 14,
  },
  bottomSectionCard: {
    width: "100%",
  },
  bottomSectionCardDesktop: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#1F2540",
    marginBottom: 10,
  },
  nearbyCard: {
    backgroundColor: "#FFFFFF",
  },
  nearbyTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#20263A",
  },
  nearbyDesc: {
    fontSize: 14,
    lineHeight: 22,
    color: "#667085",
    marginTop: 8,
  },
  nearbyButton: {
    marginTop: 16,
    backgroundColor: "#6C63FF",
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
  },
  nearbyButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
  },
  urgentCard: {
    backgroundColor: "#FFF1F3",
  },
  urgentTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#20263A",
  },
  urgentDesc: {
    fontSize: 14,
    lineHeight: 22,
    color: "#667085",
    marginTop: 8,
  },
  urgentBadge: {
    marginTop: 16,
    alignSelf: "flex-start",
    backgroundColor: "#F43F5E",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  urgentBadgeText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 12,
  },
  primaryButton: {
    marginTop: 20,
    borderRadius: 18,
    overflow: "hidden",
  },
  primaryGradient: {
    paddingVertical: Platform.OS === "web" ? 18 : 16,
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