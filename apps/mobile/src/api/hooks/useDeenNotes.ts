import { useMobileSession } from "../../hooks/useMobileSession";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "../../lib/supabase";

export type DeenNoteRow = {
  id: string;
  title: string;
  note_type: string;
  created_at: string;
  raw_input: string;
  summary: string;
  short_summary: string;
  main_reminder: string;
  key_reminders: unknown;
  action_steps: unknown;
  reflection_questions: unknown;
  dua_prompts: unknown;
  share_card_text: string | null;
  disclaimer: string;
  quran_refs: unknown;
};

export const deenNotesListQueryKey = ["deen_notes", "list"] as const;

export function useDeenNotesList(enabled: boolean) {
  const owner = useMobileSession().session?.user.id;
  return useQuery({
    queryKey: [...deenNotesListQueryKey, owner],
    enabled: !!owner && Boolean(supabase) && enabled,
    queryFn: async () => {
      if (!supabase) return [];
      const { data, error } = await supabase
        .from("deen_notes")
        .select(
          // The full text is read so search can look inside a reflection. It stays in memory on this phone.
          "id, title, note_type, created_at, short_summary, main_reminder, raw_input, summary, key_reminders, action_steps, reflection_questions, dua_prompts, quran_refs",
        )
        .eq("user_id", owner!)
        .order("created_at", { ascending: false });
      if ((await supabase.auth.getSession()).data.session?.user.id !== owner) throw new Error("Account changed");
      if (error) throw new Error(error.message);
      return (data ?? []) as Pick<
        DeenNoteRow,
        "id" | "title" | "note_type" | "created_at" | "short_summary" | "main_reminder"
        | "raw_input" | "summary" | "key_reminders" | "action_steps" | "reflection_questions" | "dua_prompts" | "quran_refs"
      >[];
    },
    staleTime: 30_000,
  });
}

export function useDeenNote(noteId: string | undefined, enabled: boolean) {
  const owner = useMobileSession().session?.user.id;
  return useQuery({
    queryKey: ["deen_notes", noteId, owner],
    enabled: !!owner && Boolean(supabase) && Boolean(noteId) && enabled,
    queryFn: async () => {
      if (!supabase || !noteId) return null;
      const { data, error } = await supabase
        .from("deen_notes")
        .select("*")
        .eq("user_id", owner!)
        .eq("id", noteId)
        .maybeSingle();
      if ((await supabase.auth.getSession()).data.session?.user.id !== owner) throw new Error("Account changed");
      if (error) throw new Error(error.message);
      return data as DeenNoteRow | null;
    },
    staleTime: 30_000,
  });
}
