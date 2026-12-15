import { createSampleDrafts } from "./sample";
import { DEFAULT_SETTINGS, DIALECTS, type DialectName, type Draft, type Settings, type WritingGoal } from "./types";

const DRAFTS_KEY = "hone:drafts:v1";
const SETTINGS_KEY = "hone:settings:v1";
const ACTIVE_KEY = "hone:active:v1";
const DICTIONARY_KEY = "hone:dictionary:v1";

function canUseStorage(): boolean {
  try {
    return typeof window !== "undefined" && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

function readJson<T>(key: string, fallback: T): T {
  if (!canUseStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked (for example in private mode). The app keeps working in memory.
  }
}

const DEFAULT_GOAL: WritingGoal = { audience: "general", intent: "inform" };

function isGoal(value: unknown): value is WritingGoal {
  if (!value || typeof value !== "object") return false;
  const goal = value as Partial<WritingGoal>;
  return (
    typeof goal.audience === "string" &&
    typeof goal.intent === "string" &&
    ["general", "executive", "client", "academic", "casual"].includes(goal.audience) &&
    ["inform", "persuade", "request", "explain", "celebrate"].includes(goal.intent)
  );
}

function normalizeDraft(value: unknown, index: number): Draft | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<Draft>;
  if (typeof raw.content !== "string") return null;
  const now = Date.now() - index * 1000;
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : `draft-restored-${index}-${now}`,
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title : "Untitled draft",
    content: raw.content,
    createdAt: typeof raw.createdAt === "number" ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : now,
    goal: isGoal(raw.goal) ? raw.goal : { ...DEFAULT_GOAL },
  };
}

export function loadDrafts(): Draft[] {
  const stored = readJson<unknown>(DRAFTS_KEY, null);
  if (Array.isArray(stored)) {
    const drafts = stored.map(normalizeDraft).filter((draft): draft is Draft => draft !== null);
    if (drafts.length > 0) return drafts;
  }
  return createSampleDrafts();
}

export function saveDrafts(drafts: Draft[]): void {
  writeJson(DRAFTS_KEY, drafts);
}

export function loadSettings(): Settings {
  const stored = readJson<Partial<Settings> | null>(SETTINGS_KEY, null);
  if (!stored || typeof stored !== "object") return { ...DEFAULT_SETTINGS, categories: { ...DEFAULT_SETTINGS.categories } };
  const dialect: DialectName = DIALECTS.includes(stored.dialect as DialectName)
    ? (stored.dialect as DialectName)
    : DEFAULT_SETTINGS.dialect;
  const categories = {
    correctness: stored.categories?.correctness !== false,
    clarity: stored.categories?.clarity !== false,
    style: stored.categories?.style !== false,
  };
  return {
    dialect,
    categories,
    theme: stored.theme === "dark" ? "dark" : "light",
  };
}

export function saveSettings(settings: Settings): void {
  writeJson(SETTINGS_KEY, settings);
}

export function loadActiveId(): string | null {
  if (!canUseStorage()) return null;
  try {
    return window.localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveId(id: string): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(ACTIVE_KEY, id);
  } catch {
    // Ignore unavailable storage.
  }
}

export function loadDictionary(): string[] {
  const stored = readJson<unknown>(DICTIONARY_KEY, []);
  return Array.isArray(stored) ? stored.filter((word): word is string => typeof word === "string" && word.length > 0) : [];
}

export function saveDictionary(words: string[]): void {
  writeJson(DICTIONARY_KEY, words);
}

export function clearHoneStorage(): void {
  if (!canUseStorage()) return;
  for (const key of [DRAFTS_KEY, SETTINGS_KEY, ACTIVE_KEY, DICTIONARY_KEY]) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore unavailable storage.
    }
  }
}
