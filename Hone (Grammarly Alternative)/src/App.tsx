import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Lint } from "harper.js";
import {
  BookOpenCheck,
  Check,
  CircleAlert,
  Gauge,
  PenLine,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import "./App.css";
import { Editor } from "./components/Editor";
import { InsightsPanel } from "./components/InsightsPanel";
import { AboutModal, DeleteDialog, GoalModal, SettingsModal } from "./components/Modals";
import { ReviewPanel } from "./components/ReviewPanel";
import { RewritePanel } from "./components/RewritePanel";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { useHarper } from "./hooks/useHarper";
import { analyzeWriting, scoreWriting } from "./lib/insights";
import { lintWithLocalRules, mergeIssues } from "./lib/localRules";
import {
  STARTERS,
  createSampleDrafts,
  makeDraft,
  type Starter,
} from "./lib/sample";
import {
  clearHoneStorage,
  loadActiveId,
  loadDictionary,
  loadDrafts,
  loadSettings,
  saveActiveId,
  saveDictionary,
  saveDrafts,
  saveSettings,
} from "./lib/storage";
import {
  AUDIENCES,
  CATEGORY_META,
  DEFAULT_SETTINGS,
  type Draft,
  type InsightTab,
  type Issue,
  type IssueCategory,
  type RewriteMode,
  type SelectionRange,
  type Settings,
  type WritingGoal,
} from "./lib/types";
import { plural, readingMinutesLabel, slugify } from "./lib/format";

const EMPTY_SELECTION: SelectionRange = { start: 0, end: 0 };

function categoryOf(issue: Issue): IssueCategory {
  if (issue.source === "local" && issue.kindLabel === "Filler") return "clarity";
  return issue.category;
}

function download(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const helper = document.createElement("textarea");
    helper.value = text;
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();
    const ok = document.execCommand("copy");
    helper.remove();
    return ok;
  } catch {
    return false;
  }
}

