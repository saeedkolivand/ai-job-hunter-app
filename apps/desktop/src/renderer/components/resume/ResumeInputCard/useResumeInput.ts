import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import type { DocumentRecord } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';
import { useNotification } from '@ajh/ui';

import { useImportWithOcr } from '@/hooks/use-import-with-ocr';
import { isRawDoc, normalise } from '@/lib/doc-record';
import { exportTXT } from '@/lib/generate';
import { useAppClient } from '@/providers/AppClientProvider';
import {
  keys,
  useDocuments,
  useProfileImport,
  useRemoveDocument,
  useSetDefaultDocument,
} from '@/services';

import { isSupportedProfileUrl } from '../profile-url';

const MAX_BYTES = 25 * 1024 * 1024;

interface Params {
  value: string;
  onChange: (text: string) => void;
  /**
   * Host-owned seed for `selectedDocId` — the id the host already believes
   * backs `value` (e.g. a form's `resumeDocId` field). Only read once, as the
   * `useState` initializer: this component remounts every time its wizard
   * step is revisited (`{step === 1 && <StepResume />}`), which resets any
   * component-local state, while the host's form does NOT reset. Without this
   * seed, a post-remount hand-edit compares against a local `null` instead of
   * the host's real id and never fires `onDocIdChange`, so the host keeps
   * sending a stale doc id for text the user has since edited. Omit it and
   * this hook behaves exactly as before (starts unselected).
   */
  docId?: string | null;
  /**
   * Surfaces which saved doc backs the current text — `null` when it came
   * from a manual paste/upload/profile-import edit, or once the loaded doc's
   * text has been hand-edited. The one consumer today (the apply flow's
   * `useTailorPipeline`) uses this to send `resumeId` instead of `resumeText`
   * on a pipeline run; every other caller omits it.
   */
  onDocIdChange?: (id: string | null) => void;
  /**
   * Fires only when the USER picks a saved résumé from the saved menu — never for the
   * mount-time auto-fill of the default. Lets a host remember an explicit choice.
   */
  onPickSaved?: (id: string) => void;
}

