# Timestamps + Easier Re-copy UX — Design

## 1. Problem

The clipboard manager already polls the system clipboard (Rust backend, `src-tauri/src/lib.rs`) and stores every copied text item — with a `timestamp` — in the frontend's React state and `localStorage` (`src/App.tsx`). Two gaps remain:

1. The captured timestamp is never shown in the UI.
2. Re-copying an older item is clunky: no search, no keyboard navigation, unclear click targets, and the window closes immediately after every copy — forcing a reopen for each additional item.

## 2. Scope

Frontend-only. Changes land in `src/App.tsx` and `src/App.css`. No changes to the Rust backend (`src-tauri/src/lib.rs`) — clipboard monitoring and event emission already work as-is. The history cap moves from 100 to 500 items in `localStorage`.

Out of scope: rich/image clipboard content, SQLite storage (per `DESIGN.md` section 4, still JSON/localStorage-based for now), multi-window support, cloud sync.

## 3. Design

### 3.1 Timestamp display

Add a `formatRelativeTime(date: Date): string` helper:
- `< 60s` → "Just now"
- `< 60m` → "Xm ago"
- `< 24h` → "Xh ago"
- Yesterday (calendar day) → "Yesterday, H:MM AM/PM"
- Older → "Mon D, H:MM AM/PM" (add year if not current year)

Rendered as a small subtext line under each item's content. The full absolute timestamp (`date.toLocaleString()`) is set as the row's `title` attribute for a native hover tooltip.

### 3.2 Search bar

A fixed `<input type="text">` between the header and the list, bound to new `query` state. Filtering is a pure derived value: `items.filter(i => i.text.toLowerCase().includes(query.toLowerCase()))`, computed inline (no memoization needed at ≤500 items). Placeholder text: "Search clipboard history…". Changing `query` resets `selectedIndex` to `0`.

### 3.3 Copy behavior (stays open)

`handleCopy` calls `writeText`, sets `copiedId` (existing checkmark-flash pattern, timeout unchanged), but **no longer calls `getCurrentWindow().hide()`**. The window instead hides only on:
- `Escape` keydown, or
- (existing, unchanged) losing focus / tray icon toggle — no change needed there, already handled outside `App.tsx`.

### 3.4 Keyboard navigation

New `selectedIndex: number` state, indexing into the *filtered* list.

A single `keydown` listener (attached at the document level via `useEffect`, so it works whether focus is in the search input or the list):
- `ArrowDown` → `selectedIndex = min(selectedIndex + 1, filtered.length - 1)`, prevent default (avoid scrolling the input/page).
- `ArrowUp` → `selectedIndex = max(selectedIndex - 1, 0)`, prevent default.
- `Enter` → if `filtered[selectedIndex]` exists, invoke the same copy path as a click (`handleCopy`).
- `Escape` → hide the window.

The selected row also scrolls into view (`scrollIntoView({ block: 'nearest' })`) when `selectedIndex` changes, so keyboard nav works over a long filtered list without the selection going off-screen.

Mouse hover does **not** fight with keyboard selection: hovering a row does not change `selectedIndex`; clicking a row copies it directly (independent of keyboard state) and also updates `selectedIndex` to that row's index, so keyboard nav can resume from wherever the mouse last interacted.

### 3.5 Visual polish

- `.item.selected` — new class, accent-colored left border or background tint (distinct from `.item.copied`'s solid accent fill, so a keyboard-selected-but-not-yet-copied row reads differently from a just-copied one).
- Slightly increased row padding for a larger, clearer click target.
- New `.item-timestamp` subtext style: smaller font, muted color, sits under `.item-content`.
- New `.search-input` style consistent with the existing blurred/rounded popover aesthetic (matches `--item-border`, `--bg-color` variables already in `App.css`).

### 3.6 Data flow (unchanged, one constant change)

Rust `clipboard-update` event → `listen()` prepends to `items` state → `useEffect` persists to `localStorage`. Only change: `.slice(0, 100)` → `.slice(0, 500)` in the event handler.

### 3.7 Error handling

Unchanged from current behavior: `writeText` failures are caught and logged (`console.error`); malformed `localStorage` JSON falls back to `[]` on load.

## 4. Testing

Manual verification (no existing test suite in this project):
1. Launch the app (via the `run` skill), copy several distinct text snippets with delays between them.
2. Confirm each item shows a relative timestamp that updates appropriately, and hovering shows the full date/time.
3. Type into the search box, confirm the list filters live and `selectedIndex` resets to the top match.
4. Use Arrow Up/Down to move selection through the filtered list, confirm the row is visibly highlighted and scrolls into view.
5. Press Enter, confirm the highlighted item is copied to the clipboard, the checkmark flash appears, and the window stays open.
6. Click a different row directly, confirm it copies and the window stays open.
7. Press Escape, confirm the window hides.
8. Copy 500+ items over time (or manually seed `localStorage`) and confirm the list caps at 500 and stays responsive.
