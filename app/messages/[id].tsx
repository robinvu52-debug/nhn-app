import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { supabase } from "../../lib/supabase";
import { Colors } from "../../constants/colors";
import {
  loadMessages,
  sendMessage,
  getConversationOtherUser,
  MessageRow,
  ProfileLite,
} from "../../lib/messages";

function getDisplayName(user: ProfileLite | null) {
  if (!user) return "Chat";
  return user.full_name || user.username || user.email || "Chat";
}

function formatRequestStatus(status?: string | string[]) {
  const raw = Array.isArray(status) ? status[0] : status;
  if (!raw) return "Open";
  const value = raw.toLowerCase();

  if (value.includes("completed")) return "Completed";
  if (value.includes("progress")) return "In Progress";
  if (value.includes("pending")) return "Pending";
  return raw;
}

function getRequestStatusColor(status?: string | string[]) {
  const raw = Array.isArray(status) ? status[0] : status;
  const value = (raw || "").toLowerCase();

  if (value.includes("completed")) return "#3BB273";
  if (value.includes("progress")) return "#4F8EF7";
  if (value.includes("pending")) return "#F4B740";
  return "#7C5CFF";
}

function firstParam(value?: string | string[]) {
  if (Array.isArray(value)) return value[0] || "";
  return value || "";
}

