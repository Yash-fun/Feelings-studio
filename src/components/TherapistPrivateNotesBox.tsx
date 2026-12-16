import { useState } from 'react';
import { EyeOff, Plus, Trash2 } from 'lucide-react';
import { ADULT_ACCESS_LIMITS } from '../lib/adultAccessTypes';
import { useAdultAuth } from './AdultAuthContext';

export function TherapistPrivateNotesBox() {
  const {
    user,
    activeChild,
    activeChildRole,
    therapistNotes,
    notesLoading,
    addTherapistNote,
    removeTherapistNote,
  } = useAdultAuth();

  const [draftNote, setDraftNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Strictly render ONLY for an assigned therapist (and enforced by server 403!)
  if (!user || user.role !== 'therapist' || !activeChild || activeChildRole !== 'therapist') {
    return null;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftNote.trim();
    if (!trimmed) {
      setError('Write a brief observation note before saving.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await addTherapistNote(activeChild.childId, trimmed);
      setDraftNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save private note.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      data-testid="therapist-private-notes"
      aria-label="Therapist-only private notes"
      className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#1D4ED8] flex items-center gap-1.5">
            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
            Therapist-Only Private Notes · Hidden from Parents &amp; Children
          </p>
          <h2 className="mt-1 font-display text-xl font-bold text-[#111318]">
            Private Clinical Notes for {activeChild.nickname}
          </h2>
          <p className="text-xs text-[#525866] mt-0.5">
            Stored separately and restricted on the server so only your therapist account can read
            or edit these notes.
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-3">
        <label htmlFor="therapist-private-note-input" className="sr-only">
          Add private therapist note for {activeChild.nickname}
        </label>
        <textarea
          id="therapist-private-note-input"
          rows={3}
          maxLength={ADULT_ACCESS_LIMITS.notesMaxLength}
          value={draftNote}
          onChange={(e) => setDraftNote(e.target.value)}
          placeholder={`Write a private session note for ${activeChild.nickname} (visible only to you)...`}
          className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAFB] border border-[#D1D5DB] rounded-xl focus:bg-white"
        />
        {error && (
          <p role="alert" className="text-xs text-[#991B1B] font-medium">
            {error}
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-mono text-[#6B7280] tabular-nums">
            {draftNote.length}/{ADULT_ACCESS_LIMITS.notesMaxLength}
          </span>
          <button
            type="submit"
            data-testid="save-therapist-note-btn"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            {saving ? 'Saving...' : 'Save Private Note'}
          </button>
        </div>
      </form>

      {notesLoading ? (
        <p className="text-xs text-[#6B7280]">Loading your private notes...</p>
      ) : therapistNotes.length === 0 ? (
        <p className="text-xs text-[#6B7280] py-2">
          No private notes saved for {activeChild.nickname} yet.
        </p>
      ) : (
        <ul className="divide-y divide-[#F1F3F5]">
          {therapistNotes.map((note) => (
            <li key={note.noteId} className="py-3.5 flex items-start justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-mono text-[#6B7280] tabular-nums">{note.date}</p>
                <p className="text-sm text-[#111318] leading-relaxed whitespace-pre-wrap break-words">
                  {note.content}
                </p>
              </div>
              {confirmDeleteId === note.noteId ? (
                <div className="flex items-center gap-1.5 shrink-0 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      void removeTherapistNote(activeChild.childId, note.noteId);
                      setConfirmDeleteId(null);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#DC2626] text-white font-semibold cursor-pointer"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-2.5 py-1 rounded-lg border border-[#D1D5DB] text-[#374151] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label="Delete private note"
                  onClick={() => setConfirmDeleteId(note.noteId)}
                  className="p-1.5 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2] shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
