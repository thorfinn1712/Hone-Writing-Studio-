import type { Lint } from "harper.js";
import type { DialectName, Issue, IssueCategory, SuggestionItem, SuggestionKind } from "./types";

const KIND_CATEGORY: Record<string, IssueCategory> = {
  Agreement: "correctness",
  BoundaryError: "correctness",
  Capitalization: "correctness",
  Eggcorn: "correctness",
  Grammar: "correctness",
  Malapropism: "correctness",
  Punctuation: "correctness",
  Spelling: "correctness",
  Typo: "correctness",
  WordOrder: "correctness",
  Nonstandard: "clarity",
  Usage: "clarity",
  WordChoice: "clarity",
  Redundancy: "clarity",
  Repetition: "clarity",
  Readability: "clarity",
  Enhancement: "style",
  Formatting: "style",
  Regionalism: "style",
  Style: "style",
  Miscellaneous: "style",
};

function hash(value: string): string {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function cleanMessage(message: string): string {
  return message.replace(/`([^`]+)`/g, "“$1”").replace(/\s+/g, " ").trim();
}

export interface HarperConversion {
  issues: Issue[];
  raw: Map<string, Lint>;
}

export function harperLintsToIssues(lints: Lint[]): HarperConversion {
  const issues: Issue[] = [];
  const raw = new Map<string, Lint>();

  for (const lint of lints) {
    const span = lint.span();
    const start = span.start;
    const end = span.end;
    const problem = lint.get_problem_text();
    if (end <= start || !problem.trim()) continue;

    const kind = lint.lint_kind();
    const rawLabel = lint.lint_kind_pretty();
    const kindLabel = rawLabel && rawLabel !== kind ? rawLabel : kind.replace(/([a-z])([A-Z])/g, "$1 $2");
    const message = cleanMessage(lint.message());
    const category = KIND_CATEGORY[kind] ?? "style";
    const severity = category === "correctness" ? "high" : category === "clarity" ? "medium" : "low";
    const id = `h:${kind}:${start}:${end}:${hash(message)}`;

    const seen = new Set<string>();
    const suggestions: SuggestionItem[] = [];
    for (const suggestion of lint.suggestions()) {
      const text = suggestion.get_replacement_text();
      const kindCode = Number(suggestion.kind());
      const normalizedKind: SuggestionKind = kindCode === 1 ? 1 : kindCode === 2 ? 2 : 0;
      const key = `${normalizedKind}:${text}`;
      if (!seen.has(key) && suggestions.length < 5) {
        seen.add(key);
        suggestions.push({ text, kind: normalizedKind });
      }
    }

    issues.push({
      id,
      start,
      end,
      problem: problem.trim(),
      kind,
      kindLabel,
      category,
      severity,
      message,
      suggestions,
      source: "harper",
    });
    raw.set(id, lint);
  }

  return { issues, raw };
}

export const DIALECT_INDEX: Record<DialectName, 0 | 1 | 2 | 3 | 4> = {
  American: 0,
  British: 1,
  Australian: 2,
  Canadian: 3,
  Indian: 4,
};
