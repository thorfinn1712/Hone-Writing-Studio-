import type { RewriteMode } from "./types";
import { getWords } from "./insights";

export interface RewriteModeInfo {
  id: RewriteMode;
  label: string;
  blurb: string;
}

export const REWRITE_MODES: RewriteModeInfo[] = [
  { id: "shorten", label: "Shorten", blurb: "Cut filler and wordy phrases, keep the point." },
  { id: "formal", label: "More formal", blurb: "A polished register for clients and leadership." },
  { id: "casual", label: "More casual", blurb: "Contractions and everyday words for a warmer note." },
  { id: "confident", label: "More confident", blurb: "Drop hedges and intensifiers so the message lands." },
  { id: "simplify", label: "Simplify", blurb: "Plain words, short phrases, easier to follow." },
];

type Replacer = string | ((groups: string[]) => string);
type Rule = [RegExp, Replacer];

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

function applyRules(text: string, rules: Rule[]): string {
  let output = text;
  for (const [pattern, replacement] of rules) {
    const re = new RegExp(pattern.source, pattern.flags);
    output = output.replace(re, (match, ...args) => {
      const groups = args.slice(0, -2) as string[];
      const value = typeof replacement === "function" ? replacement(groups) : replacement;
      return matchCase(match, value);
    });
  }
  return output;
}

/**
 * Remove a leading phrase and consume the first letter of the next word so we
 * can re-capitalize it when the phrase started a sentence.
 */
