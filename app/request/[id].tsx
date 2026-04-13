import { useEffect, useState } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  Alert,
  TextInput,
  FlatList,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { supabase } from "../../lib/supabase";
import { Colors } from "../../constants/colors";

type RequestProfile = {
  id: string;
  full_name: string | null;
  username: string | null;
  email: string | null;
  suburb: string | null;
};

type RequestItem = {
  id: string;
  title: string | null;
  description: string | null;
  address: string | null;
  suburb: string | null;
  status: string | null;
  user_id: string;
  helper_id: string | null;
  matched_at: string | null;
  is_boosted?: boolean | null;
  boost_level?: string | null;
  boost_expires_at?: string | null;
  boost_score?: number | null;
  boost_paid?: boolean | null;
  boost_amount?: number | null;
  profiles?: RequestProfile | RequestProfile[] | null;
};

type OfferProfile = {
  id: string;
  full_name: string | null;
  username: string | null;
  email: string | null;
};

type HelpOffer = {
  id: number;
  request_id: string;
  helper_id: string;
  message: string | null;
  status: string | null;
  created_at?: string | null;
  profiles?: OfferProfile | OfferProfile[] | null;
};

function getSingleProfile<T>(value: T | T[] | null | undefined) {
  if (!value) return null;
  return Array.isArray(value) ? value[0] || null : value;
}

function isBoostStillActive(boostExpiresAt?: string | null) {
  if (!boostExpiresAt) return false;
  return new Date(boostExpiresAt).getTime() > Date.now();
}

