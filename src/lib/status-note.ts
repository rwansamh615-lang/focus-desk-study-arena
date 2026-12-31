export const STATUS_NOTE_MAX = 80;

/** Trimmed note, or null when the field is empty. */
export function normalizeStatusNote(raw: string): string | null {
  const note = raw.trim().slice(0, STATUS_NOTE_MAX);
  return note.length > 0 ? note : null;
}
