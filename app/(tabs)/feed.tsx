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
  useWindowDimensions,
  Alert,
  DimensionValue,
} from "react-native";
import { useFocusEffect, router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { supabase } from "../../lib/supabase";
import ResponsiveContainer from "../../components/ui/ResponsiveContainer";
import { getOrCreateConversation } from "../../lib/messages";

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

type FeedMode = "nearby" | "latest" | "none";
type FeedFilter = "all" | "boosted" | "urgent" | "nearby";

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

function isUrgentRequest(item: RequestItem) {
  const text = `${item.title || ""} ${item.description || ""}`.toLowerCase();
  const urgentKeywords = [
    "urgent",
    "asap",
    "emergency",
    "immediately",
    "medical",
    "help now",
    "critical",
  ];

  return urgentKeywords.some((keyword) => text.includes(keyword));
}

function sortRequests(requests: RequestItem[]) {
  return [...requests].sort((a, b) => {
    const aUrgent = isUrgentRequest(a);
    const bUrgent = isUrgentRequest(b);

    if (aUrgent && !bUrgent) return -1;
    if (!aUrgent && bUrgent) return 1;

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
      nearbySuburbs: [] as string[],
      requests: [] as RequestItem[],
      mode: "none" as const,
    };
  }

  const mySuburbRaw = myProfile?.suburb || "";
  const mySuburb = normalize(mySuburbRaw);
  const nearbySuburbsRaw = nearbySuburbMap[mySuburbRaw] || [];
  const nearbySuburbs = nearbySuburbsRaw.map(normalize);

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
      nearbySuburbs: nearbySuburbsRaw,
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
      nearbySuburbs: nearbySuburbsRaw,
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
      nearbySuburbs: nearbySuburbsRaw,
      requests: sortRequests(merged),
      mode: "nearby" as const,
    };
  }

  return {
    currentSuburb: mySuburbRaw,
    nearbySuburbs: nearbySuburbsRaw,
    requests: sortRequests(requests.slice(0, 30)),
    mode: "latest" as const,
  };
}

function FeedCard({
  item,
  index,
  cardWidth,
  compactActions,
}: {
  item: RequestItem;
  index: number;
  cardWidth: DimensionValue;
  compactActions: boolean;
}) {
  const requester = getSingleRequester(item.requester);

  const displayName =
    requester?.full_name ||
    requester?.username ||
    requester?.email ||
    "Unknown user";

  const displaySuburb = item.suburb || requester?.suburb || "Unknown suburb";
  const statusColors = getStatusColors(item.status);
  const boostActive = !!item.is_boosted && isBoostActive(item.boost_expires_at);
  const urgent = isUrgentRequest(item);

  const [startingChat, setStartingChat] = useState(false);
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

  const animatedCardStyle = {
    width: cardWidth as DimensionValue,
    transform: [{ scale }],
  } as const;

  const goToProfile = () => {
    if (!item.user_id) return;
    router.push(`/profile/${item.user_id}`);
  };

  const goToBoost = () => {
    router.push(`/request/boost/${item.id}`);
  };

  const handleOfferHelp = async () => {
    if (!item.user_id || startingChat) return;

    try {
      setStartingChat(true);

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        Alert.alert("Error", "You need to be logged in to message.");
        return;
      }

      const conversationId = await getOrCreateConversation(user.id, item.user_id);

      router.push({
        pathname: "/messages/[id]",
        params: {
          id: conversationId,
          requestId: item.id,
          requestTitle: item.title || "",
          requestDescription: item.description || "",
          requestAddress: item.address || "",
          requestSuburb: item.suburb || "",
          requestStatus: item.status || "",
          requestOwnerId: item.user_id || "",
        },
      });
    } catch (error) {
      console.log("Start conversation error", error);
      Alert.alert("Error", "Could not open chat right now.");
    } finally {
      setStartingChat(false);
    }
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
    <Animated.View style={[styles.cardWrap, animatedCardStyle]}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.bg,
            borderColor: urgent
              ? "#F97316"
              : boostActive
              ? "#7C5CFF"
              : theme.border,
            borderWidth: urgent || boostActive ? 2 : 1,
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

        <View style={styles.badgeRow}>
          {urgent && (
            <View style={styles.urgentBadge}>
              <Text style={styles.urgentBadgeText}>URGENT</Text>
            </View>
          )}

          {boostActive && (
            <View style={styles.boostBadge}>
              <Text style={styles.boostBadgeText}>
                BOOSTED • {item.boost_level || "active"}
              </Text>
            </View>
          )}
        </View>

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

        <View style={[styles.actionRow, compactActions && styles.actionRowCompact]}>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={goToProfile}
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            style={[
              styles.actionBtnOuter,
              compactActions && styles.actionBtnCompactFull,
            ]}
          >
            <LinearGradient
              colors={["#F16FAA", "#F89A50"]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.actionBtn}
            >
              <Text style={styles.actionBtnText}>View profile</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.9}
            onPress={handleOfferHelp}
            style={[
              styles.secondaryBtn,
              compactActions && styles.secondaryBtnCompactHalf,
            ]}
          >
            <Text style={styles.secondaryBtnText}>
              {startingChat ? "Opening..." : "Offer help"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.9}
            onPress={goToBoost}
            style={[
              styles.secondaryBtn,
              urgent && styles.secondaryBtnUrgent,
              compactActions && styles.secondaryBtnCompactHalf,
            ]}
          >
            <Text style={styles.secondaryBtnText}>Boost view</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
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

