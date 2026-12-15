import type { WritingGoal } from "./types";

export interface SentenceInfo {
  index: number;
  text: string;
  words: number;
}

export interface ToneResult {
  confidence: number;
  warmth: number;
  formality: number;
  tags: string[];
  summary: string;
  signals: {
    hedges: number;
    contractions: number;
    passiveSentences: number;
  };
}

export interface ReadabilityResult {
  ease: number;
  grade: number;
  label: string;
  note: string;
}

export interface WritingAnalysis {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  readingTime: number;
  avgSentence: number;
  sentenceList: SentenceInfo[];
  longSentences: SentenceInfo[];
  longest: SentenceInfo | null;
  firstSentenceWords: number;
  passiveSentences: number;
  readability: ReadabilityResult;
  tone: ToneResult | null;
}

const WORD_PATTERN = /[A-Za-z0-9]+(?:['’\-][A-Za-z0-9]+)*/g;

export function getWords(text: string): string[] {
  return text.match(WORD_PATTERN) ?? [];
}

function splitSentences(text: string): string[] {
  const result: string[] = [];
  const paragraphs = text.split(/\n\s*\n+/);
  for (const paragraph of paragraphs) {
    const clean = paragraph.replace(/\s+/g, " ").trim();
    if (!clean) continue;
    const matches =
      clean.match(/[^.!?…]+(?:[.!?…]+["'”’)\]]*|$)/g)?.map((part) => part.trim()).filter(Boolean) ?? [];
    if (matches.length === 0) {
      result.push(clean);
    } else {
      result.push(...matches);
    }
  }
  return result.filter((sentence) => /[A-Za-z0-9]/.test(sentence));
}

function countSyllables(rawWord: string): number {
  let word = rawWord.toLowerCase().replace(/[^a-z]/g, "");
  if (!word) return 0;
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const groups = word.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function countMatches(text: string, pattern: RegExp): number {
  const re = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`);
  return (text.match(re) ?? []).length;
}

function readabilityFor(words: number, sentences: number, syllableCount: number): ReadabilityResult {
  if (words === 0 || sentences === 0) {
    return { ease: 0, grade: 0, label: "No text yet", note: "Write a sentence to see how it reads." };
  }
  const rawEase = 206.835 - 1.015 * (words / sentences) - 84.6 * (syllableCount / words);
  const ease = clamp(rawEase, 0, 100);
  const rawGrade = 0.39 * (words / sentences) + 11.8 * (syllableCount / words) - 15.59;
  const grade = clamp(rawGrade, 1, 18);

  let label = "Plain English";
  let note = "Comfortable for most adult readers.";
  if (ease >= 80) {
    label = "Very easy";
    note = "Effortless to scan — ideal for quick notes.";
  } else if (ease >= 68) {
    label = "Easy";
    note = "Breezy and accessible for almost any audience.";
  } else if (ease >= 58) {
    label = "Plain English";
    note = "Comfortable for most adult readers.";
  } else if (ease >= 45) {
    label = "Fairly dense";
    note = "Some sentences may need a second pass.";
  } else if (ease >= 30) {
    label = "Difficult";
    note = "Shorten sentences or swap in simpler words.";
  } else {
    label = "Very dense";
    note = "Readers will likely have to work to follow this.";
  }

  return { ease, grade, label, note };
}

function toneFor(text: string, sentences: number, words: number, passiveSentences: number): ToneResult {
  const lower = text.toLowerCase();
  const contractions = countMatches(text, /\b[A-Za-z]+['’](?:t|s|re|ve|ll|d|m)\b/g);
  const hedgePattern =
    /\b(?:maybe|perhaps|possibly|probably|might|could|i think|i believe|i guess|kind of|sort of|somewhat|hopefully|try to|not sure|a bit|we should maybe|just)\b/g;
  const hedges = Math.min(10, countMatches(lower, hedgePattern));
  const confidentMarkers = Math.min(
    8,
    countMatches(
      lower,
      /\b(?:will|must|clearly|definitely|certainly|absolutely|without doubt|i know|confident|ready|committed|decision)\b/g,
    ),
  );

  const warmMarkers = Math.min(
    10,
    countMatches(
      lower,
      /\b(?:thanks|thank you|appreciate|glad|happy|love|welcome|please|kind|help|helping|together|team|hope|care|excited|proud|look forward|well done|great work|enjoy|friendly)\b/g,
    ),
  );
  const coolMarkers = Math.min(
    8,
    countMatches(lower, /\b(?:must|failure|failed|immediately|wrong|impossible|never|bad|complaint|fails|cannot|refuse|unacceptable)\b/g),
  );

  const formalMarkers = Math.min(
    10,
    countMatches(
      lower,
      /\b(?:therefore|however|furthermore|moreover|regarding|pursuant|hereby|sincerely|kindly|please find|in accordance|consequently|additionally|commence|utilize|assist|request|provide|herein|thereof)\b/g,
    ),
  );
  const informalMarkers = Math.min(
    12,
    countMatches(lower, /\b(?:hi|hey|thanks|cool|stuff|things|got|okay|really|a lot|kind of|guys|awesome|huge|wanna|gonna|btw)\b/g),
  );
  const longWordRatio = words > 0 ? getWords(text).filter((word) => word.replace(/[^A-Za-z]/g, "").length >= 9).length / words : 0;

  const greetingBonus = /^\s*(?:hi|hello|hey|dear)\b/i.test(text) ? 4 : 0;
  const signoffBonus = /\b(?:best|thanks|regards|warmly|sincerely|cheers)[,!]?\s*$/i.test(text.trim()) ? 3 : 0;

  const confidence = clamp(64 + confidentMarkers * 3 - hedges * 7, 8, 96);
  const warmth = clamp(50 + warmMarkers * 4 - coolMarkers * 5 + greetingBonus + signoffBonus, 5, 96);
  const formality = clamp(
    47 + formalMarkers * 5 - informalMarkers * 3 - Math.min(contractions, 7) * 3 + longWordRatio * 26,
    8,
    96,
  );

  const confidenceLabel = confidence >= 68 ? "Confident" : confidence >= 52 ? "Measured" : "Tentative";
  const warmthLabel = warmth >= 72 ? "Warm" : warmth >= 48 ? "Friendly" : "Direct";
  const formalityLabel = formality >= 70 ? "Formal" : formality >= 45 ? "Balanced" : "Conversational";

  const positive =
    countMatches(lower, /\b(?:good|great|better|best|success|successful|win|wins|progress|happy|glad|excited|proud|thanks|appreciate|love|opportunity|improve|improved|ready|safe|clear)\b/g);
  const negative =
    countMatches(lower, /\b(?:bad|worse|worst|fail|failed|failure|problem|problems|complaint|issue|issues|bug|blocked|difficult|hard|wrong|risk|concern|concerns|angry|sorry|lost|lose)\b/g);

  const tags: string[] = [confidenceLabel, warmthLabel, formalityLabel];
  if (positive >= negative + 2 && positive >= 2) tags.push("Positive");
  else if (negative >= positive + 3 && negative >= 3) tags.push("Critical");

  const summary =
    sentences === 0
      ? ""
      : `Reads as ${confidenceLabel.toLowerCase()} and ${warmthLabel.toLowerCase()}, in a ${formalityLabel.toLowerCase()} register.`;

  return {
    confidence,
    warmth,
    formality,
    tags: tags.slice(0, 4),
    summary,
    signals: {
      hedges,
      contractions,
      passiveSentences,
    },
  };
}

const PASSIVE_PATTERN =
  /\b(?:am|is|are|was|were|be|been|being)\s+(?:\w+ly\s+)?([a-z]+(?:ed|en))\b/i;

export function analyzeWriting(text: string): WritingAnalysis {
  const words = getWords(text);
  const wordCount = words.length;
  const sentenceTexts = splitSentences(text);
  const sentenceList: SentenceInfo[] = sentenceTexts.map((sentence, index) => ({
    index,
    text: sentence,
    words: getWords(sentence).length,
  }));
  const sentences = sentenceList.length;
  const paragraphs = text
    .trim()
    .split(/\n\s*\n+/)
    .filter((block) => getWords(block).length > 0).length;
  const syllableCount = words.reduce((total, word) => total + countSyllables(word), 0);
  const totalSentenceWords = sentenceList.reduce((total, sentence) => total + sentence.words, 0);
  const avgSentence = sentences > 0 ? totalSentenceWords / sentences : 0;
  const longSentences = sentenceList.filter((sentence) => sentence.words >= 26);
  const longest = sentenceList.reduce<SentenceInfo | null>(
    (best, sentence) => (!best || sentence.words > best.words ? sentence : best),
    null,
  );
  const passiveSentences = sentenceList.filter((sentence) => PASSIVE_PATTERN.test(sentence.text)).length;
  const readability = readabilityFor(wordCount, sentences, syllableCount);
  const tone = wordCount > 0 ? toneFor(text, sentences, wordCount, passiveSentences) : null;

  return {
    words: wordCount,
    characters: text.length,
    charactersNoSpaces: text.replace(/\s/g, "").length,
    sentences,
    paragraphs,
    readingTime: wordCount === 0 ? 0 : Math.max(1, Math.ceil(wordCount / 230)),
    avgSentence,
    sentenceList,
    longSentences,
    longest,
    firstSentenceWords: sentenceList[0]?.words ?? 0,
    passiveSentences,
    readability,
    tone,
  };
}

export function scoreWriting(issuesCount: number, words: number, correctnessCount: number): number {
  if (words === 0) return 0;
  const weighted = issuesCount + correctnessCount * 0.35;
  const penalty = Math.min(72, (weighted / Math.max(words, 40)) * 100 * 4.2);
  return clamp(100 - penalty, 24, 100);
}

export function scoreLabel(score: number, hasText: boolean): string {
  if (!hasText) return "Waiting for words";
  if (score >= 92) return "Sharp draft";
  if (score >= 80) return "Solid draft";
  if (score >= 65) return "One more pass";
  return "Worth a polish";
}

export function goalCoach(analysis: WritingAnalysis, text: string, goal: WritingGoal): string[] {
  if (analysis.words === 0) return [];
  const tips: string[] = [];
  const add = (tip: string) => {
    if (!tips.includes(tip) && tips.length < 4) tips.push(tip);
  };
  const lower = text.toLowerCase();
  const { audience, intent } = goal;

  if (audience === "executive") {
    if (analysis.firstSentenceWords > 22) {
      add("Lead with the headline: your first sentence runs long for a busy reader.");
    } else if (analysis.avgSentence > 20) {
      add("Trim the average sentence below 20 words so a skim stays easy.");
    } else {
      add("The opening is quick to scan, which suits a busy reader.");
    }
  } else if (audience === "client") {
    if (!/\b(?:please|let me know|reply|call|schedule|confirm|send|approve|sign|review)\b/i.test(lower)) {
      add("Give the client one obvious next step, such as a reply, call, or approval.");
    } else {
      add("The next step is easy to spot. Keep the tone collaborative.");
    }
  } else if (audience === "academic") {
    if (!/\b(?:because|therefore|evidence|research|study|suggests|indicates|however|although|whereas)\b/i.test(lower)) {
      add("Make your reasoning visible with a because, however, or therefore.");
    } else {
      add("The logical links are showing. Define any specialist term a new reader might not know.");
    }
  } else if (audience === "casual") {
    if (analysis.tone && analysis.tone.formality > 65) {
      add("Loosen the register a little: a few contractions or shorter sentences will sound more human.");
    }
  } else if (analysis.readability.ease < 55) {
    add("Reading ease is on the dense side. Swap in plainer words where you can.");
  }

  if (intent === "request") {
    const hasDeadline = /\b(?:by|before|until|due|deadline|tomorrow|today|monday|tuesday|wednesday|thursday|friday)\b/i.test(lower);
    if (!hasDeadline) add("Add a date or time so the ask has a clear edge.");
    if (!/\b(?:please|can you|could you|would you|need|ask|confirm|send|review|approve|share)\b/i.test(lower)) {
      add("Say plainly what you want the reader to do.");
    }
  } else if (intent === "persuade") {
    if (!/\b(?:because|so that|which means|benefit|save|gain|improve|reduce|risk|opportunity|result|helps)\b/i.test(lower)) {
      add("Make the benefit explicit: say what changes if the reader agrees.");
    }
  } else if (intent === "explain") {
    if (analysis.longSentences.length > 0) {
      add("Break up the longest sentence so each idea gets room to land.");
    }
    if (analysis.passiveSentences > Math.max(1, Math.floor(analysis.sentences * 0.25))) {
      add("Name who does what. Several sentences lean on passive constructions.");
    }
  } else if (intent === "inform") {
    if (analysis.firstSentenceWords > 22) {
      add("Put the news itself in the first sentence, not the wind-up.");
    }
    if (analysis.passiveSentences > 2) {
      add("Use more active verbs so the update feels direct.");
    }
  } else if (intent === "celebrate") {
    if (analysis.tone && analysis.tone.warmth < 58) {
      add("Warm it up with a specific thank-you or a line about why the win matters.");
    }
    if (!/\b(?:thank|thanks|proud|congratulations|congrats|celebrate|appreciate|kudos|well done)\b/i.test(lower)) {
      add("Name what people did well. Specific praise lands harder than a general cheer.");
    }
  }

  if (analysis.tone && analysis.tone.signals.hedges >= 2 && tips.length < 4) {
    add("Trim a few hedges (maybe, just, I think) to sound more certain.");
  }
  if (analysis.longSentences.length > 0 && tips.length < 4) {
    add(
      `${analysis.longSentences.length} sentence${analysis.longSentences.length === 1 ? " runs" : "s run"} past 26 words. Consider splitting the longest.`,
    );
  }
  if (analysis.tone && analysis.tone.formality < 30 && audience !== "casual" && audience !== "client" && tips.length < 4) {
    add("The register is very casual for this audience; a little extra polish may help.");
  }
  if (tips.length === 0) {
    add("Read it once aloud. If you run out of breath, a sentence needs a comma or a split.");
    add("The structure fits the goal. Keep the opening and closing tight.");
  }
  return tips.slice(0, 3);
}
