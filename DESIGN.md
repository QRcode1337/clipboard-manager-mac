# Clipboard Manager Design Document

## 1. Overview
A macOS menu bar application that automatically saves everything copied to the system clipboard. It provides a visual history of copied items, allowing the user to search and easily re-copy past items. 

## 2. Tech Stack
*   **Frontend**: React (TypeScript) with Vanilla CSS.
*   **Backend**: Rust (Tauri framework).
*   **Target OS**: macOS (optimized for menu bar experience).

## 3. Core Features
1.  **Clipboard Monitoring**: A background Rust thread that periodically checks the system clipboard for changes and saves new text items to local storage.
2.  **Local Storage**: A simple JSON file or SQLite database to persist clipboard history across app restarts.
3.  **Menu Bar Integration**: 
    *   The app runs in the background and displays a system tray (menu bar) icon.
    *   Clicking the icon toggles a frameless popover window near the menu bar.
4.  **History UI**: 
    *   A list displaying recent clipboard items.
    *   Hover effects and visual feedback.
    *   Clicking an item copies it back to the clipboard and closes the popover.

## 4. Architecture & Implementation Strategy
*   **Tauri Setup**: Initialize a Tauri project with React/TS template. Configure `tauri.conf.json` to hide the dock icon (`"macOSPrivateApi": true` or similar tray config) and run as a tray app.
*   **Rust Backend**: 
    *   Use the `arboard` crate for cross-platform (macOS focused) clipboard access.
    *   Use a dedicated thread with a loop (e.g., polling every 500ms) to read clipboard content. If the content changes, save it to a `history.json` file in the app's local data directory and emit a Tauri event to the frontend.
*   **React Frontend**:
    *   Listen to Tauri events for new clipboard items to update the UI in real-time.
    *   Load the history on mount.
    *   Use Vanilla CSS with CSS variables for theming (light/dark mode compatibility) and modern, clean aesthetics (rounded corners, subtle shadows, consistent padding).

## 5. Visual Aesthetics
*   **Theme**: Adapts to system light/dark mode.
*   **Typography**: System fonts (San Francisco on macOS) for a native feel.
*   **Layout**: A fixed-width popover (e.g., 350px wide, max 500px high). A clean header, maybe a search bar (optional MVP feature), and a scrollable list of clipped items.
*   **Interactivity**: Items highlight on hover. Clicking an item provides a brief visual flash or checkmark before hiding the window.

## 6. Execution Phases
1.  **Setup**: Initialize the Tauri project, configure macOS tray settings, and set up the React structure.
2.  **Backend Logic**: Implement the Rust clipboard listener and file storage logic.
3.  **Frontend Integration**: Build the React UI to display history and handle item clicks.
4.  **Refinement**: Polish Vanilla CSS styling to ensure a premium macOS look and feel.
