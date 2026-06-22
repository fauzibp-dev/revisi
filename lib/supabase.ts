import { createClient } from "@supabase/supabase-js";
import type { Athlete } from "./types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

export async function fetchAthletesFromSupabase(): Promise<Athlete[] | null> {
  if (!supabase) return null;

  const pageSize = 1000;
  const result: Athlete[] = [];

  for (let from = 0; from < 10000; from += pageSize) {
    const to = from + pageSize - 1;
    const { data, error } = await supabase
      .from("data_atlet")
      .select("id, tinggi_badan, berat_badan, jenis_kelamin, usia, cabang_olahraga")
      .order("id", { ascending: true })
      .range(from, to);

    if (error) {
      console.warn("Supabase error:", error.message);
      return null;
    }

    if (!data || data.length === 0) break;
    result.push(...(data as Athlete[]));
    if (data.length < pageSize) break;
  }

  return result.length > 0 ? result : null;
}
