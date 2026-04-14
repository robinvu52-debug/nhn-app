import { useCallback, useMemo, useRef, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  Alert,
  Animated,
  useWindowDimensions,
} from "react-native";
import { useFocusEffect, router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { supabase } from "../../lib/supabase";
import { isBoostActive } from "../../lib/boost";
import ResponsiveContainer from "../../components/ui/ResponsiveContainer";
import ResponsiveCard from "../../components/ui/ResponsiveCard";

type ProfileType = {
  id: string;
  username: string | null;
  full_name: string | null;
  email: string | null;
  suburb: string | null;
};

type MyRequest = {
  id: string;
  title: string;
  description: string | null;
  address: string | null;
  suburb: string | null;
  status: string | null;
  created_at?: string | null;
  is_boosted?: boolean | null;
  boost_level?: string | null;
  boost_expires_at?: string | null;
  boost_score?: number | null;
  boost_paid?: boolean | null;
  boost_amount?: number | null;
};

function getInitials(name?: string | null) {
  if (!name) return "U";
  const parts = name.trim().split(" ").filter(Boolean);
  return parts.map((p) => p[0]).join("").slice(0, 2).toUpperCase();
}

function formatStatus(status?: string | null) {
  if (!status) return "Pending";
  const value = status.toLowerCase();
  if (value.includes("completed")) return "Completed";
  if (value.includes("progress")) return "In Progress";
  if (value.includes("pending")) return "Pending";
  return status;
}

function getStatusColor(status?: string | null) {
  const value = (status || "").toLowerCase();
  if (value.includes("completed")) return "#3BB273";
  if (value.includes("progress")) return "#4F8EF7";
  if (value.includes("pending")) return "#F4B740";
  return "#9B8AFB";
}

export default function ProfileScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 980;
  const isTablet = width >= 680 && width < 980;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [me, setMe] = useState<ProfileType | null>(null);
  const [myRequests, setMyRequests] = useState<MyRequest[]>([]);

  const [editingProfile, setEditingProfile] = useState(false);
  const [profileFullName, setProfileFullName] = useState("");
  const [profileUsername, setProfileUsername] = useState("");
  const [profileSuburb, setProfileSuburb] = useState("");

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const floatingLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 2600,
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2600,
          useNativeDriver: true,
        }),
      ])
    );

    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();

    floatingLoop.start();

    return () => {
      floatingLoop.stop();
    };
  }, [fadeAnim, floatAnim]);

  const load = async () => {
    try {
      setLoading(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setLoading(false);
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (profileError) {
        console.log("Profile load error:", profileError.message);
      }

      const { data: requests, error: requestError } = await supabase
        .from("requests")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (requestError) {
        console.log("Requests load error:", requestError.message);
      }

      setMe(profile || null);
      setMyRequests((requests as MyRequest[]) || []);

      setProfileFullName(profile?.full_name || "");
      setProfileUsername(profile?.username || "");
      setProfileSuburb(profile?.suburb || "");
    } catch (error) {
      console.log("Load failed:", error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [])
  );

  const stats = useMemo(() => {
    const total = myRequests.length;
    const completed = myRequests.filter(
      (r) => (r.status || "").toLowerCase() === "completed"
    ).length;
    const inProgress = myRequests.filter((r) =>
      (r.status || "").toLowerCase().includes("progress")
    ).length;
    const pending = myRequests.filter(
      (r) => !r.status || (r.status || "").toLowerCase().includes("pending")
    ).length;
    const boosted = myRequests.filter(
      (r) => !!r.is_boosted && isBoostActive(r.boost_expires_at)
    ).length;

    return { total, completed, inProgress, pending, boosted };
  }, [myRequests]);

  const trustScore = useMemo(() => {
    const base = 60;
    const completedBoost = stats.completed * 8;
    const activeBoost = stats.inProgress * 4;
    const profileBoost = me?.full_name && me?.suburb ? 8 : 0;
    return Math.min(98, base + completedBoost + activeBoost + profileBoost);
  }, [stats.completed, stats.inProgress, me?.full_name, me?.suburb]);

  const displayName = me?.full_name || me?.username || "Your Profile";
  const glowTranslateY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -8],
  });

  const recentRequests = myRequests.slice(0, 5);

  const saveProfile = async () => {
    try {
      setSaving(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Error", "No logged in user found.");
        return;
      }

      const updates = {
        id: user.id,
        full_name: profileFullName.trim() || null,
        username: profileUsername.trim() || null,
        suburb: profileSuburb.trim() || null,
      };

      const { error } = await supabase.from("profiles").upsert(updates);

      if (error) {
        Alert.alert("Update failed", error.message);
        return;
      }

      Alert.alert("Saved", "Your profile was updated.");
      setEditingProfile(false);
      await load();
    } catch (error) {
      console.log("Save error:", error);
      Alert.alert("Error", "Could not save profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRequest = () => {
    router.push("/request/create");
  };

  const handleLogout = async () => {
    try {
      setLoggingOut(true);

      const { error } = await supabase.auth.signOut();

      if (error) {
        Alert.alert("Logout failed", error.message);
        return;
      }

      router.replace("/auth/login");
    } catch (error) {
      console.log("Logout error:", error);
      Alert.alert("Error", "Could not log out.");
    } finally {
      setLoggingOut(false);
    }
  };

  const handleBoostRequest = (requestId: string) => {
    router.push(`/request/boost/${requestId}`);
  };

  const handleContactUs = () => {
    router.push("/contact");
  };

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color="#7A7CF6" />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.orbTop,
          {
            transform: [{ translateY: glowTranslateY }],
            opacity: fadeAnim,
          },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.orbBottom,
          {
            opacity: fadeAnim,
          },
        ]}
      />

      <ResponsiveContainer
        maxWidth={1180}
        contentStyle={styles.container}
      >
        <Animated.View style={{ opacity: fadeAnim }}>
          <LinearGradient
            colors={["#FFF4EC", "#FDEBFF", "#EAF3FF"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.heroTopRow}>
              <View style={styles.avatarOuter}>
                <LinearGradient
                  colors={["#FFB88C", "#DE9BFF", "#8FCBFF"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.avatarRing}
                >
                  <View style={styles.avatarInner}>
                    <Text style={styles.avatarText}>{getInitials(displayName)}</Text>
                  </View>
                </LinearGradient>
              </View>

              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>Active Member</Text>
              </View>
            </View>

            <Text style={[styles.heroTitle, { fontSize: isDesktop ? 32 : 28 }]}>
              {displayName}
            </Text>
            <Text style={styles.heroSub}>
              {me?.suburb || "Unknown suburb"} • helping your local community
            </Text>

            <View
              style={[
                styles.heroPills,
                { flexDirection: isTablet || isDesktop ? "row" : "column" },
              ]}
            >
              <View style={styles.heroPill}>
                <Text style={styles.heroPillNumber}>{stats.total}</Text>
                <Text style={styles.heroPillLabel}>Posts</Text>
              </View>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillNumber}>{stats.completed}</Text>
                <Text style={styles.heroPillLabel}>Completed</Text>
              </View>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillNumber}>{trustScore}</Text>
                <Text style={styles.heroPillLabel}>Trust Score</Text>
              </View>
            </View>
          </LinearGradient>

          <View
            style={[
              styles.topGrid,
              { flexDirection: isDesktop ? "row" : "column" },
            ]}
          >
            <ResponsiveCard style={[styles.accountPanel, isDesktop && styles.topGridWide]}>
              <View style={styles.panelHeaderRow}>
                <Text style={styles.panelTitle}>Account</Text>
                <Text style={styles.panelMini}>info</Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Email</Text>
                <Text style={styles.infoValue}>{me?.email || "No email found"}</Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Username</Text>
                <Text style={styles.infoValue}>{me?.username || "Not set"}</Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Suburb</Text>
                <Text style={styles.infoValue}>{me?.suburb || "Not set"}</Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>A.B.N.</Text>
                <Text style={styles.infoValue}>12 345 678 901</Text>
              </View>
            </ResponsiveCard>

            <ResponsiveCard style={[styles.businessPanel, isDesktop && styles.topGridNarrow]}>
              <View style={styles.panelHeaderRow}>
                <Text style={styles.panelTitle}>Business Identity</Text>
                <Text style={styles.panelMini}>service</Text>
              </View>

              <Text style={styles.businessTitle}>Neighbourhood Help Network</Text>
              <Text style={styles.businessText}>
                Local request sharing, direct communication, boosted visibility,
                and faster nearby support in one app.
              </Text>

              <TouchableOpacity
                style={styles.contactButton}
                onPress={handleContactUs}
                activeOpacity={0.88}
              >
                <Text style={styles.contactButtonText}>Contact Us</Text>
              </TouchableOpacity>
            </ResponsiveCard>
          </View>

          <View
            style={[
              styles.actionRow,
              { flexDirection: isTablet || isDesktop ? "row" : "column" },
            ]}
          >
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => setEditingProfile((v) => !v)}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={["#8B8FF8", "#6FA8FF"]}
                style={styles.actionButtonInner}
              >
                <Text style={styles.actionButtonText}>
                  {editingProfile ? "Close" : "Edit Profile"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleCreateRequest}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={["#FFB88C", "#FF8FA3"]}
                style={styles.actionButtonInner}
              >
                <Text style={styles.actionButtonText}>Create Request</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {editingProfile && (
            <ResponsiveCard style={styles.panel}>
              <View style={styles.panelHeaderRow}>
                <Text style={styles.panelTitle}>Edit your details</Text>
                <Text style={styles.panelMini}>profile</Text>
              </View>

              <TextInput
                style={styles.input}
                value={profileFullName}
                onChangeText={setProfileFullName}
                placeholder="Full Name"
                placeholderTextColor="#8E90B8"
              />
              <TextInput
                style={styles.input}
                value={profileUsername}
                onChangeText={setProfileUsername}
                placeholder="Username"
                placeholderTextColor="#8E90B8"
              />
              <TextInput
                style={styles.input}
                value={profileSuburb}
                onChangeText={setProfileSuburb}
                placeholder="Suburb"
                placeholderTextColor="#8E90B8"
              />

              <TouchableOpacity
                style={styles.saveButton}
                onPress={saveProfile}
                disabled={saving}
                activeOpacity={0.9}
              >
                <LinearGradient
                  colors={["#8B8FF8", "#7ED6C3"]}
                  style={styles.saveButtonInner}
                >
                  <Text style={styles.saveButtonText}>
                    {saving ? "Saving..." : "Save Changes"}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </ResponsiveCard>
          )}

          <View
            style={[
              styles.grid,
              isDesktop ? styles.gridDesktop : styles.gridMobile,
            ]}
          >
            <MetricCard
              title="Total Requests"
              value={stats.total}
              accent="#B4A7FF"
              subtitle="Everything you posted"
              width={isDesktop ? "24%" : "48%"}
            />
            <MetricCard
              title="Pending"
              value={stats.pending}
              accent="#FFD37A"
              subtitle="Waiting for response"
              width={isDesktop ? "24%" : "48%"}
            />
            <MetricCard
              title="In Progress"
              value={stats.inProgress}
              accent="#88B8FF"
              subtitle="Currently active"
              width={isDesktop ? "24%" : "48%"}
            />
            <MetricCard
              title="Boosted"
              value={stats.boosted}
              accent="#7ED6C3"
              subtitle="Priority visibility"
              width={isDesktop ? "24%" : "48%"}
            />
          </View>

          <ResponsiveCard style={styles.summaryPanel}>
            <Text style={styles.summaryTitle}>Your activity</Text>
            <Text style={styles.summaryBig}>{stats.total}</Text>
            <Text style={styles.summarySub}>
              You’ve created {stats.total} request{stats.total === 1 ? "" : "s"} in
              your local network. Strong profile activity helps build trust and
              improves platform reliability.
            </Text>
          </ResponsiveCard>

          <ResponsiveCard style={styles.panel}>
            <View style={styles.panelHeaderRow}>
              <Text style={styles.panelTitle}>Recent activity</Text>
              <Text style={styles.panelMini}>{recentRequests.length} shown</Text>
            </View>

            {recentRequests.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateTitle}>Nothing here yet</Text>
                <Text style={styles.emptyStateText}>
                  Once you create requests, they’ll show up here.
                </Text>
              </View>
            ) : (
              recentRequests.map((r) => {
                const boostActive = isBoostActive(r.boost_expires_at);

                return (
                  <View key={r.id} style={styles.requestCard}>
                    <View
                      style={[
                        styles.requestGlow,
                        { backgroundColor: getStatusColor(r.status) },
                      ]}
                    />

                    <View style={styles.requestTop}>
                      <View style={styles.requestTextWrap}>
                        <Text style={styles.requestTitle}>{r.title}</Text>
                        <Text style={styles.requestMeta}>
                          {r.suburb || r.address || "Location unavailable"}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.statusPill,
                          {
                            backgroundColor: `${getStatusColor(r.status)}18`,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusText,
                            { color: getStatusColor(r.status) },
                          ]}
                        >
                          {formatStatus(r.status)}
                        </Text>
                      </View>
                    </View>

                    {!!r.description && (
                      <Text style={styles.requestDesc}>{r.description}</Text>
                    )}

                    {boostActive && (
                      <View style={styles.boostBadge}>
                        <Text style={styles.boostBadgeText}>
                          Boosted • {r.boost_level || "active"}
                        </Text>
                      </View>
                    )}

                    <TouchableOpacity
                      style={styles.boostButton}
                      onPress={() => handleBoostRequest(r.id)}
                      activeOpacity={0.88}
                    >
                      <LinearGradient
                        colors={["#7C5CFF", "#9C6BFF"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.boostButtonInner}
                      >
                        <Text style={styles.boostButtonText}>
                          {boostActive ? "Boost Again" : "Boost Request"}
                        </Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                );
              })
            )}
          </ResponsiveCard>

          <ResponsiveCard style={styles.logoutPanel}>
            <View style={styles.panelHeaderRow}>
              <Text style={styles.panelTitle}>Session</Text>
              <Text style={styles.panelMini}>secure</Text>
            </View>

            <TouchableOpacity
              onPress={handleLogout}
              disabled={loggingOut}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={["#FF7A7A", "#FF5FA2"]}
                style={styles.logoutButton}
              >
                <Text style={styles.logoutButtonText}>
                  {loggingOut ? "Logging out..." : "Logout"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </ResponsiveCard>
        </Animated.View>
      </ResponsiveContainer>
    </View>
  );
}

