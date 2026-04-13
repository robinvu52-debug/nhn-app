import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Animated,
  Easing,
} from "react-native";
import { useFocusEffect, router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { supabase } from "../../lib/supabase";

const nearbySuburbMap: Record<string, string[]> = {
  Belmore: ["Bankstown", "Burwood", "Strathfield", "Ashfield"],
  Bankstown: ["Belmore", "Burwood", "Ashfield", "Strathfield"],
  Burwood: ["Strathfield", "Ashfield", "Belmore", "Bankstown", "Parramatta"],
  Strathfield: ["Burwood", "Ashfield", "Belmore", "Parramatta"],
  Ashfield: ["Burwood", "Strathfield", "Belmore", "Newtown"],
  Newtown: ["Ashfield", "Burwood", "Parramatta"],
  Parramatta: ["Burwood", "Strathfield", "Chatswood"],
  Chatswood: ["Chatswood West", "Roseville", "Willoughby", "Lane Cove", "Artarmon"],
  "Chatswood West": ["Chatswood", "Roseville", "Willoughby", "Lane Cove"],
  Roseville: ["Chatswood", "Chatswood West", "Willoughby"],
  Willoughby: ["Chatswood", "Chatswood West", "Roseville", "Artarmon", "Naremburn"],
  Artarmon: ["Chatswood", "Willoughby", "Lane Cove", "St Leonards"],
  "Lane Cove": ["Artarmon", "Lane Cove North", "Chatswood", "Chatswood West"],
  "Lane Cove North": ["Lane Cove", "Artarmon", "Chatswood"],
  "St Leonards": ["Artarmon", "Naremburn", "Crows Nest", "North Sydney"],
  "Crows Nest": ["St Leonards", "Naremburn", "North Sydney"],
  Naremburn: ["St Leonards", "Crows Nest", "Willoughby"],
  "North Sydney": ["St Leonards", "Crows Nest", "Naremburn"],
};

type Profile = {
  id: string;
  username: string | null;
  full_name: string | null;
  email: string | null;
  suburb: string | null;
};

type RequestItem = {
  id: string;
  title: string;
  description: string | null;
  address: string | null;
  suburb: string | null;
  status: string | null;
  user_id: string;
  created_at: string | null;
  is_boosted?: boolean | null;
  boost_score?: number | null;
  boost_expires_at?: string | null;
  boost_level?: string | null;
  requester: Profile | Profile[] | null;
};

function normalize(value: string | null | undefined) {
  return (value || "").trim().toLowerCase();
}

function formatStatus(status: string | null | undefined) {
  const raw = normalize(status);
  if (raw === "in progress" || raw === "in_progress") return "In progress";
  if (raw === "completed") return "Completed";
  return "Open";
}

function getStatusColors(status: string | null | undefined) {
  const raw = normalize(status);

  if (raw === "completed") {
    return {
      bg: "#E5F5EA",
      border: "#C6E8D1",
      text: "#2E7D57",
      dot: "#5CC98A",
    };
  }

  if (raw === "in progress" || raw === "in_progress") {
    return {
      bg: "#F7EDC8",
      border: "#EAD9A0",
      text: "#8A6B19",
      dot: "#D9B54A",
    };
  }

  return {
    bg: "#ECE5FF",
    border: "#D8CCFF",
    text: "#6A57D2",
    dot: "#7A68E8",
  };
}

function getInitials(name?: string | null) {
  if (!name) return "U";
  const parts = name.trim().split(" ").filter(Boolean);
  if (parts.length === 1) return parts[0][0]?.toUpperCase() || "U";
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
}

function getSingleRequester(value: Profile | Profile[] | null | undefined) {
  if (!value) return null;
  return Array.isArray(value) ? value[0] || null : value;
}

function timeAgo(dateString?: string | null) {
  if (!dateString) return "Recently";
  const now = new Date().getTime();
  const then = new Date(dateString).getTime();
  const diff = Math.max(0, now - then);

  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

function isBoostActive(expires?: string | null) {
  if (!expires) return false;
  return new Date(expires).getTime() > Date.now();
}

function sortRequests(requests: RequestItem[]) {
  return [...requests].sort((a, b) => {
    const aActive = !!a.is_boosted && isBoostActive(a.boost_expires_at);
    const bActive = !!b.is_boosted && isBoostActive(b.boost_expires_at);

    if (aActive && !bActive) return -1;
    if (!aActive && bActive) return 1;

    const aScore = aActive ? a.boost_score || 0 : 0;
    const bScore = bActive ? b.boost_score || 0 : 0;

    if (bScore !== aScore) {
      return bScore - aScore;
    }

    return (
      new Date(b.created_at || 0).getTime() -
      new Date(a.created_at || 0).getTime()
    );
  });
}

async function getFeedRequests(userId: string) {
  const { data: myProfile, error: profileError } = await supabase
    .from("profiles")
    .select("id, suburb")
    .eq("id", userId)
    .single();

  if (profileError) {
    console.log("Profile fetch error:", profileError);
    return {
      currentSuburb: "",
      requests: [] as RequestItem[],
      mode: "none" as const,
    };
  }

  const mySuburbRaw = myProfile?.suburb || "";
  const mySuburb = normalize(mySuburbRaw);
  const nearbySuburbs = (nearbySuburbMap[mySuburbRaw] || []).map(normalize);

  const { data: allRequests, error: requestsError } = await supabase
    .from("requests")
    .select(`
      id,
      title,
      description,
      address,
      suburb,
      status,
      user_id,
      created_at,
      is_boosted,
      boost_score,
      boost_expires_at,
      boost_level,
      requester:profiles!requests_user_id_fkey (
        id,
        username,
        full_name,
        email,
        suburb
      )
    `)
    .neq("user_id", userId)
    .order("created_at", { ascending: false });

  if (requestsError) {
    console.log("Requests fetch error:", requestsError);
    return {
      currentSuburb: mySuburbRaw,
      requests: [] as RequestItem[],
      mode: "none" as const,
    };
  }

  const requests = ((allRequests || []) as RequestItem[]).filter(
    (item) => item.user_id
  );

  if (!mySuburb) {
    return {
      currentSuburb: mySuburbRaw,
      requests: sortRequests(requests.slice(0, 30)),
      mode: "latest" as const,
    };
  }

  const sameSuburb = requests.filter((r) => {
    const requester = getSingleRequester(r.requester);
    const suburbToCheck = normalize(r.suburb || requester?.suburb);
    return suburbToCheck === mySuburb;
  });

  const nearby = requests.filter((r) => {
    const requester = getSingleRequester(r.requester);
    const suburbToCheck = normalize(r.suburb || requester?.suburb);
    return nearbySuburbs.includes(suburbToCheck);
  });

  const merged = [...sameSuburb, ...nearby].filter(
    (item, index, arr) => index === arr.findIndex((x) => x.id === item.id)
  );

  if (merged.length > 0) {
    return {
      currentSuburb: mySuburbRaw,
      requests: sortRequests(merged),
      mode: "nearby" as const,
    };
  }

  return {
    currentSuburb: mySuburbRaw,
    requests: sortRequests(requests.slice(0, 30)),
    mode: "latest" as const,
  };
}

function FeedCard({ item, index }: { item: RequestItem; index: number }) {
  const requester = getSingleRequester(item.requester);

  const displayName =
    requester?.full_name ||
    requester?.username ||
    requester?.email ||
    "Unknown user";

  const displaySuburb = item.suburb || requester?.suburb || "Unknown suburb";
  const statusColors = getStatusColors(item.status);
  const boostActive = !!item.is_boosted && isBoostActive(item.boost_expires_at);

  const scale = useRef(new Animated.Value(1)).current;

  const pastelCardThemes = [
    {
      bg: "#E9E3F6",
      border: "#DDD2F2",
      chip: "#F7F2FF",
    },
    {
      bg: "#F3E6BA",
      border: "#E7D89B",
      chip: "#FFF8DE",
    },
    {
      bg: "#D8EAF4",
      border: "#C7DEE9",
      chip: "#EFF8FD",
    },
    {
      bg: "#D9E9DD",
      border: "#C9DDCF",
      chip: "#EDF8F0",
    },
  ];

  const theme = pastelCardThemes[index % pastelCardThemes.length];

  const goToProfile = () => {
    if (!item.user_id) return;
    router.push(`/profile/${item.user_id}`);
  };

  const onPressIn = () => {
    Animated.spring(scale, {
      toValue: 0.985,
      useNativeDriver: true,
      speed: 40,
      bounciness: 4,
    }).start();
  };

  const onPressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 40,
      bounciness: 5,
    }).start();
  };

  return (
    <Animated.View style={[styles.cardWrap, { transform: [{ scale }] }]}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.bg,
            borderColor: boostActive ? "#7C5CFF" : theme.border,
            borderWidth: boostActive ? 2 : 1,
          },
        ]}
      >
        <View style={styles.userRow}>
          <LinearGradient
            colors={["#7A5AF8", "#61B8F6", "#75D79A"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>
              {getInitials(
                requester?.full_name || requester?.username || requester?.email
              )}
            </Text>
          </LinearGradient>

          <View style={styles.userInfo}>
            <Text style={styles.userName} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.userMeta} numberOfLines={1}>
              {displaySuburb} · {timeAgo(item.created_at)}
            </Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor: statusColors.bg,
                borderColor: statusColors.border,
              },
            ]}
          >
            <View style={[styles.statusDot, { backgroundColor: statusColors.dot }]} />
            <Text style={[styles.statusText, { color: statusColors.text }]}>
              {formatStatus(item.status)}
            </Text>
          </View>
        </View>

        {boostActive && (
          <View style={styles.boostBadge}>
            <Text style={styles.boostBadgeText}>
              BOOSTED • {item.boost_level || "active"}
            </Text>
          </View>
        )}

        <Text style={styles.requestTitle}>{item.title}</Text>

        <Text style={styles.requestDescription}>
          {item.description || "No description provided."}
        </Text>

        <View style={styles.metaRow}>
          <View
            style={[
              styles.metaChip,
              {
                backgroundColor: theme.chip,
                borderColor: "rgba(60, 66, 87, 0.08)",
              },
            ]}
          >
            <Text style={styles.metaLabel}>Suburb</Text>
            <Text style={styles.metaValue}>{displaySuburb}</Text>
          </View>

          <View
            style={[
              styles.metaChip,
              {
                backgroundColor: theme.chip,
                borderColor: "rgba(60, 66, 87, 0.08)",
              },
            ]}
          >
            <Text style={styles.metaLabel}>Address</Text>
            <Text style={styles.metaValue} numberOfLines={1}>
              {item.address || displaySuburb}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={goToProfile}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          style={styles.helpBtnOuter}
        >
          <LinearGradient
            colors={["#F16FAA", "#F89A50"]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.helpBtn}
          >
            <Text style={styles.helpBtnText}>View profile</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

