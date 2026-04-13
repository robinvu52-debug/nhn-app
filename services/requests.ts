import { supabase } from "../lib/supabase";

export async function getRequests() {
  const { data, error } = await supabase
    .from("requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data;
}

export async function getRequestById(id: string) {
  const { data, error } = await supabase
    .from("requests")
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw error;
  return data;
}

export async function createRequest(data: {
  title: string;
  description: string;
  suburb: string;
  category: string;
  urgent: boolean;
}) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("User not logged in");

  const { data: insertedData, error } = await supabase.from("requests").insert([
    {
      title: data.title,
      description: data.description,
      suburb: data.suburb,
      category: data.category,
      urgent: data.urgent,
      user_id: user.id,
    },
  ]);

  if (error) throw error;
  return insertedData;
}

export async function fetchMyRequests() {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("User not logged in");

  const { data, error } = await supabase
    .from("requests")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data;
}