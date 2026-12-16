import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileDown,
  FileText,
  LoaderCircle,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  Redo2,
  Settings as SettingsIcon,
  Sun,
  Undo2,
  Upload,
} from "lucide-react";
import { draftTitle } from "../lib/format";

interface TopBarProps {
  title: string;
  saveState: "saved" | "saving";
  canUndo: boolean;
  canRedo: boolean;
  focusMode: boolean;
  theme: "light" | "dark";
  onOpenSidebar: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onExport: (kind: "md" | "txt" | "copy") => void;
  onImportFile: (file: File) => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onToggleFocus: () => void;
}

export function TopBar({
  title,
  saveState,
  canUndo,
  canRedo,
  focusMode,
  theme,
  onOpenSidebar,
  onUndo,
  onRedo,
  onExport,
  onImportFile,
  onToggleTheme,
  onOpenSettings,
  onToggleFocus,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const runExport = (kind: "md" | "txt" | "copy") => {
    setMenuOpen(false);
    onExport(kind);
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="icon-button topbar-menu"
          onClick={onOpenSidebar}
          aria-label="Open drafts menu"
        >
          <Menu size={19} />
        </button>
        <nav className="breadcrumb" aria-label="Current draft">
          <span className="crumb-root">Drafts</span>
          <ChevronRight size={13} aria-hidden="true" />
          <span className="crumb-current">{draftTitle(title)}</span>
        </nav>
      </div>

      <div className="topbar-right">
        <span className={`save-status${saveState === "saving" ? " is-saving" : ""}`} title="Drafts are stored in this browser">
          {saveState === "saving" ? (
            <LoaderCircle size={14} className="spin" aria-hidden="true" />
          ) : (
            <Check size={14} strokeWidth={2.5} aria-hidden="true" />
          )}
          <span className="save-label">{saveState === "saving" ? "Saving…" : "Saved locally"}</span>
        </span>

        <div className="topbar-actions">
          <button
            type="button"
            className="icon-button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo (Ctrl or ⌘ Z)"
          >
            <Undo2 size={17} />
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo (Ctrl or ⌘ Shift Z)"
          >
            <Redo2 size={17} />
          </button>

          <span className="topbar-divider" aria-hidden="true" />

          <div className="export-wrap" ref={menuRef}>
            <button
              type="button"
              className="icon-button export-trigger"
              onClick={() => setMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Export or import"
              title="Export or import"
            >
              <FileDown size={17} />
              <ChevronDown size={12} className="export-chevron" aria-hidden="true" />
            </button>
            {menuOpen && (
              <div className="export-menu" role="menu" aria-label="Export and import">
                <p className="export-menu-label">Export draft</p>
                <button type="button" role="menuitem" onClick={() => runExport("md")}>
                  <FileText size={15} />
                  <span>
                    Markdown <small>.md</small>
                  </span>
                </button>
                <button type="button" role="menuitem" onClick={() => runExport("txt")}>
                  <FileDown size={15} />
                  <span>
                    Plain text <small>.txt</small>
                  </span>
                </button>
                <button type="button" role="menuitem" onClick={() => runExport("copy")}>
                  <Copy size={15} />
                  <span>Copy full draft</span>
                </button>
                <div className="export-menu-sep" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    fileRef.current?.click();
                  }}
                >
                  <Upload size={15} />
                  <span>
                    Import file <small>.txt or .md</small>
                  </span>
                </button>
              </div>
            )}
            <input
              ref={fileRef}
              type="file"
              className="visually-hidden"
              accept=".txt,.md,.markdown,text/plain,text/markdown"
              tabIndex={-1}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onImportFile(file);
                event.target.value = "";
              }}
            />
          </div>

          <button
            type="button"
            className="icon-button"
            onClick={onToggleTheme}
            aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
            title={theme === "light" ? "Dark theme" : "Light theme"}
          >
            {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
          </button>
          <button
            type="button"
            className="icon-button focus-toggle"
            onClick={onToggleFocus}
            aria-label={focusMode ? "Exit focus mode" : "Enter focus mode"}
            aria-pressed={focusMode}
            title={focusMode ? "Exit focus mode" : "Focus mode"}
          >
            {focusMode ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
          <button type="button" className="icon-button" onClick={onOpenSettings} aria-label="Settings" title="Settings">
            <SettingsIcon size={17} />
          </button>
        </div>
      </div>
    </header>
  );
}
