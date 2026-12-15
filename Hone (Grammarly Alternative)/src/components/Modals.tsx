import { useEffect, useState } from "react";
import { BookOpen, Check, Heart, RotateCcw, ShieldCheck, Trash2, X } from "lucide-react";
import type { DialectName, IssueCategory, Settings, WritingGoal } from "../lib/types";
import { AUDIENCES, CATEGORY_META, DIALECTS, INTENTS } from "../lib/types";
import { LogoMark } from "./Logo";

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}

function ModalShell({ title, onClose, children, wide }: ModalShellProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className={`modal${wide ? " is-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

interface SettingsModalProps {
  settings: Settings;
  dictionary: string[];
  storageAvailable: boolean;
  onSettingsChange: (settings: Settings) => void;
  onClose: () => void;
  onClearDictionary: () => void;
  onResetData: () => void;
}

const CATEGORIES: IssueCategory[] = ["correctness", "clarity", "style"];

export function SettingsModal({
  settings,
  dictionary,
  storageAvailable,
  onSettingsChange,
  onClose,
  onClearDictionary,
  onResetData,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <ModalShell title="Settings" onClose={onClose}>
      <section className="settings-section">
        <h3>English dialect</h3>
        <p>Spelling and usage notes follow the dialect you pick.</p>
        <div className="dialect-options" role="radiogroup" aria-label="English dialect">
          {DIALECTS.map((dialect: DialectName) => (
            <button
              key={dialect}
              type="button"
              role="radio"
              aria-checked={settings.dialect === dialect}
              className={`dialect-option${settings.dialect === dialect ? " is-active" : ""}`}
              onClick={() => onSettingsChange({ ...settings, dialect })}
            >
              {dialect}
            </button>
          ))}
        </div>
      </section>

      <section className="settings-section">
        <h3>What Hone checks</h3>
        <p>Turn off a category when you want a lighter touch.</p>
        <div className="toggle-list">
          {CATEGORIES.map((category) => (
            <label key={category} className="toggle-row">
              <span>
                <strong>{CATEGORY_META[category].label}</strong>
                <small>{CATEGORY_META[category].description}</small>
              </span>
              <input
                type="checkbox"
                className="switch-input"
                checked={settings.categories[category]}
                onChange={(event) =>
                  onSettingsChange({
                    ...settings,
                    categories: { ...settings.categories, [category]: event.target.checked },
                  })
                }
              />
              <span className="switch" aria-hidden="true" />
            </label>
          ))}
        </div>
      </section>

      <section className="settings-section">
        <h3>Your dictionary</h3>
        <p>
          {dictionary.length === 0
            ? "Words you add from a spelling note appear here. They are stored only on this device."
            : `${dictionary.length} word${dictionary.length === 1 ? "" : "s"} added on this device: ${dictionary.slice(0, 12).join(", ")}${dictionary.length > 12 ? "…" : ""}`}
        </p>
        {dictionary.length > 0 && (
          <button type="button" className="button-secondary" onClick={onClearDictionary}>
            <Trash2 size={14} /> Clear custom words
          </button>
        )}
      </section>

      <section className="settings-section settings-danger">
        <h3>Local data</h3>
        <p>
          Drafts, settings, and your dictionary live in this browser’s storage
          {storageAvailable ? "" : " (storage is unavailable here, so changes last only for this visit)"}. Clearing
          your browser data removes them permanently.
        </p>
        {confirmReset ? (
          <div className="confirm-row">
            <span>Delete every draft and reset Hone?</span>
            <button type="button" className="button-danger" onClick={onResetData}>
              Yes, reset everything
            </button>
            <button type="button" className="button-ghost" onClick={() => setConfirmReset(false)}>
              Keep my work
            </button>
          </div>
        ) : (
          <button type="button" className="button-secondary danger-text" onClick={() => setConfirmReset(true)}>
            <RotateCcw size={14} /> Reset app data…
          </button>
        )}
      </section>
    </ModalShell>
  );
}

interface AboutModalProps {
  onClose: () => void;
}

export function AboutModal({ onClose }: AboutModalProps) {
  return (
    <ModalShell title="About Hone" onClose={onClose} wide>
      <div className="about-hero">
        <span className="about-mark">
          <LogoMark size={46} />
        </span>
        <div>
          <h3>A calm, private home for your words.</h3>
          <p>
            Hone is an open-source writing studio: a focused editor, an on-device proofreader, tone and readability
            insights, and a careful set of rewrite tools. No account, no subscription, no uploads.
          </p>
        </div>
      </div>

      <div className="about-grid">
        <div className="about-card">
          <ShieldCheck size={19} aria-hidden="true" />
          <h4>Private by design</h4>
          <p>
            Drafts and settings are saved in this browser only. Grammar, spelling, tone, and readability run locally,
            including the Harper WebAssembly engine.
          </p>
        </div>
        <div className="about-card">
          <BookOpen size={19} aria-hidden="true" />
          <h4>Open source</h4>
          <p>
            Hone is released under the MIT License. Its proofreading engine is{" "}
            <a href="https://writewithharper.com" target="_blank" rel="noreferrer">
              Harper
            </a>{" "}
            (Apache-2.0). Read the source, fork it, or run it offline.
          </p>
        </div>
        <div className="about-card">
          <Check size={19} aria-hidden="true" />
          <h4>What Hone is not</h4>
          <p>
            The rewrite tools apply transparent, rules-based edits on your device — not generative AI. They are
            suggestions, so keep your voice and review every change.
          </p>
        </div>
        <div className="about-card">
          <Heart size={19} aria-hidden="true" />
          <h4>What stays here</h4>
          <p>
            No trackers, no analytics, and no external requests to read your writing. Export drafts as Markdown or plain
            text whenever you like.
          </p>
        </div>
      </div>

      <div className="about-shortcuts">
        <h4>Shortcuts</h4>
        <ul>
          <li>
            <kbd>⌘/Ctrl</kbd> + <kbd>Z</kbd> undo inside Hone
          </li>
          <li>
            <kbd>⌘/Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Z</kbd> redo
          </li>
          <li>
            <kbd>Esc</kbd> close the open suggestion or dialog
          </li>
          <li>
            <kbd>Tab</kbd> while a suggestion is open to jump to the nearest note (use the panel list to pick any)
          </li>
        </ul>
      </div>

      <div className="about-foot">
        <span>Hone v1.0 · MIT License</span>
        <a href="https://writewithharper.com" target="_blank" rel="noreferrer">
          Proofreading by Harper
        </a>
      </div>
    </ModalShell>
  );
}

interface DeleteDialogProps {
  draftTitle: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteDialog({ draftTitle, onCancel, onConfirm }: DeleteDialogProps) {
  return (
    <ModalShell title="Delete this draft?" onClose={onCancel}>
      <p className="delete-copy">
        “{draftTitle}” will be removed from this browser. This cannot be undone.
      </p>
      <div className="modal-actions">
        <button type="button" className="button-ghost" onClick={onCancel}>
          Keep draft
        </button>
        <button type="button" className="button-danger" onClick={onConfirm}>
          <Trash2 size={14} /> Delete draft
        </button>
      </div>
    </ModalShell>
  );
}

export interface GoalModalProps {
  goal: WritingGoal;
  onChange: (goal: WritingGoal) => void;
  onClose: () => void;
}

export function GoalModal({ goal, onChange, onClose }: GoalModalProps) {
  return (
    <ModalShell title="Who is this for?" onClose={onClose}>
      <p className="delete-copy">Hone tailors its coaching notes to your audience and purpose. You can change this anytime in Insights.</p>
      <div className="goal-grid">
        <label className="goal-field">
          <span>Audience</span>
          <select value={goal.audience} onChange={(event) => onChange({ ...goal, audience: event.target.value as WritingGoal["audience"] })}>
            {AUDIENCES.map((audience) => (
              <option key={audience.value} value={audience.value}>
                {audience.label}
              </option>
            ))}
          </select>
        </label>
        <label className="goal-field">
          <span>Purpose</span>
          <select value={goal.intent} onChange={(event) => onChange({ ...goal, intent: event.target.value as WritingGoal["intent"] })}>
            {INTENTS.map((intent) => (
              <option key={intent.value} value={intent.value}>
                {intent.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="modal-actions">
        <button type="button" className="button-primary" onClick={onClose}>
          Save goal
        </button>
      </div>
    </ModalShell>
  );
}
