import { Check, CheckCheck, ChevronDown, Info, LoaderCircle, RefreshCw, ShieldCheck } from "lucide-react";
import type { EngineState } from "../hooks/useHarper";
import type { Issue, IssueCategory } from "../lib/types";
import { CATEGORY_META } from "../lib/types";

interface ReviewPanelProps {
  issues: Issue[];
  activeIssueId: string | null;
  categories: Record<IssueCategory, boolean>;
  engineState: EngineState;
  engineError: string | null;
  dismissedCount: number;
  onRetry: () => void;
  onSelectIssue: (issue: Issue) => void;
  onApplyFix: (issue: Issue, suggestionIndex: number) => void;
  onApplyAllSafe: () => void;
  onRestoreDismissed: () => void;
}

const ORDER: IssueCategory[] = ["correctness", "clarity", "style"];

export function ReviewPanel({
  issues,
  activeIssueId,
  categories,
  engineState,
  engineError,
  dismissedCount,
  onRetry,
  onSelectIssue,
  onApplyFix,
  onApplyAllSafe,
  onRestoreDismissed,
}: ReviewPanelProps) {
  const grouped = ORDER.map((category) => ({
    category,
    items: issues.filter((issue) => {
      const bucket: IssueCategory =
        issue.source === "local" && issue.kindLabel === "Filler" ? "clarity" : issue.category;
      return bucket === category;
    }),
  })).filter((group) => group.items.length > 0 && categories[group.category]);

  const singleFixCount = issues.filter((issue) => issue.suggestions.length === 1).length;

  if (engineState === "loading") {
    return (
      <div className="panel-state">
        <LoaderCircle size={22} className="spin" aria-hidden="true" />
        <h3>Warming up the proofreader</h3>
        <p>Loading the offline grammar engine (about 8 MB, cached by your browser after the first visit).</p>
      </div>
    );
  }

  if (engineState === "error") {
    return (
      <div className="panel-state is-error">
        <Info size={22} aria-hidden="true" />
        <h3>The grammar engine did not load</h3>
        <p>
          Hone’s phrase, tone, and readability checks still work. Reload the engine to bring back spelling and grammar
          notes.
        </p>
        {engineError && <code className="error-detail">{engineError}</code>}
        <button type="button" className="button-secondary" onClick={onRetry}>
          <RefreshCw size={14} /> Try again
        </button>
      </div>
    );
  }

  return (
    <div className="review-panel">
      <div className="panel-summary">
        <div>
          <p className="eyebrow">Proofreading</p>
          <h3>
            {issues.length === 0
              ? "Nothing to flag"
              : `${issues.length} note${issues.length === 1 ? "" : "s"} to review`}
          </h3>
        </div>
        {issues.length > 0 && singleFixCount > 0 && (
          <button type="button" className="button-primary small" onClick={onApplyAllSafe} title="Apply every note that has one clear fix">
            <CheckCheck size={15} /> Fix {singleFixCount} clear {singleFixCount === 1 ? "note" : "notes"}
          </button>
        )}
      </div>

      <div className="review-scroll">
        {issues.length === 0 && (
          <div className="empty-notes">
            <span className="empty-seal">
              <Check size={20} strokeWidth={2.4} aria-hidden="true" />
            </span>
            <h3>{categories.correctness ? "This draft is clean" : "Correctness checks are off"}</h3>
            <p>
              {categories.correctness
                ? "Spelling, grammar, punctuation, wordiness, and flat phrases all look good. New notes appear as you type."
                : "Turn Correctness back on in Settings to check spelling and grammar."}
            </p>
          </div>
        )}

        {grouped.map((group) => (
          <section key={group.category} className="note-group" aria-label={`${CATEGORY_META[group.category].label} notes`}>
            <div className="note-group-head">
              <span className={`tone-dot tone-${group.category}`} aria-hidden="true" />
              <span>{CATEGORY_META[group.category].label}</span>
              <span className="note-group-count">{group.items.length}</span>
            </div>
            <div className="note-list">
              {group.items.map((issue) => {
                const active = issue.id === activeIssueId;
                const primary = issue.suggestions[0];
                return (
                  <article key={issue.id} className={`note-card${active ? " is-active" : ""}`}>
                    <button
                      type="button"
                      className="note-card-main"
                      onClick={() => onSelectIssue(issue)}
                      aria-expanded={active}
                    >
                      <span className="note-card-top">
                        <span className="note-kind">{issue.kindLabel}</span>
                        <span className={`note-chip tone-${group.category}`}>{issue.problem}</span>
                      </span>
                      <span className="note-message">{issue.message}</span>
                      <ChevronDown size={15} className="note-chevron" aria-hidden="true" />
                    </button>
                    {active && (
                      <div className="note-card-actions">
                        {issue.suggestions.length === 0 ? (
                          <p className="note-no-fix">No automatic fix for this one. Edit the underlined words in the draft.</p>
                        ) : (
                          issue.suggestions.slice(0, 3).map((suggestion, index) => (
                            <button
                              key={`${suggestion.kind}:${suggestion.text}:${index}`}
                              type="button"
                              className={`fix-suggestion${index === 0 ? " is-primary" : ""}`}
                              onClick={() => onApplyFix(issue, index)}
                            >
                              {suggestion.kind === 1 || suggestion.text === "" ? (
                                <span className="fix-remove">Remove</span>
                              ) : (
                                <span>{suggestion.text}</span>
                              )}
                            </button>
                          ))
                        )}
                        {active && primary && issue.suggestions.length > 1 && (
                          <span className="note-apply-hint">First option is Hone’s top pick</span>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        ))}

        {dismissedCount > 0 && (
          <button type="button" className="restore-dismissed" onClick={onRestoreDismissed}>
            <RefreshCw size={13} /> Restore {dismissedCount} dismissed phrase{dismissedCount === 1 ? "" : "s"}
          </button>
        )}
      </div>

      <footer className="panel-footnote">
        <ShieldCheck size={14} aria-hidden="true" />
        <span>Checked on this device. Nothing leaves your browser.</span>
      </footer>
    </div>
  );
}
