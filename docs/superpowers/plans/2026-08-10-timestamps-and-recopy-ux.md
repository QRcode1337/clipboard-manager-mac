# Timestamps + Easier Re-copy UX Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a relative timestamp on every clipboard history item and make re-copying old items fast via search, keyboard navigation, and a window that stays open after copying.

**Architecture:** All changes are in the existing single-file React frontend (`src/App.tsx`, `src/App.css`). No Rust backend changes — the clipboard monitor already emits `clipboard-update` events with the copied text; the frontend already timestamps each item on arrival. This plan adds: a relative-time formatter, a search filter, keyboard navigation (arrows/Enter/Escape) over the filtered list, and removes the auto-close-on-copy behavior in favor of an explicit Escape-to-hide.

**Tech Stack:** React 19 + TypeScript, Vite, Tauri 2 (`@tauri-apps/api`, `@tauri-apps/plugin-clipboard-manager`). No test framework is present in this project — verification is manual (type-check via `tsc` after each change, then a full manual pass at the end using the `run` skill to launch the app).

**Spec:** `docs/superpowers/specs/2026-08-10-timestamps-and-recopy-ux-design.md`

---

### Task 1: Fix Date rehydration on load, add relative timestamp display

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/App.css`

**Context:** `ClipboardItem.timestamp` is typed as `Date`, but `JSON.stringify`/`JSON.parse` round-trips it through `localStorage` as a plain string. The current code never reads `timestamp` for display, so this bug is latent — loading history and then calling any `Date` method on `item.timestamp` would throw. This task fixes the load path to rehydrate a real `Date`, and adds a `formatRelativeTime` helper plus the timestamp subtext in the UI.

- [ ] **Step 1: Fix Date rehydration and add `formatRelativeTime` helper**

In `src/App.tsx`, replace:

```tsx
import { useState, useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import "./App.css";

interface ClipboardItem {
  id: number;
  text: string;
  timestamp: Date;
}

function App() {
  const [items, setItems] = useState<ClipboardItem[]>(() => {
    const saved = localStorage.getItem("clipboard-history");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  });
  const [copiedId, setCopiedId] = useState<number | null>(null);
```

with:

```tsx
import { useState, useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import "./App.css";

interface ClipboardItem {
  id: number;
  text: string;
  timestamp: Date;
}

function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);

  if (diffSec < 60) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  const time = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  if (isYesterday) return `Yesterday, ${time}`;

  const sameYear = date.getFullYear() === now.getFullYear();
  const dateLabel = date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  });

  return `${dateLabel}, ${time}`;
}

function App() {
  const [items, setItems] = useState<ClipboardItem[]>(() => {
    const saved = localStorage.getItem("clipboard-history");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return parsed.map((item: { id: number; text: string; timestamp: string }) => ({
          ...item,
          timestamp: new Date(item.timestamp),
        }));
      } catch (e) {
        return [];
      }
    }
    return [];
  });
  const [copiedId, setCopiedId] = useState<number | null>(null);
```

- [ ] **Step 2: Render the timestamp under each item**

In `src/App.tsx`, replace:

```tsx
          items.map((item) => (
            <div
              key={item.id}
              className={`item ${copiedId === item.id ? "copied" : ""}`}
              onClick={() => handleCopy(item.id, item.text)}
            >
              <div className="item-content">
                {item.text.length > 150
                  ? item.text.substring(0, 150) + "..."
                  : item.text}
              </div>
              {copiedId === item.id && <span className="copy-badge">Copied!</span>}
            </div>
          ))
```

with:

```tsx
          items.map((item) => (
            <div
              key={item.id}
              className={`item ${copiedId === item.id ? "copied" : ""}`}
              title={item.timestamp.toLocaleString()}
              onClick={() => handleCopy(item.id, item.text)}
            >
              <div className="item-main">
                <div className="item-content">
                  {item.text.length > 150
                    ? item.text.substring(0, 150) + "..."
                    : item.text}
                </div>
                <div className="item-timestamp">{formatRelativeTime(item.timestamp)}</div>
              </div>
              {copiedId === item.id && <span className="copy-badge">Copied!</span>}
            </div>
          ))
