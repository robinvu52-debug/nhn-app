import { supabase } from "./supabase";

export type ProfileLite = {
  id: string;
  username: string | null;
  full_name: string | null;
  email: string | null;
  suburb?: string | null;
};

export type MessageRow = {
  id: string;
  conversation_id: string;
  sender_id: string;
  message_text: string;
  created_at: string;
};

export type ConversationRow = {
  id: string;
  user_one: string;
  user_two: string;
  created_at: string;
  updated_at: string;
};

export type ConversationPreview = {
  id: string;
  other_user: ProfileLite | null;
  last_message: MessageRow | null;
  updated_at: string;
};

export async function getOrCreateConversation(
  currentUserId: string,
  otherUserId: string
) {
  const [userOne, userTwo] =
    currentUserId < otherUserId
      ? [currentUserId, otherUserId]
      : [otherUserId, currentUserId];

  const { data: existing, error: findError } = await supabase
    .from("conversations")
    .select("id")
    .eq("user_one", userOne)
    .eq("user_two", userTwo)
    .maybeSingle();

  if (findError) throw findError;
  if (existing?.id) return existing.id;

  const { data: created, error: createError } = await supabase
    .from("conversations")
    .insert({
      user_one: userOne,
      user_two: userTwo,
    })
    .select("id")
    .single();

  if (createError) throw createError;

  return created.id;
}

export async function sendMessage(
  conversationId: string,
  senderId: string,
  text: string
) {
  const trimmed = text.trim();
  if (!trimmed) return;

  const { error } = await supabase.from("messages").insert({
    conversation_id: conversationId,
    sender_id: senderId,
    message_text: trimmed,
  });

  if (error) throw error;
}

export async function loadMessages(conversationId: string) {
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) throw error;

  return (data || []) as MessageRow[];
}

export async function searchUsers(query: string, currentUserId: string) {
  const trimmed = query.trim();

  let request = supabase
    .from("profiles")
    .select("id, username, full_name, email, suburb")
    .neq("id", currentUserId)
    .limit(20);

  if (trimmed) {
    request = request.or(
      `username.ilike.%${trimmed}%,full_name.ilike.%${trimmed}%,email.ilike.%${trimmed}%`
    );
  }

  const { data, error } = await request;

  if (error) throw error;

  return (data || []) as ProfileLite[];
}

export async function getConversationPreviews(currentUserId: string) {
  const { data: conversations, error: convoError } = await supabase
    .from("conversations")
    .select("id, user_one, user_two, created_at, updated_at")
    .or(`user_one.eq.${currentUserId},user_two.eq.${currentUserId}`)
    .order("updated_at", { ascending: false });

  if (convoError) throw convoError;

  const convoRows = (conversations || []) as ConversationRow[];

  if (convoRows.length === 0) return [] as ConversationPreview[];

  const otherUserIds = Array.from(
    new Set(
      convoRows.map((c) =>
        c.user_one === currentUserId ? c.user_two : c.user_one
      )
    )
  );

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, username, full_name, email, suburb")
    .in("id", otherUserIds);

  if (profilesError) throw profilesError;

  const profileMap = new Map<string, ProfileLite>();
  (profiles || []).forEach((p) => profileMap.set(p.id, p as ProfileLite));

  const conversationIds = convoRows.map((c) => c.id);

  const { data: messages, error: messagesError } = await supabase
    .from("messages")
    .select("id, conversation_id, sender_id, message_text, created_at")
    .in("conversation_id", conversationIds)
    .order("created_at", { ascending: false });

  if (messagesError) throw messagesError;

  const latestMessageMap = new Map<string, MessageRow>();
  (messages || []).forEach((m) => {
    const row = m as MessageRow;
    if (!latestMessageMap.has(row.conversation_id)) {
      latestMessageMap.set(row.conversation_id, row);
    }
  });

  return convoRows.map((c) => {
    const otherId = c.user_one === currentUserId ? c.user_two : c.user_one;

    return {
      id: c.id,
      other_user: profileMap.get(otherId) || null,
      last_message: latestMessageMap.get(c.id) || null,
      updated_at: c.updated_at,
    };
  });
}

export async function getConversationOtherUser(
  conversationId: string,
  currentUserId: string
) {
  const { data: conversation, error: convoError } = await supabase
    .from("conversations")
    .select("id, user_one, user_two")
    .eq("id", conversationId)
    .single();

  if (convoError) throw convoError;

  const otherUserId =
    conversation.user_one === currentUserId
      ? conversation.user_two
      : conversation.user_one;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, username, full_name, email, suburb")
    .eq("id", otherUserId)
    .single();

  if (profileError) throw profileError;

  return profile as ProfileLite;
}