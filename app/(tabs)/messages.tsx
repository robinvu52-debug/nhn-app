import { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  TextInput,
  TouchableOpacity,
  RefreshControl,
  useWindowDimensions,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { supabase } from "../../lib/supabase";
import { Colors } from "../../constants/colors";
import ResponsiveContainer from "../../components/ui/ResponsiveContainer";
import ResponsiveCard from "../../components/ui/ResponsiveCard";
import {
  getConversationPreviews,
  getOrCreateConversation,
  searchUsers,
  ConversationPreview,
  ProfileLite,
} from "../../lib/messages";

function getDisplayName(user: ProfileLite | null) {
  if (!user) return "Unknown User";
  return user.full_name || user.username || user.email || "Unknown User";
}

function getInitials(name?: string | null) {
  if (!name) return "U";
  const parts = name.trim().split(" ").filter(Boolean);
  if (parts.length === 1) return parts[0][0]?.toUpperCase() || "U";
  return ((parts[0][0] || "") + (parts[1][0] || "")).toUpperCase();
}

export default function MessagesTabScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 980;
  const isTablet = width >= 680 && width < 980;

  const [loading, setLoading] = useState(true);
  const [startingChat, setStartingChat] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [currentUserId, setCurrentUserId] = useState("");
  const [conversations, setConversations] = useState<ConversationPreview[]>([]);

  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ProfileLite[]>([]);
  const [searching, setSearching] = useState(false);

  const loadInbox = async (showLoader = true) => {
    if (showLoader) setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setCurrentUserId("");
      setConversations([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    setCurrentUserId(user.id);

    try {
      const previews = await getConversationPreviews(user.id);
      setConversations(previews);
    } catch (error) {
      console.log("Inbox load error", error);
      setConversations([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadInbox(true);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadInbox(false);
    }, [])
  );

  useEffect(() => {
    if (!currentUserId) return;

    const channel = supabase
      .channel(`inbox-refresh-${currentUserId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        async () => {
          await loadInbox(false);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadInbox(false);
  };

  const runSearch = async (text: string) => {
    setQuery(text);

    if (!currentUserId) return;

    const trimmed = text.trim();

    if (!trimmed) {
      setSearchResults([]);
      return;
    }

    setSearching(true);

    try {
      const users = await searchUsers(trimmed, currentUserId);
      setSearchResults(users);
    } catch (error) {
      console.log("User search error", error);
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const startConversationWithUser = async (otherUserId: string) => {
    if (!currentUserId || startingChat) return;

    setStartingChat(true);

    try {
      const conversationId = await getOrCreateConversation(
        currentUserId,
        otherUserId
      );

      setQuery("");
      setSearchResults([]);

      await loadInbox(false);
      router.push(`/messages/${conversationId}`);
    } catch (error) {
      console.log("Start conversation error", error);
    } finally {
      setStartingChat(false);
    }
  };

  const searchMode = query.trim().length > 0;

  const inboxSummary = useMemo(() => {
    return conversations.length === 1
      ? "1 active conversation"
      : `${conversations.length} active conversations`;
  }, [conversations.length]);

  if (loading) {
    return (
      <View style={styles.center}>
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading your messages...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ResponsiveContainer
        maxWidth={1180}
        contentStyle={styles.pageContent}
      >
        <LinearGradient
          colors={["#7863F1", "#56B7F1", "#74D692"]}
          start={{ x: 0, y: 0.1 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>Communication Hub</Text>
          </View>

          <Text style={[styles.title, { fontSize: isDesktop ? 34 : 30 }]}>
            Messages
          </Text>
          <Text style={styles.subtitle}>
            Talk to people, help faster, and keep local support organised in one place.
          </Text>

          <View
            style={[
              styles.heroStatsRow,
              { flexDirection: isTablet || isDesktop ? "row" : "column" },
            ]}
          >
            <View style={[styles.heroStatBox, styles.heroStatLavender]}>
              <Text style={styles.heroStatValue}>{conversations.length}</Text>
              <Text style={styles.heroStatLabel}>Chats</Text>
            </View>

            <View style={[styles.heroStatBox, styles.heroStatBlue]}>
              <Text style={styles.heroStatValue}>
                {searchMode ? searchResults.length : "Live"}
              </Text>
              <Text style={styles.heroStatLabel}>
                {searchMode ? "Results" : "Inbox"}
              </Text>
            </View>

            <View style={[styles.heroStatBox, styles.heroStatWarm]}>
              <Text style={styles.heroStatValue}>Fast</Text>
              <Text style={styles.heroStatLabel}>Response flow</Text>
            </View>
          </View>
        </LinearGradient>

        <View
          style={[
            styles.topSection,
            { flexDirection: isDesktop ? "row" : "column" },
          ]}
        >
          <ResponsiveCard style={[styles.searchCard, isDesktop && styles.searchCardDesktop]}>
            <Text style={styles.cardTitle}>Start a Conversation</Text>
            <Text style={styles.cardText}>
              Search by name, username, or email to contact a helper or requester.
            </Text>

            <TextInput
              value={query}
              onChangeText={runSearch}
              placeholder="Search people to message..."
              placeholderTextColor={Colors.subtext}
              style={styles.searchInput}
            />

            <View style={styles.quickInfoRow}>
              <View style={styles.quickInfoChip}>
                <Text style={styles.quickInfoChipText}>Direct help chat</Text>
              </View>
              <View style={styles.quickInfoChip}>
                <Text style={styles.quickInfoChipText}>Fast response</Text>
              </View>
            </View>
          </ResponsiveCard>

          <ResponsiveCard style={[styles.insightCard, isDesktop && styles.insightCardDesktop]}>
            <Text style={styles.cardTitle}>Why this helps</Text>
            <Text style={styles.cardText}>
              Messaging reduces user effort, speeds up coordination, and keeps
              request discussions in one place instead of moving off-platform.
            </Text>

            <View style={styles.insightList}>
              <Text style={styles.insightItem}>• Direct communication</Text>
              <Text style={styles.insightItem}>• Better service coordination</Text>
              <Text style={styles.insightItem}>• Stronger product completeness</Text>
            </View>
          </ResponsiveCard>
        </View>

        {searchMode ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>People</Text>
              <View style={styles.sectionPill}>
                <Text style={styles.sectionPillText}>Search</Text>
              </View>
            </View>

            {searching ? (
              <View style={styles.smallState}>
                <ActivityIndicator color={Colors.primary} />
                <Text style={styles.smallStateText}>Finding users...</Text>
              </View>
            ) : searchResults.length === 0 ? (
              <ResponsiveCard style={styles.emptyCard}>
                <Text style={styles.emptyEmoji}>🔍</Text>
                <Text style={styles.emptyTitle}>No users found</Text>
                <Text style={styles.emptyText}>
                  Try another name, username, or email.
                </Text>
              </ResponsiveCard>
            ) : (
              <FlatList
                data={searchResults}
                key={isDesktop ? "desktop-search" : "mobile-search"}
                keyExtractor={(item) => item.id}
                numColumns={isDesktop ? 2 : 1}
                scrollEnabled={false}
                columnWrapperStyle={isDesktop ? styles.columnWrap : undefined}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                renderItem={({ item }) => {
                  const displayName = getDisplayName(item);

                  return (
                    <TouchableOpacity
                      style={[
                        styles.userCard,
                        isDesktop && styles.gridCard,
                      ]}
                      activeOpacity={0.85}
                      onPress={() => startConversationWithUser(item.id)}
                    >
                      <LinearGradient
                        colors={["#7A5AF8", "#61B8F6", "#75D79A"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.avatar}
                      >
                        <Text style={styles.avatarText}>
                          {getInitials(displayName)}
                        </Text>
                      </LinearGradient>

                      <View style={styles.userInfo}>
                        <Text style={styles.userName}>{displayName}</Text>
                        <Text style={styles.userMeta}>
                          {item.suburb || item.email || "No extra info"}
                        </Text>
                      </View>

                      <View style={styles.actionButton}>
                        <Text style={styles.actionButtonText}>
                          {startingChat ? "..." : "Chat"}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </View>
        ) : (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Inbox</Text>
              <View style={styles.sectionPill}>
                <Text style={styles.sectionPillText}>{conversations.length}</Text>
              </View>
            </View>

            <Text style={styles.inboxSummary}>{inboxSummary}</Text>

            <FlatList
              data={conversations}
              key={isDesktop ? "desktop-inbox" : "mobile-inbox"}
              keyExtractor={(item) => item.id}
              numColumns={isDesktop ? 2 : 1}
              scrollEnabled={false}
              columnWrapperStyle={isDesktop ? styles.columnWrap : undefined}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
              }
              ListEmptyComponent={
                <ResponsiveCard style={styles.emptyCard}>
                  <Text style={styles.emptyEmoji}>💬</Text>
                  <Text style={styles.emptyTitle}>No conversations yet</Text>
                  <Text style={styles.emptyText}>
                    Search for someone above and start your first chat.
                  </Text>
                </ResponsiveCard>
              }
              renderItem={({ item }) => {
                const displayName = getDisplayName(item.other_user);
                const preview =
                  item.last_message?.message_text || "No messages yet.";

                return (
                  <TouchableOpacity
                    style={[
                      styles.chatCard,
                      isDesktop && styles.gridCard,
                    ]}
                    activeOpacity={0.88}
                    onPress={() => router.push(`/messages/${item.id}`)}
                  >
                    <LinearGradient
                      colors={["#7A5AF8", "#61B8F6", "#75D79A"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.avatar}
                    >
                      <Text style={styles.avatarText}>
                        {getInitials(displayName)}
                      </Text>
                    </LinearGradient>

                    <View style={styles.userInfo}>
                      <Text style={styles.userName}>{displayName}</Text>
                      <Text style={styles.previewText} numberOfLines={1}>
                        {preview}
                      </Text>
                    </View>

                    <Text style={styles.chevron}>›</Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        )}
      </ResponsiveContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },

  pageContent: {
    paddingTop: 0,
    paddingBottom: 24,
  },

  center: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },

  loadingCard: {
    minWidth: 220,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingVertical: 26,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  loadingText: {
    marginTop: 12,
    color: Colors.subtext,
    fontSize: 14,
    fontWeight: "600",
  },

  hero: {
    marginBottom: 14,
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
    fontWeight: "800",
    color: "#FFFFFF",
    textAlign: "left",
  },

  subtitle: {
    marginTop: 6,
    fontSize: 14,
    color: "rgba(255,255,255,0.92)",
    lineHeight: 21,
    maxWidth: 720,
  },

  heroStatsRow: {
    marginTop: 18,
    gap: 12,
  },

  heroStatBox: {
    flex: 1,
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
  },

  heroStatLavender: {
    backgroundColor: "rgba(235, 228, 255, 0.78)",
    borderColor: "rgba(255,255,255,0.20)",
  },

  heroStatBlue: {
    backgroundColor: "rgba(221, 242, 255, 0.82)",
    borderColor: "rgba(255,255,255,0.20)",
  },

  heroStatWarm: {
    backgroundColor: "rgba(255, 232, 214, 0.86)",
    borderColor: "rgba(255,255,255,0.20)",
  },

  heroStatValue: {
    color: "#1D2340",
    fontSize: 20,
    fontWeight: "900",
  },

  heroStatLabel: {
    color: "#5F6787",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 5,
  },

  topSection: {
    gap: 14,
    marginBottom: 14,
  },

  searchCard: {
    backgroundColor: "#FFFFFF",
  },

  searchCardDesktop: {
    flex: 1.2,
  },

  insightCard: {
    backgroundColor: "#F8F5FF",
  },

  insightCardDesktop: {
    flex: 0.8,
  },

  cardTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E293B",
    marginBottom: 8,
  },

  cardText: {
    fontSize: 14,
    color: "#64748B",
    lineHeight: 21,
    marginBottom: 14,
  },

  searchInput: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#FFFFFF",
    color: "#0F172A",
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },

  quickInfoRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 14,
  },

  quickInfoChip: {
    backgroundColor: "#EEF2FF",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },

  quickInfoChipText: {
    color: "#6366F1",
    fontSize: 12,
    fontWeight: "800",
  },

  insightList: {
    gap: 8,
  },

  insightItem: {
    color: "#475569",
    fontSize: 14,
    fontWeight: "600",
  },

  section: {
    flex: 1,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#1E293B",
  },

  sectionPill: {
    backgroundColor: "#EEF2FF",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },

  sectionPillText: {
    color: "#6366F1",
    fontSize: 12,
    fontWeight: "800",
  },

  inboxSummary: {
    color: "#64748B",
    fontSize: 14,
    marginBottom: 12,
    fontWeight: "600",
  },

  listContent: {
    paddingBottom: 24,
  },

  columnWrap: {
    justifyContent: "space-between",
    gap: 12,
  },

  gridCard: {
    width: "49%",
  },

  userCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 14,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },

  chatCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 14,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },

  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },

  avatarText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 16,
  },

  userInfo: {
    flex: 1,
  },

  userName: {
    color: "#0F172A",
    fontSize: 16,
    fontWeight: "800",
  },

  userMeta: {
    marginTop: 4,
    color: "#64748B",
    fontSize: 13,
  },

  previewText: {
    marginTop: 4,
    color: "#64748B",
    fontSize: 13,
  },

  actionButton: {
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },

  actionButtonText: {
    color: "#059669",
    fontWeight: "800",
    fontSize: 13,
  },

  chevron: {
    color: "#94A3B8",
    fontSize: 26,
    fontWeight: "600",
    marginLeft: 8,
  },

  smallState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 28,
  },

  smallStateText: {
    marginTop: 10,
    color: "#64748B",
    fontSize: 14,
    fontWeight: "600",
  },

  emptyCard: {
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    marginTop: 6,
  },

  emptyEmoji: {
    fontSize: 32,
    marginBottom: 10,
  },

  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E293B",
    marginBottom: 6,
    textAlign: "center",
  },

  emptyText: {
    color: "#64748B",
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
});