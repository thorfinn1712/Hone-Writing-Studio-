import { useState } from "react";
import { ArrowDownRight, Check, ClipboardCopy, CornerDownRight, Lightbulb, Sparkles } from "lucide-react";
import { REWRITE_MODES, diffWords, rewriteText, wordDelta, type DiffToken } from "../lib/rewrite";
import type { RewriteMode } from "../lib/types";
import { getWords } from "../lib/insights";

interface RewritePanelProps {
  content: string;
  selection: { start: number; end: number };
  mode: RewriteMode;
  onModeChange: (mode: RewriteMode) => void;
  onReplaceSelection: (text: string) => void;
  onInsertBelow: (text: string) => void;
  onCopy: (text: string) => void;
  onToast: (message: string) => void;
}

export function RewritePanel({
  content,
  selection,
  mode,
  onModeChange,
  onReplaceSelection,
  onInsertBelow,
  onCopy,
  onToast,
}: RewritePanelProps) {
  const [showDiff, setShowDiff] = useState(true);
  const selectedText = content.slice(selection.start, selection.end);
  const hasSelection = selectedText.trim().length >= 3;
  const scope = hasSelection ? "Selection" : "Whole draft";
  const input = hasSelection ? selectedText : content;
  const modeInfo = REWRITE_MODES.find((item) => item.id === mode) ?? REWRITE_MODES[0];

  return (
    <div className="rewrite-panel">
      <div className="rewrite-scroll">
        <div className="rewrite-intro">
          <p className="eyebrow">Refine</p>
          <h3>{modeInfo.label}</h3>
          <p>{modeInfo.blurb}</p>
        </div>

        <div className="rewrite-modes" role="group" aria-label="Rewrite style">
          {REWRITE_MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`mode-chip${item.id === mode ? " is-active" : ""}`}
              onClick={() => onModeChange(item.id)}
              aria-pressed={item.id === mode}
              title={item.blurb}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="rewrite-scope">
          <CornerDownRight size={14} aria-hidden="true" />
          <span>
            Rewriting <strong>{scope.toLowerCase()}</strong>
            {hasSelection ? ` · ${getWords(input).length} words` : ""}
          </span>
        </div>

        {input.trim().length === 0 ? (
          <div className="rewrite-empty">
            <span className="empty-seal">
              <Sparkles size={19} aria-hidden="true" />
            </span>
            <h4>Nothing to rewrite yet</h4>
            <p>Write a sentence, or highlight a passage in the draft to rework just that part.</p>
          </div>
        ) : (
          <RewriteResult
            key={`${mode}:${scope}:${input}`}
            mode={mode}
            input={input}
            showDiff={showDiff}
            onToggleDiff={() => setShowDiff((value) => !value)}
            onReplaceSelection={onReplaceSelection}
            onInsertBelow={onInsertBelow}
            onCopy={onCopy}
            onToast={onToast}
            hasSelection={hasSelection}
          />
        )}
      </div>
    </div>
  );
}

interface RewriteResultProps {
  mode: RewriteMode;
  input: string;
  showDiff: boolean;
  hasSelection: boolean;
  onToggleDiff: () => void;
  onReplaceSelection: (text: string) => void;
  onInsertBelow: (text: string) => void;
  onCopy: (text: string) => void;
  onToast: (message: string) => void;
}

function RewriteResult({
  mode,
  input,
  showDiff,
  hasSelection,
  onToggleDiff,
  onReplaceSelection,
  onInsertBelow,
  onCopy,
  onToast,
}: RewriteResultProps) {
  const output = rewriteText(input, mode);
  const tokens: DiffToken[] = diffWords(input, output);
  const changed = tokens.some((token) => token.type !== "same");
  const delta = wordDelta(input, output);
  const beforeWords = getWords(input).length;
  const afterWords = getWords(output).length;

  const handleReplace = () => {
    if (!changed) {
      onToast("Nothing changed — the draft already fits this style.");
      return;
    }
    onReplaceSelection(output);
  };

  return (
    <>
      <div className="rewrite-stats">
        <span className="stat-pill">{beforeWords} words before</span>
        <ArrowDownRight size={13} aria-hidden="true" className="stat-arrow" />
        <span className="stat-pill is-after">{afterWords} after</span>
        {delta !== 0 && (
          <span className="stat-delta">
            {delta > 0 ? "+" : ""}
            {delta} word{Math.abs(delta) === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {!changed && (
        <div className="rewrite-nochange">
          <Lightbulb size={15} aria-hidden="true" />
          <p>
            This passage already fits <strong>{modeInfoLabel(mode)}</strong>. Try another style, or keep it as it is.
          </p>
        </div>
      )}

      <div className="rewrite-preview">
        <div className="rewrite-preview-head">
          <span>Suggested version</span>
          {changed && (
            <button type="button" className="text-toggle" onClick={onToggleDiff} aria-pressed={showDiff}>
              {showDiff ? "Read clean" : "Show changes"}
            </button>
          )}
        </div>
        <div className="rewrite-output" tabIndex={0} aria-label="Rewritten text">
          {showDiff
            ? tokens.map((token, index) =>
                token.type === "same" ? (
                  <span key={index}>{token.text}</span>
                ) : token.type === "added" ? (
                  <ins key={index}>{token.text}</ins>
                ) : (
                  <del key={index}>{token.text}</del>
                ),
              )
            : output}
        </div>
        {showDiff && (
          <div className="diff-legend">
            <span>
              <ins>Added or reworded</ins>
            </span>
            <span>
              <del>Removed</del>
            </span>
          </div>
        )}
      </div>

      <div className="rewrite-actions">
        <button
          type="button"
          className="button-primary wide"
          onClick={handleReplace}
          disabled={!changed}
          title="Replace the text in the draft (the change can be undone)"
        >
          <Check size={16} /> {hasSelection ? "Replace selection" : "Use this version"}
        </button>
        <div className="rewrite-actions-row">
          <button
            type="button"
            className="button-secondary"
            disabled={!changed}
            onClick={() => onInsertBelow(`${output}\n\n`)}
            title="Keep the original and add the rewrite below it"
          >
            <ArrowDownRight size={15} /> Insert below
          </button>
          <button
            type="button"
            className="button-secondary"
            disabled={!changed}
            onClick={() => {
              onCopy(output);
              onToast("Rewritten text copied");
            }}
          >
            <ClipboardCopy size={15} /> Copy
          </button>
        </div>
        <p className="rewrite-footnote">
          Range-based rewrite: your words stay yours, and every change can be undone.
        </p>
      </div>
    </>
  );
}

function modeInfoLabel(mode: RewriteMode): string {
  return REWRITE_MODES.find((item) => item.id === mode)?.label.toLowerCase() ?? mode;
}
