import { BookOpen, Compass, Gauge, SpellCheck, Target } from "lucide-react";
import type { WritingAnalysis } from "../lib/insights";
import { goalCoach, scoreLabel } from "../lib/insights";
import type { Audience, Intent, WritingGoal } from "../lib/types";
import { AUDIENCES, INTENTS } from "../lib/types";

interface InsightsPanelProps {
  text: string;
  analysis: WritingAnalysis;
  goal: WritingGoal;
  score: number;
  issueCount: number;
  correctnessCount: number;
  onGoalChange: (goal: WritingGoal) => void;
}

const INTENT_BLURB: Record<Intent, string> = {
  inform: "Share news clearly and quickly.",
  persuade: "Make the benefit impossible to miss.",
  request: "Ask for one specific action by a date.",
  explain: "Untangle an idea step by step.",
  celebrate: "Recognise people with warmth and specifics.",
};

const AUDIENCE_BLURB: Record<Audience, string> = {
  general: "Clear to anyone opening it cold.",
  executive: "Headline first, detail second.",
  client: "Helpful, collaborative, and easy to act on.",
  academic: "Reasoning on show, terms defined.",
  casual: "Relaxed and direct, like a note to a peer.",
};

export function InsightsPanel({
  text,
  analysis,
  goal,
  score,
  issueCount,
  correctnessCount,
  onGoalChange,
}: InsightsPanelProps) {
  const hasText = analysis.words > 0;
  const tone = analysis.tone;
  const tips = goalCoach(analysis, text, goal);
  const gaugeAngle = Math.min(360, Math.max(0, analysis.readability.ease * 3.6));

  return (
    <div className="insights-panel">
      <div className="insights-scroll">
        <section className="metric-block">
          <div className="section-title">
            <Gauge size={15} aria-hidden="true" />
            <h3>Draft health</h3>
          </div>
          <div className="score-row">
            <div className="score-ring" style={{ ["--score-angle" as string]: `${score * 3.6}deg` }} aria-hidden="true">
              <div>
                <strong>{hasText ? score : "—"}</strong>
                <span>{hasText ? "/ 100" : ""}</span>
              </div>
            </div>
            <div className="score-copy">
              <h4>{scoreLabel(score, hasText)}</h4>
              <p>
                {hasText
                  ? `${issueCount} open note${issueCount === 1 ? "" : "s"}, ${correctnessCount} about correctness.`
                  : "Start writing to see a health score for this draft."}
              </p>
            </div>
          </div>
        </section>

        <section className="metric-block">
          <div className="section-title">
            <BookOpen size={15} aria-hidden="true" />
            <h3>Readability</h3>
            <span className="section-note">Flesch reading ease</span>
          </div>
          <div className="readability-row">
            <div className="readability-figure">
              <strong>{hasText ? analysis.readability.ease : "—"}</strong>
              <span>{hasText ? analysis.readability.label : "No text yet"}</span>
            </div>
            <div className="readability-meter" aria-hidden="true">
              <div className="meter-track">
                <span className="meter-fill" style={{ width: `${hasText ? gaugeAngle / 3.6 : 0}%` }} />
              </div>
              <div className="meter-scale">
                <span>Dense</span>
                <span>Plain</span>
                <span>Easy</span>
              </div>
            </div>
          </div>
          <p className="metric-note">
            {hasText
              ? `${analysis.readability.note} Grade ${analysis.readability.grade}. ${analysis.longSentences.length} long sentence${analysis.longSentences.length === 1 ? "" : "s"} (26+ words).`
              : "Readability appears once a sentence is written."}
          </p>
        </section>

        <section className="metric-block">
          <div className="section-title">
            <Compass size={15} aria-hidden="true" />
            <h3>Tone</h3>
          </div>
          {tone ? (
            <>
              <div className="tone-bars">
                <ToneBar label="Confidence" value={tone.confidence} />
                <ToneBar label="Warmth" value={tone.warmth} />
                <ToneBar label="Formality" value={tone.formality} />
              </div>
              <div className="tone-tags">
                {tone.tags.map((tag) => (
                  <span key={tag} className="tone-tag">
                    {tag}
                  </span>
                ))}
              </div>
              <p className="metric-note">{tone.summary}</p>
            </>
          ) : (
            <p className="metric-note">Tone is measured from hedges, contractions, warmth words, and register.</p>
          )}
        </section>

        <section className="metric-block">
          <div className="section-title">
            <Target size={15} aria-hidden="true" />
            <h3>Write for</h3>
          </div>
          <div className="goal-grid">
            <label className="goal-field">
              <span>Audience</span>
              <select
                value={goal.audience}
                onChange={(event) => onGoalChange({ ...goal, audience: event.target.value as Audience })}
              >
                {AUDIENCES.map((audience) => (
                  <option key={audience.value} value={audience.value}>
                    {audience.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="goal-field">
              <span>Purpose</span>
              <select
                value={goal.intent}
                onChange={(event) => onGoalChange({ ...goal, intent: event.target.value as Intent })}
              >
                {INTENTS.map((intent) => (
                  <option key={intent.value} value={intent.value}>
                    {intent.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="goal-blurb">
            {AUDIENCE_BLURB[goal.audience]} {INTENT_BLURB[goal.intent]}
          </p>
          <div className="coach-card">
            <div className="coach-head">
              <SpellCheck size={15} aria-hidden="true" />
              <strong>Coach for this goal</strong>
            </div>
            {hasText ? (
              <ul>
                {tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            ) : (
              <p>Write a few sentences and Hone will suggest what to watch for.</p>
            )}
          </div>
        </section>

        <section className="metric-block">
          <div className="section-title">
            <BookOpen size={15} aria-hidden="true" />
            <h3>Sentences</h3>
            {analysis.sentences > 0 && <span className="section-note">Longest first</span>}
          </div>
          {analysis.sentences === 0 ? (
            <p className="metric-note">No sentences yet.</p>
          ) : (
            <ol className="sentence-list">
              {[...analysis.sentenceList]
                .sort((a, b) => b.words - a.words)
                .slice(0, 6)
                .map((sentence, index) => (
                  <li key={sentence.index} className={sentence.words >= 26 ? "is-long" : undefined}>
                    <span className="sentence-rank">{index + 1}</span>
                    <span className="sentence-text">{sentence.text}</span>
                    <span className="sentence-words">{sentence.words}w</span>
                  </li>
                ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}

function ToneBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="tone-bar">
      <div className="tone-bar-head">
        <span>{label}</span>
        <b>{value}</b>
      </div>
      <div className="meter-track">
        <span className="meter-fill tone-fill" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