```

- [ ] **Step 3: Update CSS for the two-line item layout**

In `src/App.css`, replace:

```css
.item {
  padding: 10px 16px;
  margin: 0 8px;
  border-radius: 6px;
  cursor: default;
  transition: background-color 0.15s ease;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
```

with:

```css
.item {
  padding: 12px 16px;
  margin: 0 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.15s ease;
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.item-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
```

Then, in the same file, replace:

```css
.item-content {
  font-size: 13px;
  line-height: 1.4;
  white-space: pre-wrap;
  word-break: break-word;
  opacity: 0.9;
}
```

with:

```css
.item-content {
  font-size: 13px;
  line-height: 1.4;
  white-space: pre-wrap;
  word-break: break-word;
  opacity: 0.9;
}

.item-timestamp {
  font-size: 11px;
  color: #888;
  opacity: 0.8;
}
```

- [ ] **Step 4: Type-check**

Run: `npx tsc -p tsconfig.json`
Expected: no output, exit code 0.

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx src/App.css
git commit -m "Show relative timestamp on each clipboard item, fix Date rehydration from localStorage"
```

---

### Task 2: Raise history cap to 500

**Files:**
- Modify: `src/App.tsx`

- [ ] **Step 1: Change the slice limit**

In `src/App.tsx`, inside the `clipboard-update` listener, replace:

```tsx
        return [
          {
            id: Date.now(),
            text: event.payload,
            timestamp: new Date(),
          },
          ...prev,
        ].slice(0, 100); // keep last 100 items
```

with:

```tsx
        return [
          {
            id: Date.now(),
            text: event.payload,
            timestamp: new Date(),
          },
          ...prev,
        ].slice(0, 500); // keep last 500 items
```

- [ ] **Step 2: Type-check**

Run: `npx tsc -p tsconfig.json`
Expected: no output, exit code 0.

- [ ] **Step 3: Commit**

```bash
git add src/App.tsx
git commit -m "Raise clipboard history cap from 100 to 500 items"
```

---

### Task 3: Add search bar and filtering

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/App.css`

- [ ] **Step 1: Add `query` state and `filteredItems` derived list**

In `src/App.tsx`, replace:

```tsx
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    localStorage.setItem("clipboard-history", JSON.stringify(items));
  }, [items]);
```

with:

```tsx
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    localStorage.setItem("clipboard-history", JSON.stringify(items));
  }, [items]);
