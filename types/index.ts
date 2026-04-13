export type HelpCategory =
  | "tools"
  | "moving"
  | "wellness"
  | "emergency"
  | "other";

export interface User {
  id: string;
  fullName: string;
  suburb: string;
  trustScore: number;
  verified: boolean;
  avatar?: string;
}

export interface HelpRequest {
  id: string;
  title: string;
  description: string;
  category: HelpCategory;
  suburb: string;
  latitude: number;
  longitude: number;
  urgent: boolean;
  createdAt: string;
  createdBy: string;
  status: "open" | "accepted" | "completed";
}