export default function FeedScreen() {
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentSuburb, setCurrentSuburb] = useState("");
  const [feedMode, setFeedMode] = useState<"nearby" | "latest" | "none">("none");

  const float1 = useRef(new Animated.Value(0)).current;
  const float2 = useRef(new Animated.Value(0)).current;

  const loadFeed = async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        console.log("User fetch error:", userError);
        setRequests([]);
        setCurrentSuburb("");
        setFeedMode("none");
        return;
      }

      const result = await getFeedRequests(user.id);
      setRequests(result.requests);
      setCurrentSuburb(result.currentSuburb);
      setFeedMode(result.mode);
    } catch (error) {
      console.log("Feed load crash:", error);
      setRequests([]);
      setCurrentSuburb("");
      setFeedMode("none");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadFeed(true);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadFeed(false);
    }, [])
  );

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

  const onRefresh = async () => {
    setRefreshing(true);
    await loadFeed(false);
  };

  const headerText = useMemo(() => {
    if (feedMode === "nearby") {
      return `Recent requests near ${currentSuburb || "you"}`;
    }
    return "See who nearby needs help today";
  }, [feedMode, currentSuburb]);

  const boostedCount = useMemo(() => {
    return requests.filter(
      (r) => !!r.is_boosted && isBoostActive(r.boost_expires_at)
    ).length;
  }, [requests]);

  if (loading) {
    return (
      <View style={styles.center}>
        <View style={styles.loadingShell}>
          <ActivityIndicator size="large" color="#7A5AF8" />
          <Text style={styles.loadingText}>Loading requests...</Text>
        </View>
      </View>
    );
  }

  if (requests.length === 0) {
    return (
      <View style={styles.emptyScreen}>
        <BackgroundEffects float1={float1} float2={float2} />
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Nothing here yet</Text>
          <Text style={styles.emptyText}>
            No community requests found right now. Pull to refresh or add some test data.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <BackgroundEffects float1={float1} float2={float2} />

      <LinearGradient
        colors={["#7863F1", "#56B7F1", "#74D692"]}
        start={{ x: 0, y: 0.1 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroBadge}>
          <Text style={styles.heroBadgeText}>Community Feed</Text>
        </View>

        <Text style={styles.title}>Friendly Feed</Text>
        <Text style={styles.subtitle}>{headerText}</Text>

        <View style={styles.statsRow}>
          <View style={[styles.statBox, styles.statBoxLavender]}>
            <Text style={styles.statValueDark}>{requests.length}</Text>
            <Text style={styles.statLabelDark}>Requests</Text>
          </View>

          <View style={[styles.statBox, styles.statBoxBlue]}>
            <Text style={styles.statValueDark}>
              {boostedCount > 0 ? `${boostedCount} Boosted` : feedMode === "nearby" ? "Nearby" : "Recent"}
            </Text>
            <Text style={styles.statLabelDark}>Showing</Text>
          </View>
        </View>
      </LinearGradient>

      <FlatList
        data={requests}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#7A5AF8"
          />
        }
        renderItem={({ item, index }) => <FeedCard item={item} index={index} />}
      />
    </View>
  );
}

