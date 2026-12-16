export type IssueCategory = "correctness" | "clarity" | "style";
export type IssueSeverity = "high" | "medium" | "low";

export type SuggestionKind = 0 | 1 | 2;

export interface SuggestionItem {
  text: string;
  kind: SuggestionKind;
}

export interface Issue {
  id: string;
  start: number;
  end: number;
  problem: string;
  kind: string;
  kindLabel: string;
  category: IssueCategory;
  severity: IssueSeverity;
  message: string;
  suggestions: SuggestionItem[];
  source: "harper" | "local";
  /** Stable-enough key for dismissing a local note without losing it on unrelated edits. */
  localKey?: string;
}

export type Audience = "general" | "executive" | "client" | "academic" | "casual";
export type Intent = "inform" | "persuade" | "request" | "explain" | "celebrate";

export interface WritingGoal {
  audience: Audience;
  intent: Intent;
}

export const AUDIENCES: { value: Audience; label: string }[] = [
  { value: "general", label: "General reader" },
  { value: "executive", label: "Executive" },
  { value: "client", label: "Client" },
  { value: "academic", label: "Academic" },
  { value: "casual", label: "Friend or peer" },
];

export const INTENTS: { value: Intent; label: string }[] = [
  { value: "inform", label: "Inform" },
  { value: "persuade", label: "Persuade" },
  { value: "request", label: "Request" },
  { value: "explain", label: "Explain" },
  { value: "celebrate", label: "Celebrate" },
];

export interface Draft {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  goal: WritingGoal;
}

export type DialectName = "American" | "British" | "Australian" | "Canadian" | "Indian";

export const DIALECTS: DialectName[] = ["American", "British", "Australian", "Canadian", "Indian"];

export interface Settings {
  dialect: DialectName;
  categories: Record<IssueCategory, boolean>;
  theme: "light" | "dark";
}

export interface SelectionRange {
  start: number;
  end: number;
}

export type RewriteMode = "shorten" | "formal" | "casual" | "confident" | "simplify";

export type InsightTab = "review" | "insights" | "refine";

export const CATEGORY_META: Record<
  IssueCategory,
  { label: string; plural: string; description: string }
> = {
  correctness: {
    label: "Correctness",
    plural: "Correctness",
    description: "Spelling, grammar, punctuation, and commonly confused words.",
  },
  clarity: {
    label: "Clarity",
    plural: "Clarity",
    description: "Wordiness, repetition, and choices that slow a reader down.",
  },
  style: {
    label: "Style",
    plural: "Style",
    description: "Polish, formatting, and readability refinements.",
  },
};

export const DEFAULT_SETTINGS: Settings = {
  dialect: "American",
  categories: { correctness: true, clarity: true, style: true },
  theme: "light",
};