export default function RequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [request, setRequest] = useState<RequestItem | null>(null);
  const [offers, setOffers] = useState<HelpOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!id) return;
    load();
  }, [id]);

  async function load() {
    if (!id) return;

    setLoading(true);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) {
      console.log("REQUEST PAGE USER ERROR", userError);
    }

    setUser(user || null);

    const { data: reqData, error: reqError } = await supabase
      .from("requests")
      .select(
        `
        *,
        profiles (
          id,
          full_name,
          username,
          email,
          suburb
        )
      `
      )
      .eq("id", id)
      .single();

    console.log("REQUEST DETAIL ID", id);
    console.log("REQUEST DETAIL ERROR", reqError);
    console.log("REQUEST DETAIL DATA", reqData);

    setRequest((reqData as RequestItem | null) || null);

    const { data: offerData, error: offerError } = await supabase
      .from("help_offers")
      .select(
        `
        *,
        profiles:helper_id (
          id,
          full_name,
          username,
          email
        )
      `
      )
      .eq("request_id", id)
      .order("created_at", { ascending: false });

    if (offerError) {
      console.log("REQUEST OFFERS ERROR", offerError);
    }

    setOffers((offerData as HelpOffer[]) || []);
    setLoading(false);
  }

  async function offerHelp() {
    if (!user || !id || !request) return;

    if (user.id === request.user_id) {
      Alert.alert("Error", "You cannot help your own request");
      return;
    }

    setSending(true);

    const { data: existingOffer, error: existingError } = await supabase
      .from("help_offers")
      .select("id")
      .eq("request_id", id)
      .eq("helper_id", user.id)
      .maybeSingle();

    if (existingError) {
      setSending(false);
      Alert.alert("Error", existingError.message);
      return;
    }

    if (existingOffer) {
      setSending(false);
      Alert.alert("Notice", "You already sent a help offer for this request");
      return;
    }

    const { error } = await supabase.from("help_offers").insert({
      request_id: id,
      helper_id: user.id,
      message: message.trim() || null,
      status: "pending",
    });

    setSending(false);

    if (error) {
      Alert.alert("Error", error.message);
      return;
    }

    Alert.alert("Success", "Help offer sent");
    setMessage("");
    load();
  }

  async function acceptOffer(offerId: number, helperId: string) {
    if (!id) return;

    const { error: acceptError } = await supabase
      .from("help_offers")
      .update({ status: "accepted" })
      .eq("id", offerId);

    if (acceptError) {
      Alert.alert("Error", acceptError.message);
      return;
    }

    const { error: rejectError } = await supabase
      .from("help_offers")
      .update({ status: "rejected" })
      .eq("request_id", id)
      .eq("status", "pending")
      .neq("id", offerId);

    if (rejectError) {
      Alert.alert("Error", rejectError.message);
      return;
    }

    const { error: requestError } = await supabase
      .from("requests")
      .update({
        helper_id: helperId,
        matched_at: new Date().toISOString(),
        status: "In Progress",
      })
      .eq("id", id);

    if (requestError) {
      Alert.alert("Error", requestError.message);
      return;
    }

    Alert.alert("Success", "Helper accepted");
    load();
  }

  async function rejectOffer(offerId: number) {
    const { error } = await supabase
      .from("help_offers")
      .update({ status: "rejected" })
      .eq("id", offerId);

    if (error) {
      Alert.alert("Error", error.message);
      return;
    }

    load();
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!request) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Request not found</Text>
        <Text style={styles.meta}>Check console for REQUEST DETAIL ERROR.</Text>
      </View>
    );
  }

  const requester = getSingleProfile(request.profiles);

  const displayName =
    requester?.full_name ||
    requester?.username ||
    requester?.email ||
    "Unknown User";

  const isOwner = user?.id === request.user_id;
  const boostActive = isBoostStillActive(request.boost_expires_at);

  return (
    <FlatList
      data={isOwner ? offers : []}
      keyExtractor={(item) => String(item.id)}
      contentContainerStyle={styles.listContent}
      ListHeaderComponent={
        <View style={styles.container}>
          <Text style={styles.title}>{request.title || "Untitled request"}</Text>

          <TouchableOpacity
            onPress={() => {
              if (request.user_id) {
                router.push(`/profile/${request.user_id}`);
              }
            }}
          >
            <Text style={styles.meta}>Posted by: {displayName}</Text>
          </TouchableOpacity>

          <Text style={styles.meta}>
            Suburb: {request.suburb || requester?.suburb || "Unknown suburb"}
          </Text>

          <Text style={styles.meta}>
            Status: {request.status || "Pending"}
          </Text>

          {boostActive && (
            <View style={styles.boostBadge}>
              <Text style={styles.boostBadgeText}>
                Boosted • {request.boost_level || "active"}
              </Text>
            </View>
          )}

          <Text style={styles.description}>
            {request.description || "No description"}
          </Text>

          <Text style={styles.address}>
            {request.address || "No address"}
          </Text>

          {isOwner && (
            <TouchableOpacity
              onPress={() => router.push(`/request/boost?requestId=${request.id}`)}
              style={styles.boostButton}
              activeOpacity={0.85}
            >
              <Text style={styles.boostButtonText}>
                {boostActive ? "Boost Again" : "Boost Request"}
              </Text>
            </TouchableOpacity>
          )}

          {!isOwner && (
            <>
              <Text style={styles.section}>Offer Help</Text>

              <TextInput
                placeholder="Optional message..."
                placeholderTextColor={Colors.subtext}
                value={message}
                onChangeText={setMessage}
                style={styles.input}
                multiline
              />

              <TouchableOpacity
                style={styles.button}
                onPress={offerHelp}
                disabled={sending}
              >
                <Text style={styles.buttonText}>
                  {sending ? "Sending..." : "Offer Help"}
                </Text>
              </TouchableOpacity>
            </>
          )}

          {isOwner && (
            <Text style={styles.section}>Incoming Help Offers</Text>
          )}
        </View>
      }
      ListEmptyComponent={
        isOwner ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>No help offers yet.</Text>
          </View>
        ) : null
      }
      renderItem={({ item }) => {
        const helper = getSingleProfile(item.profiles);

        const helperName =
          helper?.full_name ||
          helper?.username ||
          helper?.email ||
          "Unknown User";

        return (
          <View style={styles.offerCard}>
            <TouchableOpacity
              onPress={() => {
                if (item.helper_id) {
                  router.push(`/profile/${item.helper_id}`);
                }
              }}
            >
              <Text style={styles.helperName}>{helperName}</Text>
            </TouchableOpacity>

            {item.message ? (
              <Text style={styles.message}>{item.message}</Text>
            ) : null}

            <Text style={styles.status}>Status: {item.status || "pending"}</Text>

            {item.status === "pending" && (
              <View style={styles.actions}>
                <TouchableOpacity
                  style={styles.accept}
                  onPress={() => acceptOffer(item.id, item.helper_id)}
                >
                  <Text style={styles.actionText}>Accept</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.reject}
                  onPress={() => rejectOffer(item.id)}
                >
                  <Text style={styles.actionText}>Reject</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: 24,
    backgroundColor: Colors.background,
    flexGrow: 1,
  },
  container: {
    padding: 16,
    backgroundColor: Colors.background,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.background,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: Colors.text,
    marginBottom: 10,
  },
  meta: {
    color: Colors.subtext,
    marginBottom: 4,
    fontSize: 14,
  },
  description: {
    marginTop: 10,
    fontSize: 15,
    color: Colors.text,
    lineHeight: 22,
  },
  address: {
    marginTop: 10,
    fontSize: 13,
    color: Colors.muted,
  },
  boostBadge: {
    alignSelf: "flex-start",
    marginTop: 10,
    marginBottom: 4,
    backgroundColor: "#2D1B69",
    borderColor: "#7C5CFF",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  boostBadgeText: {
    color: "#E9E1FF",
    fontWeight: "800",
    fontSize: 12,
  },
  boostButton: {
    marginTop: 16,
    backgroundColor: "#7C5CFF",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  boostButtonText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 15,
  },
  section: {
    marginTop: 20,
    fontSize: 18,
    fontWeight: "800",
    color: Colors.text,
  },
  input: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 10,
    color: Colors.text,
    backgroundColor: Colors.surface,
    minHeight: 60,
    textAlignVertical: "top",
  },
  button: {
    marginTop: 10,
    backgroundColor: Colors.primary,
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonText: {
    color: Colors.white,
    fontWeight: "800",
  },
  offerCard: {
    marginHorizontal: 12,
    marginBottom: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  helperName: {
    fontWeight: "800",
    color: Colors.text,
    fontSize: 15,
  },
  message: {
    marginTop: 6,
    color: Colors.subtext,
    fontSize: 14,
  },
  status: {
    marginTop: 6,
    color: Colors.subtext,
    fontSize: 14,
  },
  actions: {
    flexDirection: "row",
    marginTop: 10,
    gap: 10,
  },
  accept: {
    backgroundColor: "green",
    padding: 10,
    borderRadius: 8,
  },
  reject: {
    backgroundColor: "red",
    padding: 10,
    borderRadius: 8,
  },
  actionText: {
    color: "white",
    fontWeight: "800",
  },
  emptyWrap: {
    padding: 20,
    alignItems: "center",
  },
  emptyText: {
    color: Colors.subtext,
  },
});