function BackgroundEffects({
  float1,
  float2,
}: {
  float1: Animated.Value;
  float2: Animated.Value;
}) {
  const bubble1Style = {
    transform: [
      {
        translateX: float1.interpolate({
          inputRange: [0, 1],
          outputRange: [-8, 18],
        }),
      },
      {
        translateY: float1.interpolate({
          inputRange: [0, 1],
          outputRange: [0, 18],
        }),
      },
    ],
  };

  const bubble2Style = {
    transform: [
      {
        translateX: float2.interpolate({
          inputRange: [0, 1],
          outputRange: [10, -18],
        }),
      },
      {
        translateY: float2.interpolate({
          inputRange: [0, 1],
          outputRange: [0, 24],
        }),
      },
    ],
  };

  return (
    <View pointerEvents="none" style={styles.bgWrap}>
      <Animated.View style={[styles.bubbleOne, bubble1Style]} />
      <Animated.View style={[styles.bubbleTwo, bubble2Style]} />
      <View style={styles.softShapeOne} />
      <View style={styles.softShapeTwo} />
      <View style={styles.softCircleBottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#EEF0F7",
  },

  center: {
    flex: 1,
    backgroundColor: "#EEF0F7",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },

  bgWrap: {
    ...StyleSheet.absoluteFillObject,
  },

  bubbleOne: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 120,
    backgroundColor: "rgba(149, 120, 255, 0.15)",
    top: 80,
    left: -70,
  },

  bubbleTwo: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 100,
    backgroundColor: "rgba(126, 217, 146, 0.14)",
    top: 330,
    right: -50,
  },

  softShapeOne: {
    position: "absolute",
    width: 140,
    height: 140,
    borderRadius: 999,
    backgroundColor: "rgba(187, 169, 255, 0.14)",
    bottom: 210,
    left: 10,
  },

  softShapeTwo: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 999,
    backgroundColor: "rgba(148, 214, 224, 0.16)",
    bottom: 120,
    right: 14,
  },

  softCircleBottom: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 999,
    backgroundColor: "rgba(145, 213, 191, 0.18)",
    bottom: 36,
    left: 60,
  },

  hero: {
    marginHorizontal: 10,
    marginTop: 12,
    marginBottom: 12,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 18,
    borderRadius: 34,
    overflow: "hidden",
  },

  heroBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.20)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    marginBottom: 14,
  },

  heroBadgeText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },

  title: {
    fontSize: 30,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: -0.5,
  },

  subtitle: {
    fontSize: 15,
    color: "rgba(255,255,255,0.92)",
    marginTop: 8,
    lineHeight: 22,
    maxWidth: "92%",
    fontWeight: "500",
  },

  statsRow: {
    flexDirection: "row",
    marginTop: 18,
    gap: 12,
  },

  statBox: {
    flex: 1,
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
  },

  statBoxLavender: {
    backgroundColor: "rgba(235, 228, 255, 0.78)",
    borderColor: "rgba(255,255,255,0.20)",
  },

  statBoxBlue: {
    backgroundColor: "rgba(221, 242, 255, 0.82)",
    borderColor: "rgba(255,255,255,0.20)",
  },

  statValueDark: {
    color: "#1D2340",
    fontSize: 20,
    fontWeight: "900",
  },

  statLabelDark: {
    color: "#5F6787",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 5,
  },

  listContent: {
    paddingHorizontal: 10,
    paddingBottom: 34,
  },

  cardWrap: {
    marginBottom: 16,
    shadowColor: "#93A1C6",
    shadowRadius: 16,
    shadowOpacity: 0.14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },

  card: {
    borderRadius: 28,
    borderWidth: 1,
    padding: 16,
  },

  userRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },

  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },

  avatarText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 14,
  },

  userInfo: {
    flex: 1,
    paddingRight: 8,
  },

  userName: {
    color: "#1F2440",
    fontSize: 15,
    fontWeight: "800",
  },

  userMeta: {
    color: "#5E6780",
    fontSize: 12,
    marginTop: 4,
    fontWeight: "500",
  },

  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },

  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 7,
  },

  statusText: {
    fontSize: 11,
    fontWeight: "800",
  },

  boostBadge: {
    alignSelf: "flex-start",
    marginBottom: 10,
    backgroundColor: "#EFE7FF",
    borderWidth: 1,
    borderColor: "#D7C7FF",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },

  boostBadgeText: {
    color: "#6E4DDB",
    fontSize: 11,
    fontWeight: "900",
  },

  requestTitle: {
    color: "#1D2340",
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 8,
  },

  requestDescription: {
    color: "#525B74",
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 14,
    fontWeight: "500",
  },

  metaRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },

  metaChip: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },

  metaLabel: {
    color: "#747B92",
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 5,
  },

  metaValue: {
    color: "#2A304A",
    fontSize: 12,
    fontWeight: "800",
  },

  helpBtnOuter: {
    borderRadius: 18,
    overflow: "hidden",
  },

  helpBtn: {
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },

  helpBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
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
    shadowColor: "#93A1C6",
    shadowRadius: 12,
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },

  loadingText: {
    color: "#58627D",
    marginTop: 14,
    fontSize: 14,
    fontWeight: "700",
  },

  emptyScreen: {
    flex: 1,
    backgroundColor: "#EEF0F7",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },

  emptyCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#EAE4F7",
    borderRadius: 30,
    borderWidth: 1,
    borderColor: "#DDD2F2",
    paddingHorizontal: 22,
    paddingVertical: 26,
    alignItems: "center",
    shadowColor: "#93A1C6",
    shadowRadius: 14,
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },

  emptyTitle: {
    color: "#1D2340",
    fontSize: 22,
    fontWeight: "900",
    marginBottom: 8,
    textAlign: "center",
  },

  emptyText: {
    color: "#5D6780",
    fontSize: 14,
    textAlign: "center",
    lineHeight: 21,
    fontWeight: "500",
  },
});