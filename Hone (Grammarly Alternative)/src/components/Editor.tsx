import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BookOpenCheck, Check, Info, Sparkles, X } from "lucide-react";
import type { Issue, IssueCategory, SelectionRange } from "../lib/types";
import { CATEGORY_META } from "../lib/types";

interface EditorProps {
  title: string;
  content: string;
  issues: Issue[];
  activeIssueId: string | null;
  selection: SelectionRange;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onTitleChange: (value: string) => void;
  onContentChange: (value: string) => void;
  onActiveIssueChange: (id: string | null) => void;
  onSelectionChange: (selection: SelectionRange) => void;
  onApplyFix: (issue: Issue, suggestionIndex: number) => void;
  onDismissLocal: (issue: Issue) => void;
  onAddToDictionary: (issue: Issue) => void;
}

interface PopoverPosition {
  left: number;
  top: number;
  placement: "below" | "above";
}

const CATEGORY_ORDER: IssueCategory[] = ["correctness", "clarity", "style"];
const MAX_MIRROR_SEGMENTS = 240;

function categoryTone(issue: Issue): string {
  return issue.source === "local" && issue.kindLabel === "Filler" ? "clarity" : issue.category;
}

export function Editor({
  title,
  content,
  issues,
  activeIssueId,
  selection,
  textareaRef,
  onTitleChange,
  onContentChange,
  onActiveIssueChange,
  onSelectionChange,
  onApplyFix,
  onDismissLocal,
  onAddToDictionary,
}: EditorProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const activeSpanRef = useRef<HTMLSpanElement | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const [popover, setPopover] = useState<PopoverPosition | null>(null);

  const activeIssue = issues.find((issue) => issue.id === activeIssueId) ?? null;
  const counts: Record<IssueCategory, number> = { correctness: 0, clarity: 0, style: 0 };
  for (const issue of issues) counts[categoryTone(issue) === "style" ? "style" : categoryTone(issue) === "clarity" ? "clarity" : "correctness"] += 1;
  const hasText = content.trim().length > 0;

  const syncScroll = useCallback(() => {
    const textarea = textareaRef.current;
    const mirror = mirrorRef.current;
    if (!textarea || !mirror) return;
    mirror.scrollTop = textarea.scrollTop;
    mirror.scrollLeft = textarea.scrollLeft;
  }, [textareaRef]);

  useEffect(() => {
    if (activeIssueId && !issues.some((issue) => issue.id === activeIssueId)) {
      onActiveIssueChange(null);
    }
  }, [activeIssueId, issues, onActiveIssueChange]);

  const measurePopover = useCallback(() => {
    const card = cardRef.current;
    const span = activeSpanRef.current;
    if (!card || !span || !activeIssue) {
      setPopover(null);
      return;
    }
    const cardRect = card.getBoundingClientRect();
    const spanRect = span.getBoundingClientRect();
    const popoverWidth = 340;
    const popoverHeight = popoverRef.current?.offsetHeight ?? 168;
    const left = Math.max(12, Math.min(spanRect.left - cardRect.left - 12, cardRect.width - popoverWidth - 14));
    const belowTop = spanRect.bottom - cardRect.top + 12;
    const aboveTop = spanRect.top - cardRect.top - popoverHeight - 12;
    const canFitBelow = belowTop + popoverHeight < cardRect.height - 8;
    const placement: "below" | "above" = canFitBelow || aboveTop < 8 ? "below" : "above";
    setPopover({ left, top: placement === "below" ? belowTop : Math.max(8, aboveTop), placement });
  }, [activeIssue]);

  useLayoutEffect(() => {
    measurePopover();
    const frame = window.requestAnimationFrame(measurePopover);
    return () => window.cancelAnimationFrame(frame);
  }, [measurePopover, content, title, activeIssue?.id]);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const observer = new ResizeObserver(() => measurePopover());
    observer.observe(card);
    resizeObserverRef.current = observer;
    window.addEventListener("resize", measurePopover);
    return () => {
      observer.disconnect();
      resizeObserverRef.current = null;
      window.removeEventListener("resize", measurePopover);
    };
  }, [measurePopover]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && activeIssueId) {
        event.stopPropagation();
        onActiveIssueChange(null);
        textareaRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [activeIssueId, onActiveIssueChange, textareaRef]);

  const handleSelect = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart ?? 0;
    const end = textarea.selectionEnd ?? 0;
    onSelectionChange({ start: Math.min(start, end), end: Math.max(start, end) });
    if (activeIssueId) {
      const issue = issues.find((item) => item.id === activeIssueId);
      if (issue && (end <= issue.start || start >= issue.end)) onActiveIssueChange(null);
    }
  };

  const handleBackdropClick = () => {
    textareaRef.current?.focus();
  };

  const segments: React.ReactNode[] = [];
  if (issues.length <= MAX_MIRROR_SEGMENTS) {
    let cursor = 0;
    for (const issue of issues) {
      if (issue.start > cursor) segments.push(content.slice(cursor, issue.start));
      const isActive = issue.id === activeIssueId;
      const overlapsSelection = selection.end > selection.start && issue.start < selection.end && issue.end > selection.start;
      segments.push(
        <mark
          key={issue.id}
          ref={isActive ? activeSpanRef : undefined}
          className={`issue-mark tone-${categoryTone(issue)}${isActive ? " is-active" : ""}${overlapsSelection ? " is-under-selection" : ""}`}
          data-issue-id={issue.id}
        >
          {content.slice(issue.start, issue.end)}
        </mark>,
      );
      cursor = issue.end;
    }
    if (cursor < content.length) segments.push(content.slice(cursor));
  } else {
    segments.push(content);
  }

  const statusCopy = !hasText
    ? "Start writing and Hone will underline anything worth a second look."
    : issues.length === 0
      ? "No notes — this draft reads cleanly."
      : `${issues.length} note${issues.length === 1 ? "" : "s"} underlined. Click one for a closer look.`;

  return (
    <div className="editor-column">
      <div className="editor-card" ref={cardRef}>
        <div className="editor-heading">
          <input
            className="title-input"
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            placeholder="Untitled draft"
            aria-label="Draft title"
            spellCheck={false}
            maxLength={140}
          />
          <span className="format-chip" aria-hidden="true">
            <BookOpenCheck size={13} />
            Plain text
          </span>
        </div>

        <div
          className="editor-stage"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) handleBackdropClick();
          }}
        >
          <div className="editor-surface">
            <div className="editor-mirror" ref={mirrorRef} aria-hidden="true">
              {segments}
              {content.endsWith("\n") || content.length === 0 ? "\u200b\n" : null}
            </div>
            <textarea
              ref={textareaRef}
              className="editor-textarea"
              value={content}
              onChange={(event) => onContentChange(event.target.value)}
              onSelect={handleSelect}
              onKeyUp={handleSelect}
              onClick={handleSelect}
              onScroll={syncScroll}
              placeholder="Start with the sentence you would say out loud…"
              aria-label="Draft content"
              aria-describedby="editor-status"
              spellCheck={false}
              autoCapitalize="sentences"
              autoCorrect="off"
            />
          </div>
        </div>

        {activeIssue && popover && (
          <div
            ref={popoverRef}
            className={`fix-popover placement-${popover.placement}`}
            style={{ left: popover.left, top: popover.top }}
            role="dialog"
            aria-label={`Note on ${activeIssue.problem}`}
          >
            <div className="fix-popover-head">
              <span className={`tone-dot tone-${categoryTone(activeIssue)}`} aria-hidden="true" />
              <span className="fix-kind">{activeIssue.kindLabel}</span>
              <span className="fix-problem">“{activeIssue.problem}”</span>
              <button
                type="button"
                className="fix-close"
                onClick={() => {
                  onActiveIssueChange(null);
                  textareaRef.current?.focus();
                }}
                aria-label="Close suggestion"
              >
                <X size={14} />
              </button>
            </div>
            <p className="fix-message">{activeIssue.message}</p>
            <div className="fix-actions">
              {activeIssue.suggestions.slice(0, 3).map((suggestion, index) => (
                <button
                  key={`${suggestion.kind}:${suggestion.text}:${index}`}
                  type="button"
                  className={`fix-suggestion${index === 0 ? " is-primary" : ""}`}
                  onClick={() => onApplyFix(activeIssue, index)}
                >
                  {suggestion.kind === 1 || suggestion.text === "" ? (
                    <span className="fix-remove">Remove</span>
                  ) : (
                    <span>{suggestion.text}</span>
                  )}
                </button>
              ))}
            </div>
            <div className="fix-foot">
              {activeIssue.source === "harper" && activeIssue.kind === "Spelling" && (
                <button
                  type="button"
                  className="fix-link"
                  onClick={() => onAddToDictionary(activeIssue)}
                  title="Teach the proofreader this word on this device"
                >
                  Add “{activeIssue.problem}” to dictionary
                </button>
              )}
              {activeIssue.source === "local" && (
                <button type="button" className="fix-link" onClick={() => onDismissLocal(activeIssue)}>
                  Don’t flag this phrase again
                </button>
              )}
              {activeIssue.source === "harper" && activeIssue.kind !== "Spelling" && (
                <span className="fix-hint">
                  <Info size={12} aria-hidden="true" /> Runs on this device
                </span>
              )}
            </div>
          </div>
        )}

        {activeIssue && !popover && (
          <div className="fix-fallback" role="status">
            <Sparkles size={14} aria-hidden="true" />
            <span>{activeIssue.message}</span>
            <button type="button" onClick={() => onApplyFix(activeIssue, 0)} disabled={activeIssue.suggestions.length === 0}>
              {activeIssue.suggestions[0]?.kind === 1 ? "Remove" : activeIssue.suggestions[0]?.text ?? "No fix"}
            </button>
          </div>
        )}
      </div>

      <div className="editor-status" id="editor-status" role="status" aria-live="polite">
        <span className="status-message">
          {hasText && issues.length === 0 && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
          {statusCopy}
        </span>
        <span className="status-legend" aria-label="Notes by category">
          {CATEGORY_ORDER.map((category) => (
            <span key={category} className={`legend-item${counts[category] === 0 ? " is-zero" : ""}`}>
              <span className={`tone-dot tone-${category}`} aria-hidden="true" />
              {CATEGORY_META[category].plural}
              <b>{counts[category]}</b>
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}
