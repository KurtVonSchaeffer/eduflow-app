import type { Database, Tables } from "@/lib/database.types";

export type Role = Database["public"]["Enums"]["user_role"];
export type Profile = Tables<"profiles">;