function removeLead(text: string, patterns: RegExp[]): string {
  let output = text;
  for (const pattern of patterns) {
    const re = new RegExp(pattern.source, pattern.flags);
    output = output.replace(re, (_match, firstLetter: string, offset: number, whole: string) => {
      const before = whole.slice(0, offset);
      const atSentenceStart = /(?:^|[.!?…]["'”’)\]]*\s+|\n[ \t]*)$/.test(before);
      if (atSentenceStart && /[a-z]/.test(firstLetter)) return firstLetter.toUpperCase();
      return firstLetter;
    });
  }
  return output;
}

function tidy(text: string): string {
  return text
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([,.;:!?])/g, "$1")
    .replace(/[ \t]+$/gm, "");
}

const SHORTEN_PHRASES: Rule[] = [
  [/\bI wanted to reach out and\b/gi, "I wanted to"],
  [/\bwanted to reach out and\b/gi, "wanted to"],
  [/\breach out to\b/gi, "contact"],
  [/\bin order to\b/gi, "to"],
  [/\bdue to the fact that\b/gi, "because"],
  [/\bdespite the fact that\b/gi, "although"],
  [/\bin spite of the fact that\b/gi, "although"],
  [/\bin the event that\b/gi, "if"],
  [/\bat this point in time\b/gi, "now"],
  [/\bat the present time\b/gi, "now"],
  [/\bfor the purpose of\b/gi, "for"],
  [/\bin the near future\b/gi, "soon"],
  [/\ba large number of\b/gi, "many"],
  [/\ba small number of\b/gi, "a few"],
  [/\bhas the ability to\b/gi, "can"],
  [/\bhave the ability to\b/gi, "can"],
  [/\bhad the ability to\b/gi, "could"],
  [/\bon a daily basis\b/gi, "daily"],
  [/\bon a weekly basis\b/gi, "weekly"],
  [/\bon a monthly basis\b/gi, "monthly"],
  [/\bon a regular basis\b/gi, "regularly"],
  [/\bwith regard to\b/gi, "about"],
  [/\bin regard to\b/gi, "about"],
  [/\bprior to\b/gi, "before"],
  [/\bsubsequent to\b/gi, "after"],
  [/\bin close proximity to\b/gi, "near"],
  [/\btake into consideration\b/gi, "consider"],
  [/\bmake a decision\b/gi, "decide"],
  [/\bcame to the conclusion that\b/gi, "concluded that"],
  [/\bcame to the conclusion\b/gi, "concluded"],
  [/\bis of the opinion that\b/gi, "believes that"],
  [/\bare of the opinion that\b/gi, "believe that"],
  [/\bit is important to note that\b/gi, "note that"],
  [/\bit should be noted that\b/gi, "note that"],
  [/\bplease be advised that\b/gi, "please note that"],
  [/\bwhether or not\b/gi, "whether"],
  [/\beach and every\b/gi, "every"],
  [/\bfirst and foremost\b/gi, "first"],
  [/\bany and all\b/gi, "all"],
  [/\bevery single\b/gi, "every"],
  [/\breturn back\b/gi, "return"],
  [/\brevert back\b/gi, "revert"],
  [/\brepeat again\b/gi, "repeat"],
  [/\bend result\b/gi, "result"],
  [/\bpast history\b/gi, "history"],
  [/\bfuture plans\b/gi, "plans"],
  [/\bcompletely eliminate\b/gi, "eliminate"],
  [/\babsolutely essential\b/gi, "essential"],
  [/\badvance planning\b/gi, "planning"],
  [/\bjoin together\b/gi, "join"],
  [/\bmerge together\b/gi, "merge"],
  [/\bcollaborate together\b/gi, "collaborate"],
  [/\bbrief summary\b/gi, "summary"],
  [/\bnew innovation\b/gi, "innovation"],
  [/\bunexpected surprise\b/gi, "surprise"],
  [/\bfree gift\b/gi, "gift"],
  [/\badded bonus\b/gi, "bonus"],
  [/\bthe reason why\b/gi, "the reason"],
  [/\bin my personal opinion\b/gi, "in my opinion"],
];

const FILLER_LEADS: RegExp[] = [
  /\b(?:very|really|extremely|incredibly|truly|quite)\s+(?!much\b)([A-Za-z])/gi,
  /\b(?:kind of|sort of|a bit)\s+([A-Za-z])/gi,
  /\b(?:maybe|perhaps|possibly)\s+([A-Za-z])/gi,
  /\bI think\s+(?:that\s+)?([A-Za-z])/gi,
  /\bI believe\s+(?:that\s+)?([A-Za-z])/gi,
  /\bin my opinion,?\s+([A-Za-z])/gi,
];

const CONFIDENT_LEADS: RegExp[] = [
  /\b(?:very|really|extremely|incredibly|truly|quite)\s+(?!much\b)([A-Za-z])/gi,
  /\b(?:kind of|sort of|a bit)\s+([A-Za-z])/gi,
  /\b(?:maybe|perhaps|possibly|hopefully),?\s+([A-Za-z])/gi,
  /\bI think\s+(?:that\s+)?([A-Za-z])/gi,
  /\bI believe\s+(?:that\s+)?([A-Za-z])/gi,
  /\bI feel like\s+([A-Za-z])/gi,
  /\bI would say\s+(?:that\s+)?([A-Za-z])/gi,
  /\bI guess\s+(?:that\s+)?([A-Za-z])/gi,
  /\bI suppose\s+(?:that\s+)?([A-Za-z])/gi,
  /\bin my opinion,?\s+([A-Za-z])/gi,
  /\bit seems to me\s+(?:that\s+)?([A-Za-z])/gi,
  /\bit seems\s+(?:that|like)\s+([A-Za-z])/gi,
  /\bit appears\s+(?:that\s+)?([A-Za-z])/gi,
];

const EXPAND_CONTRACTIONS: Rule[] = [
  [/\b(it|that|there|what)['’]s(\s+been)\b/gi, (g) => `${g[0]} has${g[1]}`],
  [/\bcan['’]t\b/gi, "cannot"],
  [/\bwon['’]t\b/gi, "will not"],
  [/\bshan['’]t\b/gi, "shall not"],
  [/\bdon['’]t\b/gi, "do not"],
  [/\bdoesn['’]t\b/gi, "does not"],
  [/\bdidn['’]t\b/gi, "did not"],
  [/\bisn['’]t\b/gi, "is not"],
  [/\baren['’]t\b/gi, "are not"],
  [/\bwasn['’]t\b/gi, "was not"],
  [/\bweren['’]t\b/gi, "were not"],
  [/\bhaven['’]t\b/gi, "have not"],
  [/\bhasn['’]t\b/gi, "has not"],
  [/\bhadn['’]t\b/gi, "had not"],
  [/\bcouldn['’]t\b/gi, "could not"],
  [/\bwouldn['’]t\b/gi, "would not"],
  [/\bshouldn['’]t\b/gi, "should not"],
  [/\bmustn['’]t\b/gi, "must not"],
  [/\bneedn['’]t\b/gi, "need not"],
  [/\blet['’]s\b/gi, "let us"],
  [/\bI['’]m\b/gi, "I am"],
  [/\bI['’]ve\b/gi, "I have"],
  [/\bI['’]ll\b/gi, "I will"],
  [/\byou['’]re\b/gi, "you are"],
  [/\byou['’]ve\b/gi, "you have"],
  [/\byou['’]ll\b/gi, "you will"],
  [/\bwe['’]re\b/gi, "we are"],
  [/\bwe['’]ve\b/gi, "we have"],
  [/\bwe['’]ll\b/gi, "we will"],
  [/\bthey['’]re\b/gi, "they are"],
  [/\bthey['’]ve\b/gi, "they have"],
  [/\bthey['’]ll\b/gi, "they will"],
  [/\bit['’]s\b/gi, "it is"],
  [/\bthat['’]s\b/gi, "that is"],
  [/\bthere['’]s\b/gi, "there is"],
  [/\bwhat['’]s\b/gi, "what is"],
];

const FORMAL_RULES: Rule[] = [
  [/\bI wanted to reach out and\b/gi, "I am writing to"],
  [/\bwe wanted to reach out and\b/gi, "we are writing to"],
  [/\bI wanted to reach out\b/gi, "I am writing"],
  [/\bwe wanted to reach out\b/gi, "we are writing"],
  [/\bI wanted to\b/gi, "I would like to"],
  [/\bwe wanted to\b/gi, "we would like to"],
  [/\b(I|we)['’]d like to\b/gi, (g) => `${g[0]} would like to`],
  [/\bThanks a lot\b/gi, "Thank you very much"],
  [/\bthanks\b/gi, "thank you"],
  [/\bHi\b/gi, "Dear"],
  [/\bHey\b/gi, "Dear"],
  [/\ba lot of\b/gi, "many"],
  [/\blots of\b/gi, "many"],
  [/\ba lot\b/gi, "a great deal"],
  [/\ba bit\b/gi, "somewhat"],
  [/\bkind of\b/gi, "somewhat"],
  [/\bsort of\b/gi, "somewhat"],
  [/\bmaybe\b/gi, "perhaps"],
  [/\bfolks\b/gi, "colleagues"],
  [/\bguys\b/gi, "colleagues"],
  [/\bawesome\b/gi, "excellent"],
  [/\bhuge\b/gi, "substantial"],
  [/\bget in touch\b/gi, "make contact"],
  [/\bget back to\b/gi, "respond to"],
  [/\bfind out\b/gi, "determine"],
  [/\blook into\b/gi, "investigate"],
  [/\bcome up with\b/gi, "develop"],
  [/\bgo over\b/gi, "review"],
  [/\btalk about\b/gi, "discuss"],
  [/\bdeal with\b/gi, "address"],
  [/\bfigure out\b/gi, "determine"],
  [/\bright away\b/gi, "immediately"],
  [/\breach out to\b/gi, "contact"],
  [/\breach out\b/gi, "make contact"],
  ...EXPAND_CONTRACTIONS,
];

const CASUAL_PHRASES: Rule[] = [
  [/\bThank you for\b/gi, "Thanks for"],
  [/\bthank you\b/gi, "thanks"],
  [/\bDear\b/gi, "Hi"],
  [/\bkindly\b/gi, "please"],
  [/\bat your earliest convenience\b/gi, "when you can"],
  [/\bas soon as possible\b/gi, "as soon as you can"],
  [/\bdo not hesitate to\b/gi, "feel free to"],
  [/\bplease find attached\b/gi, "I've attached"],
  [/\bplease find below\b/gi, "below is"],
  [/\bwith regard to\b/gi, "about"],
  [/\bregarding\b/gi, "about"],
  [/\bprior to\b/gi, "before"],
  [/\bsubsequent to\b/gi, "after"],
  [/\bcommence\b/gi, "start"],
  [/\butilize\b/gi, "use"],
  [/\bassist\b/gi, "help"],
  [/\brequire\b/gi, "need"],
  [/\brequires\b/gi, "needs"],
  [/\brequired\b/gi, "needed"],
  [/\bprovide\b/gi, "give"],
  [/\bprovides\b/gi, "gives"],
  [/\bobtain\b/gi, "get"],
  [/\bpurchase\b/gi, "buy"],
  [/\bapproximately\b/gi, "about"],
  [/\bsufficient\b/gi, "enough"],
  [/\bnumerous\b/gi, "many"],
  [/\badditional\b/gi, "extra"],
  [/\bindividuals\b/gi, "people"],
  [/\bindividual\b/gi, "person"],
  [/\bcurrently\b/gi, "now"],
  [/\bpreviously\b/gi, "before"],
  [/\bsubsequently\b/gi, "later"],
  [/\binitiate\b/gi, "start"],
  [/\bfinalize\b/gi, "finish"],
  [/\bendeavor\b/gi, "try"],
  [/\bascertain\b/gi, "find out"],
  [/\bdemonstrate\b/gi, "show"],
  [/\bindicates\b/gi, "shows"],
  [/\bindicate\b/gi, "show"],
  [/\bdetermine\b/gi, "figure out"],
];

const MAKE_CONTRACTIONS: Rule[] = [
  [/\bdo not\b/gi, "don't"],
  [/\bdoes not\b/gi, "doesn't"],
  [/\bdid not\b/gi, "didn't"],
  [/\bcannot\b/gi, "can't"],
  [/\bcan not\b/gi, "can't"],
  [/\bcould not\b/gi, "couldn't"],
  [/\bwill not\b/gi, "won't"],
  [/\bwould not\b/gi, "wouldn't"],
  [/\bshould not\b/gi, "shouldn't"],
  [/\bis not\b/gi, "isn't"],
  [/\bare not\b/gi, "aren't"],
  [/\bwas not\b/gi, "wasn't"],
  [/\bwere not\b/gi, "weren't"],
  [/\bhave not\b/gi, "haven't"],
  [/\bhas not\b/gi, "hasn't"],
  [/\bhad not\b/gi, "hadn't"],
  [/\byou are\b/gi, "you're"],
  [/\bwe are\b/gi, "we're"],
  [/\bthey are\b/gi, "they're"],
  [/\bit is\b/gi, "it's"],
  [/\bthat is\b/gi, "that's"],
  [/\bthere is\b/gi, "there's"],
  [/\bi am\b/gi, "I'm"],
  [/\bi have\b/gi, "I've"],
  [/\byou have\b/gi, "you've"],
  [/\bwe have\b/gi, "we've"],
  [/\bthey have\b/gi, "they've"],
  [/\bi will\b/gi, "I'll"],
  [/\byou will\b/gi, "you'll"],
  [/\bwe will\b/gi, "we'll"],
  [/\bthey will\b/gi, "they'll"],
];

const CONFIDENT_PHRASES: Rule[] = [
  [/\bI just wanted to\b/gi, "I want to"],
  [/\bwe just wanted to\b/gi, "we want to"],
  [/\bI wanted to reach out and\b/gi, "I want to"],
  [/\bI wanted to\b/gi, "I want to"],
  [/\bwe wanted to\b/gi, "we want to"],
];

const SIMPLE_WORDS: Rule[] = [
  [/\bThank you for\b/gi, "Thanks for"],
  [/\bkindly\b/gi, "please"],
  [/\bat your earliest convenience\b/gi, "when you can"],
  [/\bdo not hesitate to\b/gi, "feel free to"],
  [/\bplease find attached\b/gi, "I've attached"],
  [/\bwith regard to\b/gi, "about"],
  [/\bregarding\b/gi, "about"],
  [/\bprior to\b/gi, "before"],
  [/\bsubsequent to\b/gi, "after"],
  [/\bcommence\b/gi, "start"],
  [/\butilize\b/gi, "use"],
  [/\butilization\b/gi, "use"],
  [/\bfacilitate\b/gi, "help"],
  [/\bendeavor\b/gi, "try"],
  [/\bterminate\b/gi, "end"],
  [/\bascertain\b/gi, "find out"],
  [/\bdemonstrate\b/gi, "show"],
  [/\bsufficient\b/gi, "enough"],
  [/\bnumerous\b/gi, "many"],
  [/\bapproximately\b/gi, "about"],
  [/\badditional\b/gi, "more"],
  [/\bcurrently\b/gi, "now"],
  [/\bsubsequently\b/gi, "later"],
  [/\bpreviously\b/gi, "before"],
  [/\bobtain\b/gi, "get"],
  [/\bpurchase\b/gi, "buy"],
  [/\brequire\b/gi, "need"],
  [/\brequires\b/gi, "needs"],
  [/\brequired\b/gi, "needed"],
  [/\bassist\b/gi, "help"],
  [/\bassists\b/gi, "helps"],
  [/\binitiate\b/gi, "start"],
  [/\bfinalize\b/gi, "finish"],
  [/\bindividuals\b/gi, "people"],
  [/\bindividual\b/gi, "person"],
  [/\bmethodology\b/gi, "method"],
  [/\bcomponent\b/gi, "part"],
  [/\bcomponents\b/gi, "parts"],
  [/\bdetermine\b/gi, "find out"],
  [/\bindicates\b/gi, "shows"],
  [/\bindicate\b/gi, "show"],
  [/\bprovide\b/gi, "give"],
  [/\bprovides\b/gi, "gives"],
  [/\bassistance\b/gi, "help"],
  [/\bmodification\b/gi, "change"],
  [/\bmodifications\b/gi, "changes"],
  [/\bnotification\b/gi, "notice"],
  [/\bnotifications\b/gi, "notices"],
  [/\bhas the ability to\b/gi, "can"],
  [/\bhave the ability to\b/gi, "can"],
  [/\bhas the ability to\b/gi, "can"],
  [/\bmake a decision\b/gi, "decide"],
  [/\btake into consideration\b/gi, "consider"],
];

const STARTER_MAP: Record<string, string> = {
  however: "but",
  therefore: "so",
  furthermore: "also",
  moreover: "also",
  consequently: "so",
  additionally: "also",
  "in addition": "also",
  nevertheless: "still",
};

function simplifyStarters(text: string): string {
  let output = text.replace(
    /(^|[.!?…]["'”’)\]]*\s+|\n[ \t]*)(However|Therefore|Furthermore|Moreover|Consequently|Additionally|In addition|Nevertheless),?\s+/gi,
    (_match, lead: string, word: string) => {
      const replacement = STARTER_MAP[word.toLowerCase()] ?? word.toLowerCase();
      return `${lead}${matchCase(word, replacement)} `;
    },
  );
  output = output.replace(
    /;\s*(however|therefore|furthermore|moreover|consequently|additionally|nevertheless),\s*/gi,
    (_match, word: string) => `; ${STARTER_MAP[word.toLowerCase()] ?? word.toLowerCase()} `,
  );
  return output;
}

export function rewriteText(text: string, mode: RewriteMode): string {
  if (!text.trim()) return text;
  let output = text;

  switch (mode) {
    case "shorten": {
      output = applyRules(output, SHORTEN_PHRASES);
      output = removeLead(output, FILLER_LEADS);
      return tidy(output);
    }
    case "formal": {
      output = applyRules(output, FORMAL_RULES);
      output = removeLead(output, [
        /\b(?:very|really|extremely|incredibly|truly|quite)\s+(?!much\b)([A-Za-z])/gi,
        /\b(?:kind of|sort of|a bit)\s+([A-Za-z])/gi,
      ]);
      return tidy(output);
    }
    case "casual": {
      output = simplifyStarters(output);
      output = applyRules(output, CASUAL_PHRASES);
      output = applyRules(output, MAKE_CONTRACTIONS);
      output = removeLead(output, [/\b(?:very|really|extremely|incredibly)\s+(?!much\b)([A-Za-z])/gi]);
      return tidy(output);
    }
    case "confident": {
      output = applyRules(output, CONFIDENT_PHRASES);
      output = removeLead(output, CONFIDENT_LEADS);
      output = applyRules(output, MAKE_CONTRACTIONS);
      return tidy(output);
    }
    case "simplify": {
      output = simplifyStarters(output);
      output = applyRules(output, SHORTEN_PHRASES);
      output = applyRules(output, SIMPLE_WORDS);
      return tidy(output);
    }
    default:
      return text;
  }
}

export interface DiffToken {
  text: string;
  type: "same" | "added" | "removed";
}

function tokenize(text: string): string[] {
  return text.match(/\S+\s*/g) ?? [];
}

function pushToken(tokens: DiffToken[], text: string, type: DiffToken["type"]): void {
  if (!text) return;
  const last = tokens[tokens.length - 1];
  if (last && last.type === type) last.text += text;
  else tokens.push({ text, type });
}

export function diffWords(before: string, after: string): DiffToken[] {
  const a = tokenize(before);
  const b = tokenize(after);
  const output: DiffToken[] = [];

  const cells = (a.length + 1) * (b.length + 1);
  if (cells > 300_000) {
    let prefix = 0;
    while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) prefix += 1;
    let suffix = 0;
    while (
      suffix < a.length - prefix &&
      suffix < b.length - prefix &&
      a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
    ) {
      suffix += 1;
    }
    for (let i = 0; i < prefix; i += 1) pushToken(output, a[i], "same");
    for (let i = prefix; i < a.length - suffix; i += 1) pushToken(output, a[i], "removed");
    for (let j = prefix; j < b.length - suffix; j += 1) pushToken(output, b[j], "added");
    for (let i = a.length - suffix; i < a.length; i += 1) pushToken(output, a[i], "same");
    return output;
  }

  const dp: Uint32Array[] = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      pushToken(output, a[i], "same");
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      pushToken(output, a[i], "removed");
      i += 1;
    } else {
      pushToken(output, b[j], "added");
      j += 1;
    }
  }
  while (i < a.length) {
    pushToken(output, a[i], "removed");
    i += 1;
  }
  while (j < b.length) {
    pushToken(output, b[j], "added");
    j += 1;
  }
  return output;
}

export function wordDelta(before: string, after: string): number {
  return getWords(after).length - getWords(before).length;
}