/** State + behavior for ResumeInputCard: saved docs, upload, paste, profile import. */
export function useResumeInput({ value, onChange, docId, onDocIdChange, onPickSaved }: Params) {
  const { t } = useTranslation();
  const notify = useNotification();
  const api = useAppClient();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const savedBtnRef = useRef<HTMLButtonElement>(null);
  const savedMenuRef = useRef<HTMLDivElement>(null);

  const { data: rawDocsUnknown = [] } = useDocuments();
  const rawDocs = (Array.isArray(rawDocsUnknown) ? (rawDocsUnknown as unknown[]) : []).filter(
    isRawDoc
  );
  const docs = rawDocs.map(normalise);

  // Starts collapsed; the component derives the empty-state expansion from live
  // props (the React Query cache is empty on the first synchronous render, so a
  // lazy initializer would lock returning users into the expanded view).
  const [expanded, setExpanded] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, right: 0 });
  // Which saved resume is currently loaded into the editor (null when the text
  // came from an upload, paste, or profile import rather than a saved doc).
  // Seeded from the host's `docId` so a remount (see the `docId` doc comment
  // above) doesn't desync this from what the host already believes.
  const [selectedDocId, setSelectedDocId] = useState<string | null>(docId ?? null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [profileUrl, setProfileUrl] = useState('');

  const { importFile, isOcr, isPending, review, clearReview } = useImportWithOcr();
  const setDefaultDocument = useSetDefaultDocument();
  const removeDocument = useRemoveDocument();
  const profileImport = useProfileImport();

  const hasSaved = docs.length > 0;
  // The doc EXPLICITLY backing the current text — never falls back to the
  // default when nothing is selected. `selectedDocId === null` means the
  // text came from a hand-edit/upload/paste/profile-import, which has
  // nothing to do with the default saved résumé; the chip must fall through
  // to the generic "active résumé" label instead of misattributing itself
  // to a document the visible text doesn't match.
  const activeDoc = selectedDocId ? docs.find((d) => d.id === selectedDocId) : undefined;

  /** `setSelectedDocId` + the optional host notification, kept in lockstep so
   *  a caller of `onDocIdChange` can never observe a stale id. `useCallback`
   *  so the auto-fill effect below can list it as a dependency honestly. */
  const selectDoc = useCallback(
    (id: string | null) => {
      setSelectedDocId(id);
      onDocIdChange?.(id);
    },
    [onDocIdChange]
  );

  /** The paste textarea's onChange — unlike the doc-selection paths above,
   *  free typing bypasses every other handler here, so THIS is the one place
   *  that has to clear a stale doc id on a hand-edit. */
  const handleTextChange = (text: string) => {
    onChange(text);
    if (selectedDocId !== null) selectDoc(null);
  };

  // Close saved-menu on outside click
  useEffect(() => {
    if (!showSaved) return;
    const handler = (e: MouseEvent) => {
      if (
        savedBtnRef.current?.contains(e.target as Node) ||
        savedMenuRef.current?.contains(e.target as Node)
      )
        return;
      setShowSaved(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showSaved]);

  const openSavedMenu = () => {
    if (!savedBtnRef.current) return;
    const rect = savedBtnRef.current.getBoundingClientRect();
    setMenuPos({ top: rect.bottom + 4, right: window.innerWidth - rect.right });
    setShowSaved((v) => !v);
  };

  // Auto-fill from default resume on first load (only if textarea is still empty)
  useEffect(() => {
    if (value) return;
    const raw = rawDocs.find((d) => d.isDefault) ?? rawDocs[0];
    const text = raw?.text?.trim();
    if (text) {
      onChange(text);
      selectDoc(raw?._id ?? null);
    }
  }, [value, rawDocs, onChange, selectDoc]);

  /** Load a saved resume into the editor (does not change the default). A
   *  metadata-only/empty document (no `text`) is not selectable — `onChange`
   *  and `selectDoc` must land TOGETHER or not at all: firing `selectDoc`
   *  alone would tell the host "the visible text is backed by this doc" while
   *  the editor still shows whatever was there before, the exact id/text
   *  drift this file's `docId` seeding was already fixed for twice. The
   *  backend's list response already carries the full text (the same source
   *  a `getText(id)` re-fetch would read), so there is nothing to fetch —
   *  an empty `raw.text` means the document genuinely has none. The saved
   *  menu is left open (no `setShowSaved`/`setExpanded`) so the user can
   *  pick a different entry instead of a silent, unexplained no-op. */
  const handleSelectSaved = (doc: DocumentRecord) => {
    const raw = rawDocs.find((d) => d._id === doc.id);
    const text = raw?.text?.trim();
    if (!text) return;
    onChange(text);
    selectDoc(doc.id);
    onPickSaved?.(doc.id);
    setShowSaved(false);
    setExpanded(false);
  };

  /** Make a saved resume the default — keeps the menu open so the badge moves */
  const handleSetDefaultSaved = (doc: DocumentRecord) => {
    void setDefaultDocument.mutateAsync(doc.id);
  };

  /** Remove a saved resume from the library (no confirmation modal — the menu
   *  row handles inline confirm). Clears the selection if it was the active doc. */
  const handleRemove = (doc: DocumentRecord) => {
    void removeDocument.mutateAsync(doc.id);
    if (doc.id === selectedDocId) {
      selectDoc(null);
      onChange('');
      setExpanded(true);
    }
  };

  const handleDownload = (doc: DocumentRecord) => {
    const raw = rawDocs.find((d) => d._id === doc.id);
    const text = raw?.text?.trim() ?? '';
    try {
      exportTXT(text, `${doc.title.replace(/\.[^/.]+$/, '')}.txt`);
      notify.success({ message: t('resumeInput.downloaded') });
    } catch {
      // exportTXT throws English-only messages; show the localized key instead
      // of leaking raw exception text into a non-English locale's toast.
      notify.error({ message: t('resumeInput.downloadFailed') });
    }
  };

  const handleFileChange = async (file: File) => {
    clearReview();
    if (file.size > MAX_BYTES) {
      notify.error({ message: t('resumeInput.tooLarge') });
      return;
    }
    try {
      // importFile already saves the doc to the library and sets the review.
      const result = await importFile(file);
      const id = result?.id;
      if (id) {
        const text = await queryClient.fetchQuery({
          queryKey: keys.documents.text(id),
          queryFn: () => api.documents.getText(id),
        });
        onChange(text);
        selectDoc(id);
        setExpanded(false);
      }
    } catch {
      notify.error({ message: t('resumeInput.saveFailed') });
    }
  };

  /** Save the current pasted/edited text to the library as a .txt document. */
  const handleSavePaste = async () => {
    if (!value.trim()) return;
    try {
      const firstLine =
        value
          .trim()
          .split('\n')
          .find((l) => l.trim())
          ?.trim()
          .slice(0, 40) || 'pasted-resume';
      const blob = new File([new TextEncoder().encode(value)], `${firstLine}.txt`, {
        type: 'text/plain',
      });
      const result = await importFile(blob);
      if (result?.id) {
        selectDoc(result.id);
        setExpanded(false);
        notify.success({ message: t('resumeInput.savedToLibrary') });
      }
    } catch {
      notify.error({ message: t('resumeInput.saveFailed') });
    }
  };

  const profileUrlValid = isSupportedProfileUrl(profileUrl);

  const handleProfileUrlSubmit = async () => {
    const url = profileUrl.trim();
    if (!url || !profileUrlValid) return;
    try {
      const result = await profileImport.mutateAsync(url);
      if ('error' in result) {
        notify.error({ message: result.error });
        return;
      }
      onChange(result.text);
      selectDoc(null);
      setProfileUrl('');
      setShowUrlInput(false);
      setExpanded(false);
      notify.success({ message: t('resumeInput.profileImported') });
    } catch (err) {
      notify.error({
        message: err instanceof Error ? err.message : t('resumeInput.profileImportFailed'),
      });
    }
  };

  const toggleUrlInput = () => {
    setShowUrlInput((v) => !v);
    setProfileUrl('');
  };

  return {
    fileRef,
    savedBtnRef,
    savedMenuRef,
    expanded,
    setExpanded,
    dragging,
    setDragging,
    showSaved,
    menuPos,
    selectedDocId,
    showUrlInput,
    setShowUrlInput,
    profileUrl,
    setProfileUrl,
    docs,
    hasSaved,
    activeDoc,
    profileUrlValid,
    profileImportPending: profileImport.isPending,
    uploading: isPending,
    scanning: isOcr,
    openSavedMenu,
    handleSelectSaved,
    handleSetDefaultSaved,
    handleRemove,
    handleDownload,
    handleFileChange,
    handleSavePaste,
    handleProfileUrlSubmit,
    handleTextChange,
    toggleUrlInput,
    review,
    clearReview,
  };
}
