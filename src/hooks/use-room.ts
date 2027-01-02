import { queryOptions, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export interface RoomProfile {
  id: string;
  display_name: string;
  subject: string;
  avatar: string;
  status_note: string;
  total_seconds: number;
}

export interface RoomSeat {
  seat_number: number;
  user_id: string;
  started_at: string;
}

const PROFILE_COLUMNS = "id,display_name,subject,avatar,status_note,total_seconds";

async function fetchRoom(): Promise<{ seats: RoomSeat[]; profiles: RoomProfile[] }> {
  const [seatsRes, topRes] = await Promise.all([
    supabase.from("seats").select("seat_number,user_id,started_at").order("seat_number"),
    supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .order("total_seconds", { ascending: false })
      .order("id")
      .limit(10),
  ]);
  if (seatsRes.error) throw seatsRes.error;
  if (topRes.error) throw topRes.error;
  const seats = seatsRes.data;
  const profiles: RoomProfile[] = [...topRes.data];
  const known = new Set(profiles.map((p) => p.id));
  const missing = seats.map((s) => s.user_id).filter((id) => !known.has(id));
  if (missing.length > 0) {
    const extra = await supabase.from("profiles").select(PROFILE_COLUMNS).in("id", missing);
    if (extra.error) throw extra.error;
    profiles.push(...extra.data);
  }
  return { seats, profiles };
}

export const roomQueryOptions = queryOptions({
  queryKey: ["room"],
  queryFn: fetchRoom,
  refetchInterval: 60_000,
});

export const profileQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async (): Promise<RoomProfile | null> => {
      const { data, error } = await supabase
        .from("profiles")
        .select(PROFILE_COLUMNS)
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export interface RoomBoardNote {
  id: string;
  userId: string;
  author: string;
  text: string;
}

/** The class board: the 30 newest notes, shared by everyone in the room. */
export const boardNotesQueryOptions = queryOptions({
  queryKey: ["room", "board"],
  queryFn: async (): Promise<RoomBoardNote[]> => {
    const { data, error } = await supabase
      .from("board_notes")
      .select("id,user_id,body,profiles(display_name)")
      .order("created_at", { ascending: false })
      .order("id")
      .limit(30);
    if (error) throw error;
    return data.map((n) => ({
      id: n.id,
      userId: n.user_id,
      author: n.profiles?.display_name ?? "طالب",
      text: n.body,
    }));
  },
});

/** Whether this account is the room owner; the database decides, and re-checks on every owner action. */
export const isAdminQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["is-admin", userId],
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
      if (error) throw error;
      return data === true;
    },
    staleTime: 5 * 60_000,
  });

/** Owner's student list: the 50 students with the most study time matching the search. */
export const studentsQueryOptions = (search: string) =>
  queryOptions({
    queryKey: ["room", "students", search],
    queryFn: async (): Promise<RoomProfile[]> => {
      let query = supabase.from("profiles").select(PROFILE_COLUMNS);
      if (search !== "") query = query.ilike("display_name", "%" + search + "%");
      const { data, error } = await query
        .order("total_seconds", { ascending: false })
        .order("id")
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

/** Keeps the room live: seats being taken or freed, and profile changes (subject, totals). */
export function useRoomRealtime(): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    let timer: number | undefined;
    let joined = false;
    const refresh = () => {
      if (timer !== undefined) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        void queryClient.invalidateQueries({ queryKey: ["room"] });
        void queryClient.invalidateQueries({ queryKey: ["profile"] });
      }, 250);
    };
    const channel = supabase
      .channel(`room-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "seats" }, refresh)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "seats" }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, refresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "board_notes" }, refresh)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "board_notes" }, refresh)
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        if (joined) refresh(); // reconnect: missed changes are not replayed
        joined = true;
      });
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);
}

/**
 * Tells the room this student is still here, frees desks abandoned by closed tabs,
 * and returns the difference between the server clock and this device's clock.
 */
export function useRoomPulse(): number {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const beat = async () => {
      const { data } = await supabase.rpc("seat_heartbeat");
      if (data && !cancelled) setOffset(new Date(data).getTime() - Date.now());
    };
    const reap = () => void supabase.rpc("reap_stale_seats");
    void beat();
    reap();
    const beatTimer = window.setInterval(() => void beat(), 20_000);
    const reapTimer = window.setInterval(reap, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(beatTimer);
      window.clearInterval(reapTimer);
    };
  }, []);
  return offset;
}

/** Current time in ms, refreshed every second. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
