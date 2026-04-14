import { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  useWindowDimensions,
  RefreshControl,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { supabase } from "../../lib/supabase";
import { getOrCreateConversation } from "../../lib/messages";

type Profile = {
  id: string;
  username: string | null;
  full_name: string | null;
  email: string | null;
  suburb: string | null;
};

type RequestItem = {
  id: number;
  title: string;
  description: string | null;
  address: string | null;
  suburb: string | null;
  status: string | null;
  created_at: string | null;
};

function formatStatus(status: string | null | undefined) {
  const raw = (status || "").trim().toLowerCase();

  if (raw === "in progress" || raw === "in_progress") return "In Progress";
  if (raw === "completed") return "Completed";
  return "Pending";
}

function getStatusColors(status: string | null | undefined) {
  const raw = (status || "").trim().toLowerCase();

  if (raw === "completed") {
    return {
      bg: "#DDF1E5",
      text: "#4F8B69",
      dot: "#68D39A",
    };
  }

  if (raw === "in progress" || raw === "in_progress") {
    return {
      bg: "#F7E8BF",
      text: "#8A7330",
      dot: "#F2C35B",
    };
  }

  return {
    bg: "#E8E2FF",
    text: "#6E63B5",
    dot: "#A79AF7",
  };
}

function getInitials(name?: string | null) {
  if (!name) return "U";
  const parts = name.trim().split(" ").filter(Boolean);
  if (parts.length === 1) return parts[0][0]?.toUpperCase() || "U";
  return ((parts[0][0] || "") + (parts[1][0] || "")).toUpperCase();
}

function getTimeAgo(date?: string | null) {
  if (!date) return "Recently";

  const now = new Date().getTime();
  const then = new Date(date).getTime();
  const diff = Math.max(0, now - then);

  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

export default function PublicProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();

  const isDesktop = width >= 980;
  const isTablet = width >= 680 && width < 980;
  const statCardWidth = isDesktop ? "24%" : "48.5%";

  const [profile, setProfile] = useState<Profile | null>(null);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [messageLoading, setMessageLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const float1 = useRef(new Animated.Value(0)).current;
  const float2 = useRef(new Animated.Value(0)).current;

  const loadProfile = async (showLoader = true) => {
    if (!id) return;

    if (showLoader) setLoading(true);

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("id, username, full_name, email, suburb")
      .eq("id", id)
      .single();

    if (!profileError && profileData) {
      setProfile(profileData);
    } else {
      setProfile(null);
    }

    const { data: requestData, error: requestError } = await supabase
      .from("requests")
      .select("id, title, description, address, suburb, status, created_at")
      .eq("user_id", id)
      .order("created_at", { ascending: false });

    if (!requestError && requestData) {
      setRequests(requestData);
    } else {
      setRequests([]);
    }

    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    if (!id) return;
    loadProfile(true);
  }, [id]);

  useEffect(() => {
    const anim1 = Animated.loop(
      Animated.sequence([
        Animated.timing(float1, {
          toValue: 1,
          duration: 5000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(float1, {
          toValue: 0,
          duration: 5000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const anim2 = Animated.loop(
      Animated.sequence([
        Animated.timing(float2, {
          toValue: 1,
          duration: 7000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(float2, {
          toValue: 0,
          duration: 7000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    anim1.start();
    anim2.start();

    return () => {
      anim1.stop();
      anim2.stop();
    };
  }, [float1, float2]);

  const handleMessage = async () => {
    if (!profile?.id) return;

    setMessageLoading(true);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setMessageLoading(false);
      return;
    }

    const convoId = await getOrCreateConversation(user.id, profile.id);

    setMessageLoading(false);

    if (!convoId) return;

    router.push(`/messages/${convoId}`);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadProfile(false);
  };

  const displayName = useMemo(() => {
    if (!profile) return "Unknown User";
    return profile.full_name || profile.username || profile.email || "Unknown User";
  }, [profile]);

  const pendingCount = useMemo(() => {
    return requests.filter((r) => {
      const raw = (r.status || "").trim().toLowerCase();
      return raw === "" || raw === "pending" || raw === "open";
    }).length;
  }, [requests]);

  const inProgressCount = useMemo(() => {
    return requests.filter((r) => {
      const raw = (r.status || "").trim().toLowerCase();
      return raw === "in progress" || raw === "in_progress";
    }).length;
  }, [requests]);

  const completedCount = useMemo(() => {
    return requests.filter((r) => {
      const raw = (r.status || "").trim().toLowerCase();
      return raw === "completed";
    }).length;
  }, [requests]);

  const trustScore = useMemo(() => {
    const base = 58;
    const completedBoost = completedCount * 8;
    const activityBoost = requests.length * 2;
    return Math.min(98, base + completedBoost + activityBoost);
  }, [completedCount, requests.length]);

  const bubble1Style = {
    transform: [
      {
        translateX: float1.interpolate({
          inputRange: [0, 1],
          outputRange: [-10, 18],
        }),
      },
      {
        translateY: float1.interpolate({
          inputRange: [0, 1],
          outputRange: [0, 16],
        }),
      },
    ],
  };

  const bubble2Style = {
    transform: [
      {
        translateX: float2.interpolate({
          inputRange: [0, 1],
          outputRange: [8, -16],
        }),
      },
      {
        translateY: float2.interpolate({
          inputRange: [0, 1],
          outputRange: [0, 20],
        }),
      },
    ],
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <View style={styles.loadingShell}>
          <ActivityIndicator size="large" color="#7B6CF6" />
          <Text style={styles.loadingText}>Loading profile...</Text>
        </View>
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.center}>
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Profile not found</Text>
          <Text style={styles.emptyText}>This user profile does not exist.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View pointerEvents="none" style={styles.bgWrap}>
        <Animated.View style={[styles.bubbleOne, bubble1Style]} />
        <Animated.View style={[styles.bubbleTwo, bubble2Style]} />
        <View style={styles.softCircleBottom} />
      </View>

      <FlatList
        data={requests}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          isDesktop && styles.listContentDesktop,
        ]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListHeaderComponent={
          <>
            <LinearGradient
              colors={["#F4E4DD", "#EEDCF3", "#DDEAF9"]}
              start={{ x: 0, y: 0.2 }}
              end={{ x: 1, y: 1 }}
              style={styles.hero}
            >
              <View
                style={[
                  styles.heroTopRow,
                  isPhoneLike(width) && styles.heroTopRowCompact,
                ]}
              >
                <View style={styles.avatarWrap}>
                  <LinearGradient
                    colors={["#F3A8AF", "#C587F9", "#7FAEFF"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.avatarRing}
                  >
                    <View style={styles.avatarInner}>
                      <Text style={styles.avatarText}>
                        {getInitials(
                          profile.full_name || profile.username || profile.email
                        )}
                      </Text>
                    </View>
                  </LinearGradient>
                </View>

                <View style={styles.activeBadge}>
                  <Text style={styles.activeBadgeText}>Active Member</Text>
                </View>
              </View>

              <Text style={[styles.name, { fontSize: isDesktop ? 32 : 28 }]}>
                {displayName}
              </Text>

              <Text style={styles.meta}>
                {profile.suburb || "Unknown suburb"} • helping your local community
              </Text>

              <View
                style={[
                  styles.topStatsRow,
                  { flexDirection: isTablet || isDesktop ? "row" : "column" },
                ]}
              >
                <View style={styles.topStatCard}>
                  <Text style={styles.topStatNumber}>{requests.length}</Text>
                  <Text style={styles.topStatLabel}>Posts</Text>
                </View>

                <View style={styles.topStatCard}>
                  <Text style={styles.topStatNumber}>{completedCount}</Text>
                  <Text style={styles.topStatLabel}>Completed</Text>
                </View>

                <View style={styles.topStatCard}>
                  <Text style={styles.topStatNumber}>{trustScore}</Text>
                  <Text style={styles.topStatLabel}>Trust Score</Text>
                </View>
              </View>
            </LinearGradient>

            <View
              style={[
                styles.topSection,
                { flexDirection: isDesktop ? "row" : "column" },
              ]}
            >
              <View style={[styles.accountCard, isDesktop && styles.topWide]}>
                <View style={styles.accountHeaderRow}>
                  <Text style={styles.accountTitle}>Account</Text>
                  <Text style={styles.accountInfoTag}>INFO</Text>
                </View>

                <View style={styles.infoBlock}>
                  <Text style={styles.infoLabel}>EMAIL</Text>
                  <Text style={styles.infoValue}>{profile.email || "No email"}</Text>
                </View>

                <View style={styles.infoBlock}>
                  <Text style={styles.infoLabel}>USERNAME</Text>
                  <Text style={styles.infoValue}>
                    {profile.username || "No username"}
                  </Text>
                </View>

                <View style={styles.infoBlock}>
                  <Text style={styles.infoLabel}>SUBURB</Text>
                  <Text style={styles.infoValue}>
                    {profile.suburb || "Unknown suburb"}
                  </Text>
                </View>
              </View>

              <View style={[styles.summaryCard, isDesktop && styles.topNarrow]}>
                <View style={styles.accountHeaderRow}>
                  <Text style={styles.accountTitle}>Community Summary</Text>
                  <Text style={styles.accountInfoTag}>PROFILE</Text>
                </View>

                <Text style={styles.summaryTitle}>Public activity snapshot</Text>
                <Text style={styles.summaryText}>
                  This user has created {requests.length} request
                  {requests.length === 1 ? "" : "s"} and completed {completedCount}.
                  Public profiles make help coordination faster and clearer.
                </Text>

                <TouchableOpacity
                  style={styles.actionButtonOuter}
                  onPress={handleMessage}
                  disabled={messageLoading}
                  activeOpacity={0.9}
                >
                  <LinearGradient
                    colors={["#6F8EF6", "#7EA5FF", "#84B7FF"]}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={styles.actionButton}
                  >
                    <Text style={styles.actionButtonText}>
                      {messageLoading ? "Opening..." : "Message User"}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.statsGrid}>
              <View style={[styles.smallStatCard, { width: statCardWidth }]}>
                <View style={[styles.smallLine, { backgroundColor: "#A79AF7" }]} />
                <Text style={styles.smallStatTitle}>Total Requests</Text>
                <Text style={styles.smallStatNumber}>{requests.length}</Text>
                <Text style={styles.smallStatSub}>Everything posted</Text>
              </View>

              <View style={[styles.smallStatCard, { width: statCardWidth }]}>
                <View style={[styles.smallLine, { backgroundColor: "#F2C35B" }]} />
                <Text style={styles.smallStatTitle}>Pending</Text>
                <Text style={styles.smallStatNumber}>{pendingCount}</Text>
                <Text style={styles.smallStatSub}>Waiting for response</Text>
              </View>

              <View style={[styles.smallStatCard, { width: statCardWidth }]}>
                <View style={[styles.smallLine, { backgroundColor: "#7DB4FF" }]} />
                <Text style={styles.smallStatTitle}>In Progress</Text>
                <Text style={styles.smallStatNumber}>{inProgressCount}</Text>
                <Text style={styles.smallStatSub}>Currently active</Text>
              </View>

              <View style={[styles.smallStatCard, { width: statCardWidth }]}>
                <View style={[styles.smallLine, { backgroundColor: "#7AD1B7" }]} />
                <Text style={styles.smallStatTitle}>Completed</Text>
                <Text style={styles.smallStatNumber}>{completedCount}</Text>
                <Text style={styles.smallStatSub}>Finished posts</Text>
              </View>
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Requests by this user</Text>
              <Text style={styles.sectionSubtitle}>
                Recent posts and help requests
              </Text>
            </View>
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyBlock}>
            <Text style={styles.emptyText}>No requests created yet.</Text>
          </View>
        }
        renderItem={({ item, index }) => {
          const status = getStatusColors(item.status);

          const cardThemes = [
            "#EEE9F8",
            "#F5EBC6",
            "#E0EEF5",
            "#E1EEE5",
          ];

          const bg = cardThemes[index % cardThemes.length];

          return (
            <View style={[styles.requestCard, { backgroundColor: bg }]}>
              <View
                style={[
                  styles.requestCardTop,
                  isPhoneLike(width) && styles.requestCardTopCompact,
                ]}
              >
                <View style={styles.requestTextWrap}>
                  <Text style={styles.requestTitle}>{item.title}</Text>
                  <Text style={styles.requestTime}>
                    {getTimeAgo(item.created_at)}
                  </Text>
                </View>

                <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
                  <View
                    style={[styles.statusDot, { backgroundColor: status.dot }]}
                  />
                  <Text style={[styles.statusText, { color: status.text }]}>
                    {formatStatus(item.status)}
                  </Text>
                </View>
              </View>

              <Text style={styles.requestDescription}>
                {item.description || "No description provided."}
              </Text>

              <View
                style={[
                  styles.metaRow,
                  isPhoneLike(width) && styles.metaRowCompact,
                ]}
              >
                <View style={styles.metaChip}>
                  <Text style={styles.metaChipLabel}>Address</Text>
                  <Text style={styles.metaChipValue}>
                    {item.address || "Unknown address"}
                  </Text>
                </View>

                <View style={styles.metaChip}>
                  <Text style={styles.metaChipLabel}>Suburb</Text>
                  <Text style={styles.metaChipValue}>
                    {item.suburb || "Unknown suburb"}
                  </Text>
                </View>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

function isPhoneLike(width: number) {
  return width < 680;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#EEF0F7",
  },

  bgWrap: {
    ...StyleSheet.absoluteFillObject,
  },

  bubbleOne: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 120,
    backgroundColor: "rgba(150, 130, 255, 0.14)",
    top: 80,
    left: -70,
  },

  bubbleTwo: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 100,
    backgroundColor: "rgba(129, 221, 191, 0.13)",
    top: 420,
    right: -55,
  },

  softCircleBottom: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: 999,
    backgroundColor: "rgba(162, 208, 247, 0.15)",
    bottom: 150,
    left: -35,
  },

  listContent: {
    padding: 10,
    paddingBottom: 32,
  },

  listContentDesktop: {
    maxWidth: 1180,
    alignSelf: "center",
    width: "100%",
  },

  center: {
    flex: 1,
    backgroundColor: "#EEF0F7",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },

  loadingShell: {
    minWidth: 220,
    backgroundColor: "#EAE4F7",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "#DDD2F2",
    paddingHorizontal: 24,
    paddingVertical: 28,
    alignItems: "center",
  },

  loadingText: {
    color: "#66708B",
    marginTop: 14,
    fontSize: 14,
    fontWeight: "700",
  },

  hero: {
    borderRadius: 34,
    padding: 20,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#DCDDEA",
    overflow: "hidden",
  },

  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },

  heroTopRowCompact: {
    flexDirection: "column",
    gap: 12,
    alignItems: "flex-start",
  },

  avatarWrap: {
    justifyContent: "center",
    alignItems: "center",
  },

  avatarRing: {
    width: 98,
    height: 98,
    borderRadius: 49,
    justifyContent: "center",
    alignItems: "center",
  },

  avatarInner: {
    width: 94,
    height: 94,
    borderRadius: 47,
    backgroundColor: "#F7F2F4",
    justifyContent: "center",
    alignItems: "center",
  },

  avatarText: {
    color: "#2F3764",
    fontSize: 24,
    fontWeight: "900",
  },

  activeBadge: {
    backgroundColor: "rgba(255,255,255,0.55)",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    marginTop: 6,
  },

  activeBadgeText: {
    color: "#66709A",
    fontSize: 13,
    fontWeight: "800",
  },

  name: {
    fontWeight: "900",
    color: "#232B57",
    marginBottom: 8,
  },

  meta: {
    fontSize: 15,
    color: "#6B7396",
    fontWeight: "500",
    marginBottom: 18,
  },

  topStatsRow: {
    gap: 12,
  },

  topStatCard: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.45)",
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },

  topStatNumber: {
    color: "#232B57",
    fontSize: 22,
    fontWeight: "900",
    marginBottom: 4,
  },

  topStatLabel: {
    color: "#7780A2",
    fontSize: 13,
    fontWeight: "600",
  },

  topSection: {
    gap: 14,
    marginBottom: 14,
  },

  topWide: {
    flex: 1.05,
  },

  topNarrow: {
    flex: 0.95,
  },

  accountCard: {
    backgroundColor: "#F4F4F6",
    borderRadius: 26,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E4E5EE",
  },

  summaryCard: {
    backgroundColor: "#F8F4FF",
    borderRadius: 26,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E7E1F6",
  },

  accountHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },

  accountTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: "#2A315D",
  },

  accountInfoTag: {
    fontSize: 13,
    fontWeight: "800",
    color: "#8D93B2",
  },

  infoBlock: {
    marginBottom: 12,
  },

  infoLabel: {
    color: "#8A92B2",
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 4,
  },

  infoValue: {
    color: "#2D345E",
    fontSize: 16,
    fontWeight: "800",
  },

  summaryTitle: {
    color: "#2D345E",
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 8,
  },

  summaryText: {
    color: "#69728F",
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 14,
  },

  actionButtonOuter: {
    borderRadius: 22,
    overflow: "hidden",
  },

  actionButton: {
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
  },

  actionButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
  },

  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 18,
  },

  smallStatCard: {
    backgroundColor: "#F4F4F6",
    borderRadius: 24,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E4E5EE",
  },

  smallLine: {
    width: 50,
    height: 6,
    borderRadius: 999,
    marginBottom: 14,
  },

  smallStatTitle: {
    color: "#6E7696",
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 10,
  },

  smallStatNumber: {
    color: "#222B57",
    fontSize: 28,
    fontWeight: "900",
    marginBottom: 8,
  },

  smallStatSub: {
    color: "#8D94B1",
    fontSize: 13,
    fontWeight: "500",
  },

  sectionCard: {
    backgroundColor: "#F4F4F6",
    borderRadius: 24,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E4E5EE",
  },

  sectionTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: "#2A315D",
    marginBottom: 6,
  },

  sectionSubtitle: {
    color: "#8B93B2",
    fontSize: 14,
    fontWeight: "500",
  },

  requestCard: {
    borderRadius: 24,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "rgba(110, 118, 150, 0.08)",
  },

  requestCardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10,
    gap: 10,
  },

  requestCardTopCompact: {
    flexDirection: "column",
    alignItems: "flex-start",
  },

  requestTextWrap: {
    flex: 1,
  },

  requestTitle: {
    color: "#222B57",
    fontSize: 17,
    fontWeight: "900",
    marginBottom: 4,
  },

  requestTime: {
    color: "#7F88A8",
    fontSize: 12,
    fontWeight: "600",
  },

  requestDescription: {
    color: "#5C6584",
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },

  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },

  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
    marginRight: 6,
  },

  statusText: {
    fontSize: 12,
    fontWeight: "800",
  },

  metaRow: {
    flexDirection: "row",
    gap: 10,
  },

  metaRowCompact: {
    flexDirection: "column",
  },

  metaChip: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.45)",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },

  metaChipLabel: {
    color: "#8A92B2",
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 5,
  },

  metaChipValue: {
    color: "#313961",
    fontSize: 12,
    fontWeight: "700",
  },

  emptyCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#EAE4F7",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "#DDD2F2",
    paddingHorizontal: 22,
    paddingVertical: 26,
    alignItems: "center",
  },

  emptyTitle: {
    color: "#222B57",
    fontSize: 22,
    fontWeight: "900",
    marginBottom: 8,
    textAlign: "center",
  },

  emptyText: {
    color: "#727B9C",
    fontSize: 14,
    textAlign: "center",
  },

  emptyBlock: {
    backgroundColor: "#F4F4F6",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E4E5EE",
    padding: 20,
    alignItems: "center",
  },
});