function MetricCard({
  title,
  value,
  subtitle,
  accent,
  width,
}: {
  title: string;
  value: number;
  subtitle: string;
  accent: string;
  width: number | `${number}%`;
}) {
  return (
    <View style={[styles.metricCard, { width }]}>
      <View style={[styles.metricAccent, { backgroundColor: accent }]} />
      <Text style={styles.metricTitle}>{title}</Text>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricSubtitle}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F7F8FC",
  },
  container: {
    paddingBottom: 40,
  },
  loadingWrap: {
    flex: 1,
    backgroundColor: "#F7F8FC",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    color: "#6F7394",
    marginTop: 12,
    fontSize: 14,
  },
  orbTop: {
    position: "absolute",
    top: 60,
    right: -30,
    width: 160,
    height: 160,
    borderRadius: 999,
    backgroundColor: "rgba(255, 184, 140, 0.22)",
  },
  orbBottom: {
    position: "absolute",
    bottom: 120,
    left: -20,
    width: 140,
    height: 140,
    borderRadius: 999,
    backgroundColor: "rgba(173, 216, 255, 0.18)",
  },
  heroCard: {
    borderRadius: 28,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(110, 120, 160, 0.10)",
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  avatarOuter: {
    shadowColor: "#D8B4FE",
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  avatarRing: {
    padding: 2,
    borderRadius: 999,
  },
  avatarInner: {
    width: 82,
    height: 82,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    color: "#31355B",
    fontSize: 26,
    fontWeight: "900",
  },
  heroBadge: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.75)",
  },
  heroBadgeText: {
    color: "#5E6288",
    fontSize: 12,
    fontWeight: "800",
  },
  heroTitle: {
    marginTop: 16,
    color: "#252847",
    fontWeight: "900",
  },
  heroSub: {
    marginTop: 6,
    color: "#666B8A",
    fontSize: 14,
  },
  heroPills: {
    gap: 10,
    marginTop: 18,
  },
  heroPill: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.7)",
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  heroPillNumber: {
    color: "#252847",
    fontSize: 18,
    fontWeight: "900",
  },
  heroPillLabel: {
    color: "#767C9E",
    fontSize: 12,
    marginTop: 3,
  },
  topGrid: {
    gap: 14,
    marginBottom: 16,
  },
  topGridWide: {
    flex: 1.15,
  },
  topGridNarrow: {
    flex: 0.85,
  },
  accountPanel: {
    backgroundColor: "#FFFFFF",
  },
  businessPanel: {
    backgroundColor: "#F8F5FF",
  },
  businessTitle: {
    color: "#252847",
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 8,
  },
  businessText: {
    color: "#6D7290",
    fontSize: 14,
    lineHeight: 21,
  },
  contactButton: {
    marginTop: 16,
    backgroundColor: "#6C63FF",
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
  },
  contactButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
  },
  infoRow: {
    marginBottom: 12,
  },
  infoLabel: {
    color: "#8D92B3",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 4,
    textTransform: "uppercase",
  },
  infoValue: {
    color: "#252847",
    fontSize: 15,
    fontWeight: "700",
  },
  actionRow: {
    gap: 12,
    marginBottom: 16,
  },
  actionButton: {
    flex: 1,
  },
  actionButtonInner: {
    borderRadius: 18,
    paddingVertical: 15,
    alignItems: "center",
  },
  actionButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
  },
  panel: {
    backgroundColor: "#FFFFFF",
    marginBottom: 16,
  },
  logoutPanel: {
    backgroundColor: "#FFFFFF",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 95, 162, 0.18)",
  },
  panelHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  panelTitle: {
    color: "#252847",
    fontSize: 18,
    fontWeight: "900",
  },
  panelMini: {
    color: "#8D92B3",
    fontSize: 12,
    textTransform: "uppercase",
    fontWeight: "700",
  },
  input: {
    backgroundColor: "#F5F7FC",
    color: "#252847",
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E6EAF3",
  },
  saveButton: {
    marginTop: 4,
  },
  saveButtonInner: {
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 14,
  },
  logoutButton: {
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: "center",
  },
  logoutButtonText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 15,
  },
  grid: {
    marginBottom: 16,
  },
  gridDesktop: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  gridMobile: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  metricCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(110, 120, 160, 0.10)",
  },
  metricAccent: {
    width: 40,
    height: 5,
    borderRadius: 999,
    marginBottom: 14,
  },
  metricTitle: {
    color: "#787D9B",
    fontSize: 13,
    fontWeight: "700",
  },
  metricValue: {
    color: "#252847",
    fontSize: 30,
    fontWeight: "900",
    marginTop: 8,
  },
  metricSubtitle: {
    color: "#8C92B2",
    fontSize: 12,
    marginTop: 6,
  },
  summaryPanel: {
    backgroundColor: "#FFFFFF",
    marginBottom: 16,
  },
  summaryTitle: {
    color: "#252847",
    fontSize: 18,
    fontWeight: "900",
  },
  summaryBig: {
    color: "#7A7CF6",
    fontSize: 40,
    fontWeight: "900",
    marginTop: 8,
  },
  summarySub: {
    color: "#6D7290",
    fontSize: 14,
    marginTop: 6,
    lineHeight: 20,
  },
  emptyState: {
    backgroundColor: "#F5F7FC",
    borderRadius: 18,
    padding: 16,
  },
  emptyStateTitle: {
    color: "#252847",
    fontWeight: "800",
    fontSize: 16,
  },
  emptyStateText: {
    color: "#7B80A0",
    marginTop: 6,
    lineHeight: 20,
  },
  requestCard: {
    backgroundColor: "#FDFDFF",
    borderRadius: 20,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#ECEFF6",
    overflow: "hidden",
  },
  requestGlow: {
    position: "absolute",
    top: 14,
    left: 0,
    width: 5,
    height: 56,
    borderRadius: 999,
  },
  requestTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  requestTextWrap: {
    flex: 1,
    paddingLeft: 10,
  },
  requestTitle: {
    color: "#252847",
    fontSize: 15,
    fontWeight: "800",
  },
  requestMeta: {
    color: "#7E84A4",
    marginTop: 4,
    fontSize: 12,
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "800",
  },
  requestDesc: {
    color: "#68708F",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
    marginLeft: 10,
  },
  boostBadge: {
    alignSelf: "flex-start",
    marginTop: 12,
    marginLeft: 10,
    backgroundColor: "#EFE7FF",
    borderWidth: 1,
    borderColor: "#D7C7FF",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  boostBadgeText: {
    color: "#6E4DDB",
    fontSize: 12,
    fontWeight: "800",
  },
  boostButton: {
    marginTop: 12,
    marginLeft: 10,
    borderRadius: 16,
    overflow: "hidden",
  },
  boostButtonInner: {
    paddingVertical: 13,
    paddingHorizontal: 14,
    alignItems: "center",
    borderRadius: 16,
  },
  boostButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
});