```

- [ ] **Step 2: Compute `filteredItems` and add the search input + swap the list to use it**

In `src/App.tsx`, replace:

```tsx
  const handleCopy = async (id: number, text: string) => {
```

with:

```tsx
  const filteredItems = items.filter((item) =>
    item.text.toLowerCase().includes(query.toLowerCase())
  );

  const handleCopy = async (id: number, text: string) => {
```

Then replace the render block:

```tsx
  return (
    <div className="container">
      <header className="header">
        <h1>Clipboard History</h1>
      </header>
      <div className="list">
        {items.length === 0 ? (
          <div className="empty-state">Nothing copied yet</div>
        ) : (
          items.map((item) => (
```

with:

```tsx
  return (
    <div className="container">
      <header className="header">
        <h1>Clipboard History</h1>
      </header>
      <input
        className="search-input"
        type="text"
        placeholder="Search clipboard history…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="list">
        {filteredItems.length === 0 ? (
          <div className="empty-state">
            {items.length === 0 ? "Nothing copied yet" : "No matches"}
          </div>
        ) : (
          filteredItems.map((item) => (
```

- [ ] **Step 3: Style the search input**

In `src/App.css`, replace:

```css
.header h1 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: #888;
}
```

with:

```css
.header h1 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: #888;
}

.search-input {
  margin: 8px 16px 0;
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid var(--item-border);
  background: transparent;
  color: var(--text-color);
  font-size: 13px;
  font-family: inherit;
  outline: none;
  flex-shrink: 0;
}

.search-input:focus {
  border-color: var(--accent);
}
```

- [ ] **Step 4: Type-check**

Run: `npx tsc -p tsconfig.json`
Expected: no output, exit code 0.

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx src/App.css
git commit -m "Add search bar to filter clipboard history"
```

---

### Task 4: Stop closing the window on copy

**Files:**
- Modify: `src/App.tsx`

**Context:** Currently `handleCopy` dynamically imports `getCurrentWindow` and hides the window after every copy, so copying more than one old item requires reopening the popover each time. This task removes that call; Task 5 adds an explicit Escape-to-hide.

- [ ] **Step 1: Remove the hide call from `handleCopy`**

In `src/App.tsx`, replace:

```tsx
  const handleCopy = async (id: number, text: string) => {
    try {
      await writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
      
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      getCurrentWindow().hide();
    } catch (e) {
      console.error("Failed to copy", e);
    }
  };
```

with:

```tsx
  const handleCopy = async (id: number, text: string) => {
    try {
      await writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch (e) {
      console.error("Failed to copy", e);
    }
  };
```

- [ ] **Step 2: Type-check**

Run: `npx tsc -p tsconfig.json`
Expected: no output, exit code 0.

- [ ] **Step 3: Commit**

```bash
git add src/App.tsx
git commit -m "Keep popover open after copying so multiple items can be re-copied in a row"
```

---

### Task 5: Keyboard navigation (Arrow keys, Enter, Escape) and click-to-select

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/App.css`

**Context:** Adds a `selectedIndex` over the filtered list, arrow-key/Enter navigation that works regardless of which element has focus, auto-scroll of the selected row into view, and Escape to hide the window (replacing the auto-close removed in Task 4).

- [ ] **Step 1: Add static `getCurrentWindow` import**

In `src/App.tsx`, replace:

```tsx
import { useState, useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import "./App.css";
```

with:

```tsx
import { useState, useEffect, useRef } from "react";
import { listen } from "@tauri-apps/api/event";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { getCurrentWindow } from "@tauri-apps/api/window";
import "./App.css";
```

- [ ] **Step 2: Add `selectedIndex` state and a ref map for scroll-into-view**

In `src/App.tsx`, replace:

```tsx
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    localStorage.setItem("clipboard-history", JSON.stringify(items));
  }, [items]);
```

with:

```tsx
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const itemRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  useEffect(() => {
    localStorage.setItem("clipboard-history", JSON.stringify(items));
  }, [items]);
```

- [ ] **Step 3: Reset selection on filter change, scroll selection into view, and add the keydown listener**

In `src/App.tsx`, replace:

```tsx
  const filteredItems = items.filter((item) =>
    item.text.toLowerCase().includes(query.toLowerCase())
  );

  const handleCopy = async (id: number, text: string) => {
    try {
      await writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch (e) {
      console.error("Failed to copy", e);
    }
  };
```

with:

```tsx
  const filteredItems = items.filter((item) =>
    item.text.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    const selected = filteredItems[selectedIndex];
    if (selected) {
      itemRefs.current.get(selected.id)?.scrollIntoView({ block: "nearest" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIndex]);

  const handleCopy = async (id: number, text: string) => {
    try {
      await writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch (e) {
      console.error("Failed to copy", e);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, filteredItems.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === "Enter") {
        const item = filteredItems[selectedIndex];
        if (item) {
          handleCopy(item.id, item.text);
        }
      } else if (e.key === "Escape") {
        getCurrentWindow().hide();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [filteredItems, selectedIndex]);
```

- [ ] **Step 4: Wire up the ref callback, `selected` class, and click-to-select in the item list**

In `src/App.tsx`, replace:

```tsx
          filteredItems.map((item) => (
            <div
              key={item.id}
              className={`item ${copiedId === item.id ? "copied" : ""}`}
              title={item.timestamp.toLocaleString()}
              onClick={() => handleCopy(item.id, item.text)}
            >
```

with:

```tsx
          filteredItems.map((item, index) => (
            <div
              key={item.id}
              ref={(el) => {
                if (el) itemRefs.current.set(item.id, el);
                else itemRefs.current.delete(item.id);
              }}
              className={`item ${copiedId === item.id ? "copied" : ""} ${
                index === selectedIndex ? "selected" : ""
              }`}
              title={item.timestamp.toLocaleString()}
              onClick={() => {
                setSelectedIndex(index);
                handleCopy(item.id, item.text);
              }}
            >
```

- [ ] **Step 5: Add the `.selected` visual state**

In `src/App.css`, replace:

```css
.item:hover {
  background-color: var(--item-bg-hover);
}
```

with:

```css
.item:hover {
  background-color: var(--item-bg-hover);
}

.item.selected {
  background-color: var(--item-bg-hover);
  box-shadow: inset 3px 0 0 var(--accent);
}
```

- [ ] **Step 6: Type-check**

Run: `npx tsc -p tsconfig.json`
Expected: no output, exit code 0.

- [ ] **Step 7: Commit**

```bash
git add src/App.tsx src/App.css
git commit -m "Add keyboard navigation (arrows/Enter/Escape) and selected-row highlight"
```

---

### Task 6: Final manual verification

**Files:** none (verification only)

- [ ] **Step 1: Launch the app**

Use the `run` skill to launch the app (or run `npx tauri dev` directly from the project root if the skill is unavailable).

- [ ] **Step 2: Verify timestamps**

Copy a short text snippet (⌘C on any selected text). Confirm the new item shows "Just now" under it, and hovering the row shows the full date/time in a tooltip.

- [ ] **Step 3: Verify search**

Copy 3-4 distinct snippets. Type a substring of one into the search box at the top. Confirm only matching items remain, and non-matches disappear as you type.

- [ ] **Step 4: Verify keyboard navigation**

With the search box focused (or not), press Arrow Down/Up. Confirm a row highlights and the highlight moves; confirm the list auto-scrolls if the selected row is off-screen. Press Enter. Confirm the highlighted item's text is copied (paste somewhere to check) and the checkmark "Copied!" flash appears.

- [ ] **Step 5: Verify the window stays open**

After copying via Enter or a click, confirm the popover window does **not** close. Copy a second, different item without reopening the window. Confirm that works too.

- [ ] **Step 6: Verify Escape closes the window**

Press Escape. Confirm the popover hides.

- [ ] **Step 7: Verify the cap**

Not required to copy 500 items by hand — instead open the browser devtools console (if available in the Tauri webview) or inspect `localStorage.getItem("clipboard-history")` after a few copies to confirm entries are well-formed JSON with `id`, `text`, and `timestamp` fields, and that the list still renders correctly on app restart (close and relaunch, confirm history persists with correct relative timestamps, not "Invalid Date").

- [ ] **Step 8: Fix anything broken**

If any check fails, fix the issue in the relevant task's file(s), re-run `npx tsc -p tsconfig.json`, and commit the fix with a message describing what was wrong (e.g., `git commit -m "Fix: Escape key not hiding window when search input focused"`).
