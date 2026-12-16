import type { Issue, IssueCategory, IssueSeverity, SuggestionItem } from "./types";

interface RuleContext {
  match: RegExpExecArray;
  problem: string;
  suggestion: string;
}

interface LocalRule {
  id: string;
  kind: string;
  kindLabel: string;
  category: IssueCategory;
  severity: IssueSeverity;
  pattern: RegExp;
  suggest: (match: RegExpExecArray) => string;
  message: (ctx: RuleContext) => string;
}

function hash(value: string): string {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function matchCase(source: string, replacement: string): string {
  if (!replacement) return replacement;
  const trimmed = source.trimStart();
  const letters = trimmed.replace(/[^A-Za-z]/g, "");
  const allCaps = letters.length > 1 && letters === letters.toUpperCase();
  if (allCaps) return replacement.toUpperCase();
  if (/^[A-Z]/.test(trimmed)) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function tidyProblem(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

const PROTECTED: RegExp[] = [
  /https?:\/\/[^\s)>\]]+/gi,
  /\bwww\.[^\s)>\]]+/gi,
  /\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g,
  /`[^`\n]+`/g,
  /\[[^\]\n]+\]\([^)\n]+\)/g,
];

function protectedRanges(text: string): { start: number; end: number }[] {
  const ranges: { start: number; end: number }[] = [];
  for (const pattern of PROTECTED) {
    const re = new RegExp(pattern.source, pattern.flags);
    let match = re.exec(text);
    while (match) {
      ranges.push({ start: match.index, end: match.index + match[0].length });
      match = re.exec(text);
    }
  }
  return ranges;
}

function isProtected(start: number, end: number, ranges: { start: number; end: number }[]): boolean {
  return ranges.some((range) => start < range.end && end > range.start);
}

function phraseRule(
  id: string,
  options: {
    pattern: RegExp;
    replacement: string;
    kind?: string;
    kindLabel?: string;
    category?: IssueCategory;
    severity?: IssueSeverity;
    message?: string;
  },
): LocalRule {
  const category = options.category ?? "clarity";
  const kindLabel = options.kindLabel ?? "Wordiness";
  return {
    id,
    kind: options.kind ?? "Wordiness",
    kindLabel,
    category,
    severity: options.severity ?? "low",
    pattern: options.pattern,
    suggest: (match) => {
      const replaced = options.replacement.replace(/\$(\d)/g, (_, index: string) => match[Number(index)] ?? "");
      return matchCase(match[0], replaced);
    },
    message: ({ problem, suggestion }) => {
      if (options.message) return options.message;
      if (!suggestion) return `“${tidyProblem(problem)}” adds nothing here. Try cutting it.`;
      return `“${tidyProblem(problem)}” can be tighter. Try “${tidyProblem(suggestion)}”.`;
    },
  };
}

const WORDY_ENTRIES: {
  pattern: RegExp;
  replacement: string;
  kindLabel?: string;
  severity?: IssueSeverity;
}[] = [
  { pattern: /\bin order to\b/gi, replacement: "to" },
  { pattern: /\bdue to the fact that\b/gi, replacement: "because" },
  { pattern: /\bdespite the fact that\b/gi, replacement: "although", severity: "medium" },
  { pattern: /\bin spite of the fact that\b/gi, replacement: "although", severity: "medium" },
  { pattern: /\bin the event that\b/gi, replacement: "if" },
  { pattern: /\bat this point in time\b/gi, replacement: "now" },
  { pattern: /\bat the present time\b/gi, replacement: "now" },
  { pattern: /\bfor the purpose of\b/gi, replacement: "for" },
  { pattern: /\bin the near future\b/gi, replacement: "soon" },
  { pattern: /\ba large number of\b/gi, replacement: "many" },
  { pattern: /\ba small number of\b/gi, replacement: "a few" },
  { pattern: /\bhas the ability to\b/gi, replacement: "can" },
  { pattern: /\bhave the ability to\b/gi, replacement: "can" },
  { pattern: /\bhad the ability to\b/gi, replacement: "could" },
  { pattern: /\bon a daily basis\b/gi, replacement: "daily" },
  { pattern: /\bon a weekly basis\b/gi, replacement: "weekly" },
  { pattern: /\bon a monthly basis\b/gi, replacement: "monthly" },
  { pattern: /\bon a regular basis\b/gi, replacement: "regularly" },
  { pattern: /\bwith regard to\b/gi, replacement: "about" },
  { pattern: /\bin regard to\b/gi, replacement: "about" },
  { pattern: /\bprior to\b/gi, replacement: "before" },
  { pattern: /\bsubsequent to\b/gi, replacement: "after" },
  { pattern: /\bin close proximity to\b/gi, replacement: "near" },
  { pattern: /\btake into consideration\b/gi, replacement: "consider" },
  { pattern: /\bmake a decision\b/gi, replacement: "decide" },
  { pattern: /\bcame to the conclusion that\b/gi, replacement: "concluded that" },
  { pattern: /\bcame to the conclusion\b/gi, replacement: "concluded" },
  { pattern: /\bis of the opinion that\b/gi, replacement: "believes that" },
  { pattern: /\bare of the opinion that\b/gi, replacement: "believe that" },
  { pattern: /\bit is important to note that\b/gi, replacement: "note that" },
  { pattern: /\bit should be noted that\b/gi, replacement: "note that" },
  { pattern: /\bplease be advised that\b/gi, replacement: "please note that" },
  { pattern: /\bwhether or not\b/gi, replacement: "whether" },
  { pattern: /\beach and every\b/gi, replacement: "every" },
  { pattern: /\bfirst and foremost\b/gi, replacement: "first" },
  { pattern: /\bany and all\b/gi, replacement: "all" },
  { pattern: /\bevery single\b/gi, replacement: "every" },
  { pattern: /\breturn back\b/gi, replacement: "return" },
  { pattern: /\brevert back\b/gi, replacement: "revert" },
  { pattern: /\brepeat again\b/gi, replacement: "repeat" },
  { pattern: /\bend result\b/gi, replacement: "result" },
  { pattern: /\bpast history\b/gi, replacement: "history" },
  { pattern: /\bfuture plans\b/gi, replacement: "plans" },
  { pattern: /\bcompletely eliminate\b/gi, replacement: "eliminate" },
  { pattern: /\babsolutely essential\b/gi, replacement: "essential" },
  { pattern: /\badvance planning\b/gi, replacement: "planning" },
  { pattern: /\bjoin together\b/gi, replacement: "join" },
  { pattern: /\bmerge together\b/gi, replacement: "merge" },
  { pattern: /\bcollaborate together\b/gi, replacement: "collaborate" },
  { pattern: /\bbrief summary\b/gi, replacement: "summary" },
  { pattern: /\bnew innovation\b/gi, replacement: "innovation" },
  { pattern: /\bunexpected surprise\b/gi, replacement: "surprise" },
  { pattern: /\bfree gift\b/gi, replacement: "gift" },
  { pattern: /\badded bonus\b/gi, replacement: "bonus" },
  { pattern: /\bthe reason why\b/gi, replacement: "the reason" },
  { pattern: /\bin my personal opinion\b/gi, replacement: "in my opinion" },
  { pattern: /\bwanted to reach out and\b/gi, replacement: "wanted to" },
  { pattern: /\breach out to\b/gi, replacement: "contact" },
];

const WORDY_RULES: LocalRule[] = WORDY_ENTRIES.map((entry, index) =>
  phraseRule(`wordy-${index}`, {
    pattern: entry.pattern,
    replacement: entry.replacement,
    kindLabel: entry.kindLabel ?? "Wordiness",
    severity: entry.severity ?? "low",
  }),
);

const FILLER_RULE: LocalRule = {
  id: "filler-intensifier",
  kind: "Intensifier",
  kindLabel: "Filler",
  category: "clarity",
  severity: "low",
  pattern: /\b(very|really|extremely|incredibly|truly|quite|somewhat)\s+(?!much\b)([A-Za-z]+)/gi,
  suggest: (match) => matchCase(match[0], match[2] ?? ""),
  message: ({ problem, suggestion }) => {
    const filler = problem.split(/\s+/)[0].toLowerCase();
    return `“${filler}” rarely adds force here. “${suggestion}” is stronger on its own.`;
  },
};

const GRAMMAR_RULES: LocalRule[] = [
  {
    id: "modal-of",
    kind: "Grammar",
    kindLabel: "Grammar",
    category: "correctness",
    severity: "high",
    pattern: /\b(could|should|would|might|must|may)\s+of\b/gi,
    suggest: (m) => matchCase(m[0], `${m[1]} have`),
    message: ({ suggestion }) => `Use “${suggestion},” not “of,” after a modal verb.`,
  },
  {
    id: "subject-are",
    kind: "Agreement",
    kindLabel: "Agreement",
    category: "correctness",
    severity: "high",
    pattern: /\b(He|She|It)\s+are\b/g,
    suggest: (m) => `${m[1]} is`,
    message: ({ problem, suggestion }) => `“${problem}” does not agree. Write “${suggestion}” instead.`,
  },
  {
    id: "was-were",
    kind: "Agreement",
    kindLabel: "Agreement",
    category: "correctness",
    severity: "high",
    pattern: /\b(we|they|you)\s+was\b/gi,
    suggest: (m) => matchCase(m[0], `${m[1].toLowerCase()} were`),
    message: ({ suggestion }) => `Use “${suggestion}” with a plural subject.`,
  },
  {
    id: "i-seen",
    kind: "Grammar",
    kindLabel: "Grammar",
    category: "correctness",
    severity: "high",
    pattern: /\bI seen\b/g,
    suggest: () => "I saw",
    message: () => "Use “I saw” for the simple past. “Seen” needs a helping verb such as “have.”",
  },
  {
    id: "have-went",
    kind: "Grammar",
    kindLabel: "Grammar",
    category: "correctness",
    severity: "high",
    pattern: /\b(have|has|had)\s+went\b/gi,
    suggest: (m) => matchCase(m[0], `${m[1].toLowerCase()} gone`),
    message: ({ suggestion }) => `The past participle is “gone”: write “${suggestion}.”`,
  },
  {
    id: "have-did",
    kind: "Grammar",
    kindLabel: "Grammar",
    category: "correctness",
    severity: "high",
    pattern: /\b(have|has|had)\s+did\b/gi,
    suggest: (m) => matchCase(m[0], `${m[1].toLowerCase()} done`),
    message: ({ suggestion }) => `The past participle is “done”: write “${suggestion}.”`,
  },
  {
    id: "double-negative",
    kind: "Double negative",
    kindLabel: "Double negative",
    category: "correctness",
    severity: "medium",
    pattern:
      /\b(don['’]t|doesn['’]t|didn['’]t|can['’]t|couldn['’]t|won['’]t|wouldn['’]t|shouldn['’]t|isn['’]t|aren['’]t|wasn['’]t|weren['’]t|haven['’]t|hasn['’]t|hadn['’]t)\s+never\b/gi,
    suggest: (m) => matchCase(m[0], `${m[1]} ever`),
    message: ({ suggestion }) => `Two negatives cancel each other out. Use “${suggestion}.”`,
  },
  {
    id: "cant-hardly",
    kind: "Double negative",
    kindLabel: "Double negative",
    category: "correctness",
    severity: "medium",
    pattern: /\bcan['’]t hardly\b/gi,
    suggest: () => "can hardly",
    message: () => "“Can hardly” is the standard form. “Can’t hardly” is a double negative.",
  },
  {
    id: "couldnt-hardly",
    kind: "Double negative",
    kindLabel: "Double negative",
    category: "correctness",
    severity: "medium",
    pattern: /\bcouldn['’]t hardly\b/gi,
    suggest: () => "could hardly",
    message: () => "“Could hardly” is the standard form. “Couldn’t hardly” is a double negative.",
  },
  {
    id: "between-you-and-i",
    kind: "Pronoun case",
    kindLabel: "Pronoun case",
    category: "correctness",
    severity: "high",
    pattern: /\b(between|for)\s+you and I\b/gi,
    suggest: (m) => matchCase(m[0], `${m[1]} you and me`),
    message: ({ suggestion }) => `After a preposition, use the object pronoun: “${suggestion}.”`,
  },
  {
    id: "try-and",
    kind: "Usage",
    kindLabel: "Usage",
    category: "clarity",
    severity: "medium",
    pattern:
      /\btry and\s+(be|do|get|make|find|keep|take|fix|write|finish|solve|help|understand|remember|avoid|use|explain|improve|start|build|run|turn|put|give|see|say|stay|work|focus|answer|read|learn)\b/gi,
    suggest: (m) => matchCase(m[0], `try to ${m[1].toLowerCase()}`),
    message: ({ suggestion }) => `“Try to” is the standard form before a verb: “${suggestion}.”`,
  },
  {
    id: "less-countable",
    kind: "Word choice",
    kindLabel: "Word choice",
    category: "correctness",
    severity: "medium",
    pattern:
      /\bless\s+(people|items|words|errors|issues|options|steps|files|days|minutes|hours|customers|users|teams|drafts|mistakes|questions|comments|changes|ways|things|meetings|tasks|messages)\b/gi,
    suggest: (m) => matchCase(m[0], `fewer ${m[1].toLowerCase()}`),
    message: ({ suggestion }) => `Use “fewer” with countable nouns: “${suggestion}.”`,
  },
  {
    id: "amount-of-countable",
    kind: "Word choice",
    kindLabel: "Word choice",
    category: "correctness",
    severity: "medium",
    pattern:
      /\bamount\s+of\s+(people|users|customers|students|items|files|steps|errors|words|cars|books|meetings|tasks|messages|questions)\b/gi,
    suggest: (m) => matchCase(m[0], `number of ${m[1].toLowerCase()}`),
    message: ({ suggestion }) => `Use “number” for things you can count: “${suggestion}.”`,
  },
  {
    id: "its-contraction",
    kind: "Contraction",
    kindLabel: "Apostrophe",
    category: "correctness",
    severity: "high",
    pattern: /\b(its)\s+(a|an|not|been|going|important|time|hard|easy|clear|true|possible|likely|worth)\b/gi,
    suggest: (m) => `${matchCase(m[1], "it's")} ${m[2]}`,
    message: ({ suggestion }) => `“It’s” means “it is” or “it has.” Write “${suggestion}” here.`,
  },
  {
    id: "your-welcome",
    kind: "Confused word",
    kindLabel: "Word choice",
    category: "correctness",
    severity: "high",
    pattern: /\byour welcome\b/gi,
    suggest: () => "you're welcome",
    message: () => "“You’re” means “you are.” Write “you’re welcome.”",
  },
];

const CONTRACTION_TABLE: [string, string][] = [
  ["dont", "don't"],
  ["cant", "can't"],
  ["isnt", "isn't"],
  ["arent", "aren't"],
  ["wasnt", "wasn't"],
  ["werent", "weren't"],
  ["didnt", "didn't"],
  ["doesnt", "doesn't"],
  ["couldnt", "couldn't"],
  ["shouldnt", "shouldn't"],
  ["wouldnt", "wouldn't"],
  ["hasnt", "hasn't"],
  ["havent", "haven't"],
  ["couldve", "could've"],
  ["shouldve", "should've"],
  ["wouldve", "would've"],
  ["youre", "you're"],
  ["theyre", "they're"],
  ["weve", "we've"],
  ["youve", "you've"],
  ["theyve", "they've"],
  ["thats", "that's"],
  ["whats", "what's"],
  ["everyones", "everyone's"],
];

const CONTRACTION_RULES: LocalRule[] = CONTRACTION_TABLE.map(([wrong, right], index) => ({
  id: `contraction-${index}`,
  kind: "Contraction",
  kindLabel: "Apostrophe",
  category: "correctness",
  severity: "medium",
  pattern: new RegExp(`\\b${wrong}\\b`, "gi"),
  suggest: (m) => matchCase(m[0], right),
  message: ({ suggestion }) => `This contraction needs an apostrophe: “${suggestion}.”`,
}));

const FUSED_TABLE: [string, string][] = [
  ["alot", "a lot"],
  ["atleast", "at least"],
  ["aswell", "as well"],
  ["incase", "in case"],
  ["infront", "in front"],
  ["eachother", "each other"],
  ["noone", "no one"],
  ["everytime", "every time"],
  ["inspite", "in spite"],
];

const FUSED_RULES: LocalRule[] = FUSED_TABLE.map(([wrong, right], index) => ({
  id: `fused-${index}`,
  kind: "Word spacing",
  kindLabel: "Word spacing",
  category: "correctness",
  severity: "high",
  pattern: new RegExp(`\\b${wrong}\\b`, "gi"),
  suggest: (m) => matchCase(m[0], right),
  message: ({ suggestion }) => `This should be written as two words: “${suggestion}.”`,
}));

const PHRASE_TABLE: [string, string][] = [
  ["for all intensive purposes", "for all intents and purposes"],
  ["nip it in the butt", "nip it in the bud"],
  ["deep-seeded", "deep-seated"],
  ["case and point", "case in point"],
  ["one in the same", "one and the same"],
  ["wet your appetite", "whet your appetite"],
  ["free reign", "free rein"],
  ["baited breath", "bated breath"],
  ["peak my interest", "pique my interest"],
  ["peaked my interest", "piqued my interest"],
  ["piece of mind", "peace of mind"],
  ["tow the line", "toe the line"],
  ["chock it up", "chalk it up"],
  ["hone in on", "home in on"],
  ["could care less", "couldn't care less"],
  ["self-depreciating", "self-deprecating"],
  ["escape goat", "scapegoat"],
  ["mute point", "moot point"],
  ["beckon call", "beck and call"],
  ["ex patriot", "expatriate"],
];

const PHRASE_RULES: LocalRule[] = PHRASE_TABLE.map(([wrong, right], index) => ({
  id: `eggcorn-${index}`,
  kind: "Eggcorn",
  kindLabel: "Common expression",
  category: "correctness",
  severity: "high",
  pattern: new RegExp(`\\b${wrong.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")}\\b`, "gi"),
  suggest: (m) => matchCase(m[0], right),
  message: ({ suggestion }) => `The usual expression is “${suggestion}.”`,
}));

