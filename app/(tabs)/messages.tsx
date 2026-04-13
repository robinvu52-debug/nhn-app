import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  TextInput,
  TouchableOpacity,
  RefreshControl,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { supabase } from "../../lib/supabase";
import { Colors } from "../../constants/colors";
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
    <View style={styles.container}>
      <View style={styles.hero}>
        <Text style={styles.title}>Messages</Text>
        <Text style={styles.subtitle}>
          Talk to people, help faster, stay connected.
        </Text>
      </View>

      <View style={styles.searchWrap}>
        <TextInput
          value={query}
          onChangeText={runSearch}
          placeholder="Search people to message..."
          placeholderTextColor={Colors.subtext}
          style={styles.searchInput}
        />
      </View>

      {query.trim().length > 0 ? (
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
            <View style={styles.emptyCard}>
              <Text style={styles.emptyEmoji}>🔍</Text>
              <Text style={styles.emptyTitle}>No users found</Text>
              <Text style={styles.emptyText}>
                Try another name, username, or email.
              </Text>
            </View>
          ) : (
            <FlatList
              data={searchResults}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const displayName = getDisplayName(item);

                return (
                  <TouchableOpacity
                    style={styles.userCard}
                    activeOpacity={0.85}
                    onPress={() => startConversationWithUser(item.id)}
                  >
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>
                        {getInitials(displayName)}
                      </Text>
                    </View>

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

          <FlatList
            data={conversations}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            ListEmptyComponent={
              <View style={styles.emptyCard}>
                <Text style={styles.emptyEmoji}>💬</Text>
                <Text style={styles.emptyTitle}>No conversations yet</Text>
                <Text style={styles.emptyText}>
                  Search for someone above and start your first chat.
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const displayName = getDisplayName(item.other_user);
              const preview =
                item.last_message?.message_text || "No messages yet.";

              return (
                <TouchableOpacity
                  style={styles.chatCard}
                  activeOpacity={0.88}
                  onPress={() => router.push(`/messages/${item.id}`)}
                >
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {getInitials(displayName)}
                    </Text>
                  </View>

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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 16,
    paddingTop: 12,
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
    paddingTop: 4,
  },

  title: {
    fontSize: 30,
    fontWeight: "800",
    color: "#1E293B",
    textAlign: "center",
  },

  subtitle: {
    marginTop: 6,
    fontSize: 14,
    color: "#64748B",
    textAlign: "center",
  },

  searchWrap: {
    marginBottom: 16,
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

  section: {
    flex: 1,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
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

  listContent: {
    paddingBottom: 24,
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
    backgroundColor: "#DDD6FE",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },

  avatarText: {
    color: "#5B21B6",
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
    borderRadius: 22,
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: "center",
    marginTop: 6,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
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