export default function FeedScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1000;
  const isTablet = width >= 680 && width < 1000;
  const isPhone = width < 680;
  const cardWidth: DimensionValue = isDesktop ? "49%" : "100%";

  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentSuburb, setCurrentSuburb] = useState("");
  const [nearbySuburbs, setNearbySuburbs] = useState<string[]>([]);
  const [feedMode, setFeedMode] = useState<FeedMode>("none");
  const [activeFilter, setActiveFilter] = useState<FeedFilter>("all");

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
        setNearbySuburbs([]);
        setFeedMode("none");
        return;
      }

      const result = await getFeedRequests(user.id);
      setRequests(result.requests);
      setCurrentSuburb(result.currentSuburb);
      setNearbySuburbs(result.nearbySuburbs);
      setFeedMode(result.mode);
    } catch (error) {
      console.log("Feed load crash:", error);
      setRequests([]);
      setCurrentSuburb("");
      setNearbySuburbs([]);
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

  const urgentCount = useMemo(() => {
    return requests.filter((r) => isUrgentRequest(r)).length;
  }, [requests]);

  const filteredRequests = useMemo(() => {
    if (activeFilter === "boosted") {
      return requests.filter(
        (r) => !!r.is_boosted && isBoostActive(r.boost_expires_at)
      );
    }

    if (activeFilter === "urgent") {
      return requests.filter((r) => isUrgentRequest(r));
    }

    if (activeFilter === "nearby") {
      if (feedMode === "nearby") return requests;
      return requests.filter((r) => {
        const requester = getSingleRequester(r.requester);
        const suburbToCheck = normalize(r.suburb || requester?.suburb);
        return nearbySuburbs.map(normalize).includes(suburbToCheck);
      });
    }

    return requests;
  }, [activeFilter, feedMode, nearbySuburbs, requests]);

  const filterOptions: { key: FeedFilter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "nearby", label: "Nearby" },
    { key: "urgent", label: "Urgent" },
    { key: "boosted", label: "Boosted" },
  ];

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
            No community requests found right now. Pull to refresh or add some
            test data.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <BackgroundEffects float1={float1} float2={float2} />

      <ResponsiveContainer maxWidth={1180} contentStyle={styles.pageContent}>
        <LinearGradient
          colors={["#7863F1", "#56B7F1", "#74D692"]}
          start={{ x: 0, y: 0.1 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.hero,
            {
              paddingHorizontal: isDesktop ? 24 : 18,
            },
          ]}
        >
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>Community Feed</Text>
          </View>

          <Text style={[styles.title, { fontSize: isDesktop ? 34 : 30 }]}>
            Friendly Feed
          </Text>
          <Text style={styles.subtitle}>{headerText}</Text>

          <View
            style={[
              styles.statsRow,
              { flexDirection: isTablet || isDesktop ? "row" : "column" },
            ]}
          >
            <View style={[styles.statBox, styles.statBoxLavender]}>
              <Text style={styles.statValueDark}>{requests.length}</Text>
              <Text style={styles.statLabelDark}>Requests</Text>
            </View>

            <View style={[styles.statBox, styles.statBoxBlue]}>
              <Text style={styles.statValueDark}>
                {boostedCount > 0
                  ? `${boostedCount} Boosted`
                  : feedMode === "nearby"
                  ? "Nearby"
                  : "Recent"}
              </Text>
              <Text style={styles.statLabelDark}>Showing</Text>
            </View>

            <View style={[styles.statBox, styles.statBoxWarm]}>
              <Text style={styles.statValueDark}>{urgentCount}</Text>
              <Text style={styles.statLabelDark}>Urgent</Text>
            </View>
          </View>

          <Text style={styles.heroSupportText}>
            Faster discovery, less user effort, and higher visibility for urgent
            or boosted community requests.
          </Text>
        </LinearGradient>

        <View style={styles.filterRow}>
          {filterOptions.map((option) => {
            const active = activeFilter === option.key;
            return (
              <TouchableOpacity
                key={option.key}
                activeOpacity={0.9}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setActiveFilter(option.key)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View
          style={[
            styles.insightRow,
            { flexDirection: isDesktop ? "row" : "column" },
          ]}
        >
          <View style={[styles.insightCard, isDesktop && styles.insightCardDesktop]}>
            <Text style={styles.insightTitle}>Nearby Help</Text>
            <Text style={styles.insightText}>
              Prioritises local suburbs first so users can respond faster and
              reduce travel effort.
            </Text>
          </View>

          <View style={[styles.insightCard, isDesktop && styles.insightCardDesktop]}>
            <Text style={styles.insightTitle}>Boost Visibility</Text>
            <Text style={styles.insightText}>
              Boosted requests stay visible longer and surface higher in the feed.
            </Text>
          </View>

          <View style={[styles.insightCard, isDesktop && styles.insightCardDesktop]}>
            <Text style={styles.insightTitle}>Urgent Signals</Text>
            <Text style={styles.insightText}>
              Time-sensitive requests are highlighted to improve response speed.
            </Text>
          </View>
        </View>

        <FlatList
          data={filteredRequests}
          key={isDesktop ? "desktop-feed" : "mobile-feed"}
          numColumns={isDesktop ? 2 : 1}
          keyExtractor={(item) => item.id}
          scrollEnabled={false}
          contentContainerStyle={styles.listContent}
          columnWrapperStyle={isDesktop ? styles.columnWrap : undefined}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#7A5AF8"
            />
          }
          ListEmptyComponent={
            <View style={styles.filteredEmptyCard}>
              <Text style={styles.filteredEmptyTitle}>No items in this filter</Text>
              <Text style={styles.filteredEmptyText}>
                Try another filter or pull to refresh.
              </Text>
            </View>
          }
          renderItem={({ item, index }) => (
            <FeedCard
              item={item}
              index={index}
              cardWidth={cardWidth}
              compactActions={isPhone}
            />
          )}
        />
      </ResponsiveContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#EEF0F7",
  },

  pageContent: {
    paddingTop: 0,
    paddingBottom: 34,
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
    marginBottom: 12,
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
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: -0.5,
  },

  subtitle: {
    fontSize: 15,
    color: "rgba(255,255,255,0.92)",
    marginTop: 8,
    lineHeight: 22,
    maxWidth: 680,
    fontWeight: "500",
  },

  statsRow: {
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

  statBoxWarm: {
    backgroundColor: "rgba(255, 232, 214, 0.86)",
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

  heroSupportText: {
    color: "rgba(255,255,255,0.94)",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 14,
    maxWidth: 760,
    fontWeight: "600",
  },

  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14,
  },

  filterChip: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D7DCEC",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },

  filterChipActive: {
    backgroundColor: "#6C63FF",
    borderColor: "#6C63FF",
  },

  filterChipText: {
    color: "#5C6481",
    fontSize: 13,
    fontWeight: "800",
  },

  filterChipTextActive: {
    color: "#FFFFFF",
  },

  insightRow: {
    gap: 12,
    marginBottom: 14,
  },

  insightCard: {
    backgroundColor: "rgba(255,255,255,0.84)",
    borderWidth: 1,
    borderColor: "#E2E7F2",
    borderRadius: 20,
    padding: 16,
  },

  insightCardDesktop: {
    flex: 1,
  },

  insightTitle: {
    color: "#1F2440",
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 6,
  },

  insightText: {
    color: "#5E6780",
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "500",
  },

  listContent: {
    paddingBottom: 8,
  },

  columnWrap: {
    justifyContent: "space-between",
    gap: 12,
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
    maxWidth: 90,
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

  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },

  urgentBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#FFF0E8",
    borderWidth: 1,
    borderColor: "#FDBA74",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },

  urgentBadgeText: {
    color: "#C2410C",
    fontSize: 11,
    fontWeight: "900",
  },

  boostBadge: {
    alignSelf: "flex-start",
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

  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    alignItems: "stretch",
  },

  actionRowCompact: {
    gap: 10,
  },

  actionBtnOuter: {
    flex: 1,
    minWidth: 150,
    borderRadius: 18,
    overflow: "hidden",
  },

  actionBtnCompactFull: {
    width: "100%",
    flexBasis: "100%",
    minWidth: "100%",
  },

  actionBtn: {
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },

  actionBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
  },

  secondaryBtn: {
    flex: 1,
    minWidth: 120,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D7DCEC",
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  secondaryBtnCompactHalf: {
    flexBasis: "48%",
    minWidth: "48%",
    flexGrow: 0,
  },

  secondaryBtnUrgent: {
    borderColor: "#FDBA74",
    backgroundColor: "#FFF7ED",
  },

  secondaryBtnText: {
    color: "#3E4766",
    fontSize: 14,
    fontWeight: "800",
    textAlign: "center",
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

  filteredEmptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E2E7F2",
    padding: 22,
    alignItems: "center",
  },

  filteredEmptyTitle: {
    color: "#1D2340",
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 8,
    textAlign: "center",
  },

  filteredEmptyText: {
    color: "#5D6780",
    fontSize: 14,
    textAlign: "center",
    lineHeight: 21,
    fontWeight: "500",
  },
});