const RULES: LocalRule[] = [
  ...GRAMMAR_RULES,
  ...CONTRACTION_RULES,
  ...FUSED_RULES,
  ...PHRASE_RULES,
  ...WORDY_RULES,
  FILLER_RULE,
];

export function lintWithLocalRules(text: string): Issue[] {
  if (!text) return [];
  const protectedSpans = protectedRanges(text);
  const issues: Issue[] = [];

  for (const rule of RULES) {
    const pattern = new RegExp(rule.pattern.source, rule.pattern.flags);
    let match = pattern.exec(text);
    while (match) {
      const start = match.index;
      const end = start + match[0].length;
      if (match[0].length > 0 && !isProtected(start, end, protectedSpans)) {
        const rawSuggestion = rule.suggest(match);
        const suggestion = rawSuggestion.replace(/[ \t]+$/g, "");
        const problem = match[0];
        if (rawSuggestion.trim().toLowerCase() !== problem.trim().toLowerCase()) {
          const id = `l:${rule.id}:${start}:${end}:${hash(problem + "→" + suggestion)}`;
          const contextBefore = text.slice(Math.max(0, start - 18), start);
          const contextAfter = text.slice(end, end + 18);
          issues.push({
            id,
            start,
            end,
            problem: tidyProblem(problem),
            kind: rule.kind,
            kindLabel: rule.kindLabel,
            category: rule.category,
            severity: rule.severity,
            message: rule.message({ match, problem: tidyProblem(problem), suggestion: tidyProblem(suggestion) }),
            suggestions: [{ text: suggestion, kind: suggestion === "" ? 1 : 0 } satisfies SuggestionItem],
            source: "local",
            localKey: `${rule.id}|${contextBefore}|${problem.trim().toLowerCase()}|${contextAfter}`,
          });
        }
      }
      if (match[0].length === 0) pattern.lastIndex += 1;
      match = pattern.exec(text);
    }
  }

  return issues;
}

/**
 * Combine Harper's notes with the local phrase and usage rules.
 * When two notes cover the same words, local rules win because they tend to
 * carry a more specific, human-written suggestion.
 */
export function mergeIssues(harperIssues: Issue[], localIssues: Issue[], dismissedLocal: Set<string>): Issue[] {
  const combined = [
    ...localIssues.filter((issue) => !issue.localKey || !dismissedLocal.has(issue.localKey)),
    ...harperIssues,
  ];

  combined.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    if (a.source !== b.source) return a.source === "local" ? -1 : 1;
    const lengthDiff = b.end - b.start - (a.end - a.start);
    if (lengthDiff !== 0) return lengthDiff;
    return a.id.localeCompare(b.id);
  });

  const accepted: Issue[] = [];
  for (const issue of combined) {
    if (issue.end <= issue.start) continue;
    const overlaps = accepted.some((other) => issue.start < other.end && issue.end > other.start);
    if (!overlaps) accepted.push(issue);
  }
  return accepted.sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
}
