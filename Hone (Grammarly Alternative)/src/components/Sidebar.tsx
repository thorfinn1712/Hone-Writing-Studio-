import { FileText, Plus, Search, ShieldCheck, Trash2, X } from "lucide-react";
import { draftTitle, previewText, relativeTime } from "../lib/format";
import type { Draft } from "../lib/types";
import { Brand } from "./Logo";

interface SidebarProps {
  drafts: Draft[];
  activeId: string;
  query: string;
  open: boolean;
  onQueryChange: (value: string) => void;
  onSelect: (id: string) => void;
  onNew: () => void;
  onRequestDelete: (draft: Draft) => void;
  onClose: () => void;
  onAbout: () => void;
}

export function Sidebar({
  drafts,
  activeId,
  query,
  open,
  onQueryChange,
  onSelect,
  onNew,
  onRequestDelete,
  onClose,
  onAbout,
}: SidebarProps) {
  const sorted = [...drafts].sort((a, b) => b.updatedAt - a.updatedAt);
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = normalizedQuery
    ? sorted.filter((draft) => {
        const haystack = `${draft.title} ${draft.content}`.toLowerCase();
        return haystack.includes(normalizedQuery);
      })
    : sorted;

  return (
    <aside className={`sidebar${open ? " is-open" : ""}`} aria-label="Drafts">
      <div className="sidebar-top">
        <Brand />
        <button className="sidebar-close icon-button" onClick={onClose} aria-label="Close drafts menu" type="button">
          <X size={18} />
        </button>
      </div>

      <button className="new-draft-button" onClick={onNew} type="button">
        <span className="new-draft-icon">
          <Plus size={17} strokeWidth={2.4} />
        </span>
        <span>New draft</span>
      </button>

      {drafts.length >= 3 && (
        <label className="sidebar-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search drafts"
            aria-label="Search drafts"
          />
        </label>
      )}

      <div className="sidebar-section-head">
        <span>Drafts</span>
        <span className="sidebar-count">{normalizedQuery ? `${filtered.length} of ${drafts.length}` : drafts.length}</span>
      </div>

      <nav className="draft-list" aria-label="Saved drafts">
        {filtered.length === 0 ? (
          <div className="draft-empty">
            <FileText size={18} />
            <p>No draft matches “{query.trim()}”.</p>
            <button type="button" onClick={() => onQueryChange("")}>
              Clear search
            </button>
          </div>
        ) : (
          filtered.map((draft) => {
            const active = draft.id === activeId;
            const title = draftTitle(draft.title);
            return (
              <div key={draft.id} className={`draft-item${active ? " is-active" : ""}`}>
                <button
                  type="button"
                  className="draft-main"
                  onClick={() => onSelect(draft.id)}
                  aria-current={active ? "true" : undefined}
                  title={title}
                >
                  <span className="draft-title-row">
                    <span className="draft-title">{title}</span>
                  </span>
                  <span className="draft-preview">{previewText(draft.content)}</span>
                  <span className="draft-time">{relativeTime(draft.updatedAt)}</span>
                </button>
                <button
                  type="button"
                  className="draft-delete"
                  onClick={() => onRequestDelete(draft)}
                  aria-label={`Delete draft: ${title}`}
                  title="Delete draft"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })
        )}
      </nav>

      <div className="sidebar-spacer" />

      <div className="privacy-card">
        <div className="privacy-card-icon">
          <ShieldCheck size={17} />
        </div>
        <div>
          <strong>Private by default</strong>
          <p>Your words stay in this browser. No account, no uploads, no tracking.</p>
        </div>
      </div>

      <div className="sidebar-footer">
        <button type="button" onClick={onAbout}>
          About Hone
        </button>
        <span aria-hidden="true">·</span>
        <span>MIT licensed</span>
      </div>
    </aside>
  );
}