export default function ChatScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 980;

  const params = useLocalSearchParams<{
    id: string;
    requestId?: string | string[];
    requestTitle?: string | string[];
    requestDescription?: string | string[];
    requestAddress?: string | string[];
    requestSuburb?: string | string[];
    requestStatus?: string | string[];
    requestOwnerId?: string | string[];
  }>();

  const conversationId = firstParam(params.id);

  const requestId = firstParam(params.requestId);
  const requestTitle = firstParam(params.requestTitle);
  const requestDescription = firstParam(params.requestDescription);
  const requestAddress = firstParam(params.requestAddress);
  const requestSuburb = firstParam(params.requestSuburb);
  const requestStatus = firstParam(params.requestStatus);

  const hasRequestContext = !!requestId;

  const flatListRef = useRef<FlatList<MessageRow>>(null);

  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [text, setText] = useState("");
  const [userId, setUserId] = useState("");
  const [otherUser, setOtherUser] = useState<ProfileLite | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const refreshMessages = async (scroll = false) => {
    if (!conversationId) return;

    try {
      const freshMessages = await loadMessages(conversationId);

      setMessages((prev) => {
        const prevLastId = prev[prev.length - 1]?.id;
        const freshLastId = freshMessages[freshMessages.length - 1]?.id;

        if (prevLastId === freshLastId && prev.length === freshMessages.length) {
          return prev;
        }

        if (scroll) {
          setTimeout(() => {
            flatListRef.current?.scrollToEnd({ animated: true });
          }, 50);
        }

        return freshMessages;
      });
    } catch (error) {
      console.log("Refresh messages error", error);
    }
  };

  useEffect(() => {
    if (!conversationId) return;

    let channel: ReturnType<typeof supabase.channel> | null = null;
    let pollInterval: ReturnType<typeof setInterval> | null = null;

    const setup = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setLoading(false);
        return;
      }

      setUserId(user.id);

      try {
        const [messageData, other] = await Promise.all([
          loadMessages(conversationId),
          getConversationOtherUser(conversationId, user.id),
        ]);

        setMessages(messageData);
        setOtherUser(other);
      } catch (error) {
        console.log("Chat setup error", error);
      } finally {
        setLoading(false);
      }

      channel = supabase
        .channel(`messages-${conversationId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "messages",
            filter: `conversation_id=eq.${conversationId}`,
          },
          async () => {
            await refreshMessages(true);
          }
        )
        .subscribe((status) => {
          console.log("Realtime status:", status);
        });

      pollInterval = setInterval(async () => {
        await refreshMessages(false);
      }, 2000);
    };

    setup();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
      if (pollInterval) {
        clearInterval(pollInterval);
      }
    };
  }, [conversationId]);

  useEffect(() => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 80);
  }, [messages.length]);

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || !userId || !conversationId || sending) return;

    setSending(true);

    const optimisticMessage: MessageRow = {
      id: `temp-${Date.now()}`,
      conversation_id: conversationId,
      sender_id: userId,
      message_text: trimmed,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticMessage]);
    setText("");

    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 50);

    try {
      await sendMessage(conversationId, userId, trimmed);
      await refreshMessages(true);
    } catch (error) {
      console.log("Send message error", error);
      setMessages((prev) =>
        prev.filter((msg) => msg.id !== optimisticMessage.id)
      );
      setText(trimmed);
    } finally {
      setSending(false);
    }
  };

  const renderItem = ({ item }: { item: MessageRow }) => {
    const isMine = item.sender_id === userId;
    const isTemp = item.id.startsWith("temp-");

    return (
      <View
        style={[
          styles.messageRow,
          isMine ? styles.myMessageRow : styles.otherMessageRow,
        ]}
      >
        <View
          style={[
            styles.messageBubble,
            isMine ? styles.myBubble : styles.otherBubble,
            isTemp && styles.tempBubble,
          ]}
        >
          <Text
            style={[
              styles.messageText,
              isMine ? styles.myMessageText : styles.otherMessageText,
            ]}
          >
            {item.message_text}
          </Text>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{getDisplayName(otherUser)}</Text>
        <Text style={styles.headerSub}>
          {otherUser?.suburb || otherUser?.email || "Conversation"}
        </Text>
      </View>

      {hasRequestContext && (
        <View style={styles.requestContextWrap}>
          <LinearGradient
            colors={["#FFF4EC", "#FDEBFF", "#EAF3FF"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.requestContextCard}
          >
            <View style={styles.requestContextTop}>
              <Text style={styles.requestContextBadge}>Help Request</Text>
              <Text
                style={[
                  styles.requestContextStatus,
                  { color: getRequestStatusColor(requestStatus) },
                ]}
              >
                {formatRequestStatus(requestStatus)}
              </Text>
            </View>

            <Text style={styles.requestContextTitle}>
              {requestTitle || "Request"}
            </Text>

            {!!requestDescription && (
              <Text style={styles.requestContextDescription}>
                {requestDescription}
              </Text>
            )}

            <View style={styles.requestContextMetaRow}>
              <View style={styles.requestContextChip}>
                <Text style={styles.requestContextChipLabel}>Suburb</Text>
                <Text style={styles.requestContextChipValue}>
                  {requestSuburb || "Unknown"}
                </Text>
              </View>

              <View style={styles.requestContextChip}>
                <Text style={styles.requestContextChipLabel}>Address</Text>
                <Text
                  style={styles.requestContextChipValue}
                  numberOfLines={1}
                >
                  {requestAddress || "Not provided"}
                </Text>
              </View>
            </View>
          </LinearGradient>
        </View>
      )}

      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.messagesList,
          isDesktop && styles.messagesListDesktop,
        ]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>No messages yet.</Text>
            <Text style={styles.emptySubtext}>Send the first one.</Text>
          </View>
        }
      />

      <View style={styles.inputBar}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Type message..."
          placeholderTextColor={Colors.subtext}
          style={styles.input}
          multiline
        />

        <TouchableOpacity
          style={[styles.sendBtn, sending && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={sending}
        >
          <Text style={styles.sendBtnText}>{sending ? "..." : "Send"}</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  center: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.card,
  },
  headerTitle: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: "800",
  },
  headerSub: {
    marginTop: 4,
    color: Colors.subtext,
    fontSize: 13,
  },
  requestContextWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: Colors.background,
  },
  requestContextCard: {
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(110, 120, 160, 0.10)",
  },
  requestContextTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    gap: 10,
  },
  requestContextBadge: {
    backgroundColor: "rgba(255,255,255,0.75)",
    color: "#5E6288",
    fontSize: 12,
    fontWeight: "800",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: "hidden",
  },
  requestContextStatus: {
    fontSize: 12,
    fontWeight: "900",
  },
  requestContextTitle: {
    color: "#252847",
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 8,
  },
  requestContextDescription: {
    color: "#66708C",
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 12,
  },
  requestContextMetaRow: {
    flexDirection: "row",
    gap: 10,
  },
  requestContextChip: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  requestContextChipLabel: {
    color: "#8D92B3",
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 4,
    textTransform: "uppercase",
  },
  requestContextChipValue: {
    color: "#252847",
    fontSize: 13,
    fontWeight: "800",
  },
  messagesList: {
    padding: 16,
    paddingBottom: 20,
    flexGrow: 1,
  },
  messagesListDesktop: {
    maxWidth: 1100,
    alignSelf: "center",
    width: "100%",
  },
  messageRow: {
    marginBottom: 10,
    flexDirection: "row",
  },
  myMessageRow: {
    justifyContent: "flex-end",
  },
  otherMessageRow: {
    justifyContent: "flex-start",
  },
  messageBubble: {
    maxWidth: "78%",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  myBubble: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 6,
  },
  otherBubble: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderBottomLeftRadius: 6,
  },
  tempBubble: {
    opacity: 0.7,
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  myMessageText: {
    color: Colors.white,
  },
  otherMessageText: {
    color: Colors.text,
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 120,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Colors.text,
  },
  sendBtn: {
    backgroundColor: Colors.primary,
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  sendBtnDisabled: {
    opacity: 0.7,
  },
  sendBtnText: {
    color: Colors.white,
    fontWeight: "800",
    fontSize: 14,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "800",
    color: Colors.text,
  },
  emptySubtext: {
    marginTop: 6,
    fontSize: 14,
    color: Colors.subtext,
  },
});