function checkStorage(): boolean {
  try {
    const key = "hone:probe";
    window.localStorage.setItem(key, "1");
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export default function App() {
  const [drafts, setDrafts] = useState<Draft[]>(() => loadDrafts());
  const [activeId, setActiveId] = useState<string>(() => {
    const saved = loadActiveId();
    const initial = loadDrafts();
    return saved && initial.some((draft) => draft.id === saved) ? saved : initial[0].id;
  });
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [dictionary, setDictionary] = useState<string[]>(() => loadDictionary());
  const [query, setQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [activeTab, setActiveTab] = useState<InsightTab>("review");
  const [activeIssueId, setActiveIssueId] = useState<string | null>(null);
  const [selection, setSelection] = useState<SelectionRange>(EMPTY_SELECTION);
  const [rewriteMode, setRewriteMode] = useState<RewriteMode>("shorten");
  const [issues, setIssues] = useState<Issue[]>([]);
  const [dismissedLocal, setDismissedLocal] = useState<Set<string>>(() => new Set());
  const [localNotes, setLocalNotes] = useState<Issue[]>([]);
  const [saveState, setSaveState] = useState<"saved" | "saving">("saved");
  const [storageAvailable] = useState<boolean>(() => checkStorage());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Draft | null>(null);
  const [toast, setToast] = useState<{ id: number; message: string; tone: "default" | "error" } | null>(null);
  const [historyTick, setHistoryTick] = useState(0);
  const [dictionaryTick, setDictionaryTick] = useState(0);
  const [freshId, setFreshId] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const rawLintsRef = useRef<Map<string, Lint>>(new Map());
  const historyRef = useRef<{ past: string[]; future: string[]; lastTypingAt: number }>({
    past: [],
    future: [],
    lastTypingAt: 0,
  });
  const toastTimerRef = useRef<number | null>(null);
  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const contentRef = useRef("");

  const {
    engineState,
    engineError,
    retry: retryEngine,
    lint: harperLint,
    ignore: ignoreLint,
    addWords,
    clearWords,
  } = useHarper(settings.dialect, dictionary);

  const activeDraft = drafts.find((draft) => draft.id === activeId) ?? drafts[0];
  const content = activeDraft?.content ?? "";
  const title = activeDraft?.title ?? "";
  contentRef.current = content;

  const showToast = useCallback((message: string, tone: "default" | "error" = "default") => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  // Persist drafts and active draft shortly after changes.
  useEffect(() => {
    setSaveState("saving");
    const timer = window.setTimeout(() => {
      saveDrafts(drafts);
      setSaveState("saved");
    }, 350);
    return () => window.clearTimeout(timer);
  }, [drafts]);

  useEffect(() => {
    saveActiveId(activeId);
  }, [activeId]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveDictionary(dictionary);
  }, [dictionary]);

  // Reset per-draft view state when switching drafts.
  useEffect(() => {
    setActiveIssueId(null);
    setSelection(EMPTY_SELECTION);
    historyRef.current = { past: [], future: [], lastTypingAt: 0 };
    setHistoryTick((tick) => tick + 1);
  }, [activeId]);

  const updateActive = useCallback(
    (updater: (draft: Draft) => Draft) => {
      setDrafts((previous) =>
        previous.map((draft) => (draft.id === activeIdRef.current ? updater(draft) : draft)),
      );
    },
    [],
  );

  const pushHistory = useCallback((snapshot: string) => {
    const history = historyRef.current;
    history.past.push(snapshot);
    if (history.past.length > 80) history.past.shift();
    history.future = [];
    setHistoryTick((tick) => tick + 1);
  }, []);

  const setContent = useCallback(
    (next: string, options: { snapshot?: boolean; coalesce?: boolean } = {}) => {
      const current = contentRef.current;
      if (next === current) return;
      const history = historyRef.current;
      const now = Date.now();
      if (options.snapshot || (options.coalesce && now - history.lastTypingAt > 900)) {
        history.past.push(current);
        if (history.past.length > 80) history.past.shift();
        history.future = [];
        history.lastTypingAt = options.coalesce ? now : 0;
        setHistoryTick((tick) => tick + 1);
      } else if (options.coalesce) {
        history.lastTypingAt = now;
        if (history.future.length > 0) {
          history.future = [];
          setHistoryTick((tick) => tick + 1);
        }
      }
      updateActive((draft) => ({ ...draft, content: next, updatedAt: Date.now() }));
    },
    [updateActive],
  );

  const handleContentChange = useCallback(
    (next: string) => {
      setContent(next, { coalesce: true });
      const textarea = textareaRef.current;
      if (textarea) {
        const start = textarea.selectionStart ?? 0;
        const end = textarea.selectionEnd ?? 0;
        setSelection({ start: Math.min(start, end), end: Math.max(start, end) });
      }
      setActiveIssueId(null);
    },
    [setContent],
  );

  const handleTitleChange = useCallback(
    (next: string) => {
      updateActive((draft) => ({ ...draft, title: next, updatedAt: Date.now() }));
    },
    [updateActive],
  );

  const handleGoalChange = useCallback(
    (goal: WritingGoal) => {
      updateActive((draft) => ({ ...draft, goal, updatedAt: Date.now() }));
    },
    [updateActive],
  );

  const undo = useCallback(() => {
    const history = historyRef.current;
    const previous = history.past.pop();
    if (previous === undefined) return;
    history.future.push(contentRef.current);
    history.lastTypingAt = 0;
    updateActive((draft) => ({ ...draft, content: previous, updatedAt: Date.now() }));
    setActiveIssueId(null);
    setHistoryTick((tick) => tick + 1);
  }, [updateActive]);

  const redo = useCallback(() => {
    const history = historyRef.current;
    const next = history.future.pop();
    if (next === undefined) return;
    history.past.push(contentRef.current);
    history.lastTypingAt = 0;
    updateActive((draft) => ({ ...draft, content: next, updatedAt: Date.now() }));
    setActiveIssueId(null);
    setHistoryTick((tick) => tick + 1);
  }, [updateActive]);

  // Run the proofreader (Harper when ready) and merge with local phrase rules.
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const local = lintWithLocalRules(content);
      if (cancelled) return;
      setLocalNotes(local);

      const filter = (list: Issue[]) =>
        list.filter((issue) => settings.categories[categoryOf(issue)]);

      if (engineState !== "ready") {
        rawLintsRef.current = new Map();
        setIssues(filter(mergeIssues([], local, dismissedLocal)));
        return;
      }

      try {
        const conversion = await harperLint(content);
        if (cancelled) return;
        rawLintsRef.current = conversion.raw;
        setIssues(filter(mergeIssues(conversion.issues, local, dismissedLocal)));
      } catch (error) {
        console.warn("Hone: proofreading pass failed.", error);
        if (cancelled) return;
        rawLintsRef.current = new Map();
        setIssues(filter(mergeIssues([], local, dismissedLocal)));
      }
    };
    const timer = window.setTimeout(() => void run(), engineState === "ready" ? 420 : 40);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [content, engineState, harperLint, settings.categories, dismissedLocal, dictionaryTick, historyTick]);

  const analysis = useMemo(() => analyzeWriting(content), [content]);
  const correctnessCount = issues.filter((issue) => categoryOf(issue) === "correctness").length;
  const score = scoreWriting(issues.length, analysis.words, correctnessCount);
  const dismissedCount = localNotes.filter((issue) => issue.localKey && dismissedLocal.has(issue.localKey)).length;

  const applyFix = useCallback(
    (issue: Issue, suggestionIndex: number) => {
      const suggestion = issue.suggestions[suggestionIndex];
      if (!suggestion) return;
      const current = contentRef.current;
      if (current.slice(issue.start, issue.end) !== issue.problem && issue.source === "local") {
        // The draft shifted under the note; wait for the next lint pass.
        showToast("That note is out of date. Give the proofreader a moment to refresh.", "error");
        return;
      }
      const before = current.slice(0, issue.start);
      const after = current.slice(issue.end);
      let next: string;
      let caret: number;
      if (suggestion.kind === 2) {
        next = before + current.slice(issue.start, issue.end) + suggestion.text + after;
        caret = issue.end + suggestion.text.length;
      } else if (suggestion.kind === 1 || suggestion.text === "") {
        next = before + after;
        caret = issue.start;
      } else {
        next = before + suggestion.text + after;
        caret = issue.start + suggestion.text.length;
      }
      pushHistory(current);
      updateActive((draft) => ({ ...draft, content: next, updatedAt: Date.now() }));
      setActiveIssueId(null);
      setSelection({ start: caret, end: caret });
      window.requestAnimationFrame(() => {
        const textarea = textareaRef.current;
        if (textarea) {
          textarea.focus();
          textarea.setSelectionRange(caret, caret);
        }
      });
      showToast("Fixed in the draft. Undo is in the top bar.");
    },
    [pushHistory, showToast, updateActive],
  );

  const applyAllSafe = useCallback(() => {
    const current = contentRef.current;
    const singleFix = [...issues]
      .filter((issue) => issue.suggestions.length === 1)
      .sort((a, b) => b.start - a.start);
    if (singleFix.length === 0) return;
    let next = current;
    for (const issue of singleFix) {
      const suggestion = issue.suggestions[0];
      const problemText = next.slice(issue.start, issue.end);
      if (issue.source === "harper" && problemText !== current.slice(issue.start, issue.end)) continue;
      let replacement = "";
      if (suggestion.kind === 2) replacement = problemText + suggestion.text;
      else if (suggestion.kind === 0 && suggestion.text !== "") replacement = suggestion.text;
      next = next.slice(0, issue.start) + replacement + next.slice(issue.end);
    }
    if (next === current) return;
    pushHistory(current);
    updateActive((draft) => ({ ...draft, content: next, updatedAt: Date.now() }));
    setActiveIssueId(null);
    showToast(`Applied ${plural(singleFix.length, "clear fix", "clear fixes")}.`);
  }, [issues, pushHistory, showToast, updateActive]);

  const handleSelectIssue = useCallback((issue: Issue) => {
    setActiveIssueId(issue.id);
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.focus();
      textarea.setSelectionRange(issue.end, issue.end);
      // Scroll the note into view inside the editor.
      const ratio = issue.start / Math.max(1, contentRef.current.length);
      const targetTop = Math.max(0, ratio * textarea.scrollHeight - textarea.clientHeight * 0.35);
      textarea.scrollTo({ top: targetTop, behavior: "smooth" });
      setSelection({ start: issue.end, end: issue.end });
    }
  }, []);

  const handleDismissLocal = useCallback(
    (issue: Issue) => {
      if (!issue.localKey) return;
      setDismissedLocal((previous) => new Set(previous).add(issue.localKey as string));
      setActiveIssueId(null);
      showToast("Hone will skip that phrase from now on.");
    },
    [showToast],
  );

  const handleRestoreDismissed = useCallback(() => {
    setDismissedLocal(new Set());
    showToast("Dismissed phrases are back.");
  }, [showToast]);

  const handleAddToDictionary = useCallback(
    (issue: Issue) => {
      const raw = rawLintsRef.current.get(issue.id);
      const word = issue.problem.trim();
      if (/^[A-Za-z][A-Za-z'’-]*$/.test(word) && !dictionary.some((entry) => entry.toLowerCase() === word.toLowerCase())) {
        setDictionary((previous) => [...previous, word]);
        void addWords([word]);
        showToast(`“${word}” added to your local dictionary.`);
      } else if (/[^A-Za-z'’-]/.test(word)) {
        showToast("Only single words can be added to the dictionary.");
        return;
      }
      if (raw) {
        void ignoreLint(contentRef.current, raw).catch(() => undefined);
      }
      setDictionaryTick((tick) => tick + 1);
      setActiveIssueId(null);
    },
    [addWords, dictionary, ignoreLint, showToast],
  );

  const handleClearDictionary = useCallback(() => {
    setDictionary([]);
    void clearWords().catch(() => undefined);
    setDictionaryTick((tick) => tick + 1);
    showToast("Custom words cleared.");
  }, [clearWords, showToast]);

  // Sync the editor selection after replacement.
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea || document.activeElement !== textarea) return;
    setSelection({ start: textarea.selectionStart ?? 0, end: textarea.selectionEnd ?? 0 });
  }, [historyTick]);

  const handleRewriteReplace = useCallback(
    (rewritten: string) => {
      const current = contentRef.current;
      const hasSelection = selection.end > selection.start && current.slice(selection.start, selection.end).trim().length >= 3;
      const start = hasSelection ? selection.start : 0;
      const end = hasSelection ? selection.end : current.length;
      if (current.slice(start, end) === rewritten) {
        showToast("Nothing changed — the draft already fits this style.");
        return;
      }
      const next = current.slice(0, start) + rewritten + current.slice(end);
      pushHistory(current);
      updateActive((draft) => ({ ...draft, content: next, updatedAt: Date.now() }));
      const caret = start + rewritten.length;
      setSelection({ start: caret, end: caret });
      setActiveIssueId(null);
      window.requestAnimationFrame(() => {
        const textarea = textareaRef.current;
        if (textarea) {
          textarea.focus();
          textarea.setSelectionRange(caret, caret);
        }
      });
      showToast(hasSelection ? "Selection replaced. Undo is in the top bar." : "Draft rewritten. Undo is in the top bar.");
    },
    [pushHistory, selection, showToast, updateActive],
  );

  const handleRewriteInsertBelow = useCallback(
    (rewritten: string) => {
      const current = contentRef.current;
      const hasSelection = selection.end > selection.start && current.slice(selection.start, selection.end).trim().length >= 3;
      const insertion = hasSelection
        ? `${current.slice(0, selection.end)}\n\n${rewritten.trim()}\n\n${current.slice(selection.end)}`
        : `${current.trimEnd()}\n\n---\n\n${rewritten.trim()}\n`;
      pushHistory(current);
      updateActive((draft) => ({ ...draft, content: insertion, updatedAt: Date.now() }));
      showToast("Rewrite added below the original.");
    },
    [pushHistory, selection, showToast, updateActive],
  );

  const handleRewriteCopy = useCallback(
    (text: string) => {
      void copyText(text).then((ok) => {
        if (!ok) showToast("Copy was blocked by the browser. Select the preview text to copy it.", "error");
      });
    },
    [showToast],
  );

  const selectDraft = useCallback((id: string) => {
    setActiveId(id);
    setSidebarOpen(false);
  }, []);

  const newDraft = useCallback(
    (starter?: Starter) => {
      const draft = makeDraft({
        title: starter?.title ?? "Untitled draft",
        content: starter?.content ?? "",
        goal: starter?.goal ?? { audience: "general", intent: "inform" },
      });
      setDrafts((previous) => [draft, ...previous]);
      setActiveId(draft.id);
      setSidebarOpen(false);
      setFreshId(draft.id);
      window.requestAnimationFrame(() => textareaRef.current?.focus());
    },
    [],
  );

  const confirmDelete = useCallback(() => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setDeleteTarget(null);
    setDrafts((previous) => {
      const remaining = previous.filter((draft) => draft.id !== targetId);
      if (remaining.length === 0) {
        const replacement = makeDraft();
        setActiveId(replacement.id);
        return [replacement];
      }
      if (targetId === activeIdRef.current) {
        const next = [...remaining].sort((a, b) => b.updatedAt - a.updatedAt)[0];
        setActiveId(next.id);
      }
      return remaining;
    });
    showToast("Draft deleted.");
  }, [deleteTarget, showToast]);

  const handleExport = useCallback(
    (kind: "md" | "txt" | "copy") => {
      const draft = draftsRef.current.find((item) => item.id === activeIdRef.current);
      if (!draft) return;
      const cleanTitle = (draft.title.trim() || "Untitled draft").replace(/\s+/g, " ");
      const body = draft.content.replace(/\s+$/, "");
      if (kind === "md") {
        download(`${slugify(cleanTitle)}.md`, `# ${cleanTitle}\n\n${body}\n`, "text/markdown");
        showToast("Markdown file exported.");
      } else if (kind === "txt") {
        download(`${slugify(cleanTitle)}.txt`, `${body}\n`, "text/plain");
        showToast("Plain text file exported.");
      } else {
        void copyText(`${cleanTitle}\n\n${body}`).then((ok) =>
          showToast(ok ? "Full draft copied to the clipboard." : "Copy was blocked by the browser.", ok ? "default" : "error"),
        );
      }
    },
    [showToast],
  );

  const handleImportFile = useCallback(
    (file: File) => {
      if (file.size > 1_500_000) {
        showToast("That file is too large for a browser draft (1.5 MB max).", "error");
        return;
      }
      void file
        .text()
        .then((text) => {
          const base = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
          let body = text.replace(/\r\n/g, "\n");
          let importTitle = base || "Imported draft";
          const heading = /^#\s+(.+)\n+/.exec(body);
          if (heading && /\.(md|markdown)$/i.test(file.name)) {
            importTitle = heading[1].trim();
            body = body.slice(heading[0].length);
          }
          const draft = makeDraft({ title: importTitle, content: body });
          setDrafts((previous) => [draft, ...previous]);
          setActiveId(draft.id);
          showToast(`Imported “${importTitle}”.`);
        })
        .catch(() => showToast("That file could not be read.", "error"));
    },
    [showToast],
  );

  const handleResetData = useCallback(() => {
    clearHoneStorage();
    const samples = createSampleDrafts();
    setDrafts(samples);
    setActiveId(samples[0].id);
    setSettings({ ...DEFAULT_SETTINGS, categories: { ...DEFAULT_SETTINGS.categories } });
    setDictionary([]);
    setDismissedLocal(new Set());
    void clearWords().catch(() => undefined);
    setSettingsOpen(false);
    showToast("Hone has been reset to its starting point.");
  }, [clearWords, showToast]);

  // Global shortcuts for dialogs and undo/redo outside the textarea.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      const target = event.target as HTMLElement | null;
      const inField = target?.tagName === "TEXTAREA" || target?.tagName === "INPUT" || target?.tagName === "SELECT";
      if (mod && event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveDrafts(draftsRef.current);
        setSaveState("saved");
        showToast("Saved in this browser.");
        return;
      }
      if (mod && event.key.toLowerCase() === "n") {
        event.preventDefault();
        newDraft();
        return;
      }
      if (inField) return;
      if (mod && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (mod && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      } else if (event.key === "Escape") {
        setActiveIssueId(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [newDraft, redo, showToast, undo]);

  const canUndo = historyRef.current.past.length > 0;
  const canRedo = historyRef.current.future.length > 0;
  void historyTick;

  useEffect(() => {
    if (freshId && freshId === activeId) {
      const timer = window.setTimeout(() => setFreshId(null), 1200);
      return () => window.clearTimeout(timer);
    }
  }, [freshId, activeId]);

  if (!activeDraft) return null;

  const goal = activeDraft.goal;
  const audienceLabel = AUDIENCES.find((item) => item.value === goal.audience)?.label ?? "General reader";
  const tabs: { id: InsightTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "review", label: "Review", icon: <BookOpenCheck size={15} />, badge: issues.length },
    { id: "insights", label: "Insights", icon: <Gauge size={15} /> },
    { id: "refine", label: "Refine", icon: <Sparkles size={15} /> },
  ];

  return (
    <div className={`app-shell${focusMode ? " is-focus" : ""}${sidebarOpen ? " has-sidebar-open" : ""}`}>
      {sidebarOpen && <button type="button" className="sidebar-scrim" aria-label="Close drafts menu" onClick={() => setSidebarOpen(false)} />}

      <Sidebar
        drafts={drafts}
        activeId={activeId}
        query={query}
        open={sidebarOpen}
        onQueryChange={setQuery}
        onSelect={selectDraft}
        onNew={() => newDraft()}
        onRequestDelete={(draft) => setDeleteTarget(draft)}
        onClose={() => setSidebarOpen(false)}
        onAbout={() => setAboutOpen(true)}
      />

      <div className="workspace">
        <TopBar
          title={title}
          saveState={saveState}
          canUndo={canUndo}
          canRedo={canRedo}
          focusMode={focusMode}
          theme={settings.theme}
          onOpenSidebar={() => setSidebarOpen(true)}
          onUndo={undo}
          onRedo={redo}
          onExport={handleExport}
          onImportFile={handleImportFile}
          onToggleTheme={() =>
            setSettings((previous) => ({ ...previous, theme: previous.theme === "light" ? "dark" : "light" }))
          }
          onOpenSettings={() => setSettingsOpen(true)}
          onToggleFocus={() => setFocusMode((value) => !value)}
        />

        <main className="work-area">
          <section className="editor-region" aria-label="Draft editor">
            <div className="draft-meta">
              <span className="draft-meta-label">
                <PenLine size={13} aria-hidden="true" /> Draft
              </span>
              <span className="draft-meta-dot" aria-hidden="true" />
              <span>{plural(analysis.words, "word")}</span>
              <span className="draft-meta-dot" aria-hidden="true" />
              <span>{readingMinutesLabel(analysis.readingTime)}</span>
              <button type="button" className="goal-chip" onClick={() => setGoalOpen(true)} title="Adjust audience and purpose">
                <Target size={13} aria-hidden="true" />
                <span>For {audienceLabel.toLowerCase()}</span>
              </button>
            </div>

            {content.trim().length === 0 && (
              <div className="starter-row" aria-label="Start from a template">
                <span className="starter-label">Or start from a shape</span>
                <div className="starter-chips">
                  {STARTERS.map((starter) => (
                    <button
                      key={starter.id}
                      type="button"
                      className="starter-chip"
                      onClick={() => {
                        pushHistory(content);
                        updateActive((draft) => ({
                          ...draft,
                          title: starter.title,
                          content: starter.content,
                          goal: starter.goal,
                          updatedAt: Date.now(),
                        }));
                        setSelection(EMPTY_SELECTION);
                        window.requestAnimationFrame(() => textareaRef.current?.focus());
                      }}
                      title={starter.blurb}
                    >
                      {starter.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Editor
              title={title}
              content={content}
              issues={issues}
              activeIssueId={activeIssueId}
              selection={selection}
              textareaRef={textareaRef}
              onTitleChange={handleTitleChange}
              onContentChange={handleContentChange}
              onActiveIssueChange={setActiveIssueId}
              onSelectionChange={setSelection}
              onApplyFix={applyFix}
              onDismissLocal={handleDismissLocal}
              onAddToDictionary={handleAddToDictionary}
            />
          </section>

          <aside className="insight-region" aria-label="Writing insights">
            <div className="insight-tabs" role="tablist" aria-label="Assistant panels">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={activeTab === tab.id}
                  aria-controls={`panel-${tab.id}`}
                  className={`insight-tab${activeTab === tab.id ? " is-active" : ""}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {typeof tab.badge === "number" && tab.badge > 0 && <span className="tab-badge">{tab.badge}</span>}
                </button>
              ))}
            </div>

            <div className="insight-panel" role="tabpanel" id={`panel-${activeTab}`} aria-labelledby={`tab-${activeTab}`}>
              {activeTab === "review" && (
                <ReviewPanel
                  issues={issues}
                  activeIssueId={activeIssueId}
                  categories={settings.categories}
                  engineState={engineState}
                  engineError={engineError}
                  dismissedCount={dismissedCount}
                  onRetry={retryEngine}
                  onSelectIssue={handleSelectIssue}
                  onApplyFix={applyFix}
                  onApplyAllSafe={applyAllSafe}
                  onRestoreDismissed={handleRestoreDismissed}
                />
              )}
              {activeTab === "insights" && (
                <InsightsPanel
                  text={content}
                  analysis={analysis}
                  goal={goal}
                  score={score}
                  issueCount={issues.length}
                  correctnessCount={correctnessCount}
                  onGoalChange={handleGoalChange}
                />
              )}
              {activeTab === "refine" && (
                <RewritePanel
                  content={content}
                  selection={selection}
                  mode={rewriteMode}
                  onModeChange={setRewriteMode}
                  onReplaceSelection={handleRewriteReplace}
                  onInsertBelow={handleRewriteInsertBelow}
                  onCopy={handleRewriteCopy}
                  onToast={(message) => showToast(message)}
                />
              )}
            </div>
          </aside>
        </main>

        <footer className="workspace-foot">
          <span>
            {plural(analysis.paragraphs, "paragraph")} · {plural(analysis.sentences, "sentence")} ·{" "}
            {engineState === "ready" ? "Proofreader ready" : engineState === "loading" ? "Proofreader loading…" : "Limited checks only"}
          </span>
          <span className="foot-cats">
            {(["correctness", "clarity", "style"] as IssueCategory[])
              .filter((category) => settings.categories[category])
              .map((category) => CATEGORY_META[category].label)
              .join(" · ")}
          </span>
        </footer>
      </div>

      {/* Mobile helper bar: shown only on narrow screens */}
      {toast && (
        <div key={toast.id} className={`toast${toast.tone === "error" ? " is-error" : ""}`} role="status" aria-live="polite">
          {toast.tone === "error" ? <CircleAlert size={15} aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification">
            <X size={13} />
          </button>
        </div>
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          dictionary={dictionary}
          storageAvailable={storageAvailable}
          onSettingsChange={setSettings}
          onClose={() => setSettingsOpen(false)}
          onClearDictionary={handleClearDictionary}
          onResetData={handleResetData}
        />
      )}
      {aboutOpen && <AboutModal onClose={() => setAboutOpen(false)} />}
      {goalOpen && <GoalModal goal={goal} onChange={handleGoalChange} onClose={() => setGoalOpen(false)} />}
      {deleteTarget && (
        <DeleteDialog
          draftTitle={deleteTarget.title.trim() || "Untitled draft"}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      )}

      {engineState === "error" && activeTab === "review" && (
        <div className="engine-banner" role="status">
          <CircleAlert size={15} aria-hidden="true" />
          <span>Grammar engine unavailable — phrase and insight checks still work.</span>
          <button type="button" onClick={retryEngine}>
            Retry
          </button>
          <button type="button" className="banner-close" onClick={() => setActiveTab("insights")} aria-label="View insights instead">
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
