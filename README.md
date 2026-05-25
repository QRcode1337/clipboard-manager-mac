# Mac Clipboard Manager 📋✨

A beautiful, lightweight, and blazingly fast clipboard manager for macOS built with **Tauri**, **React**, and **Rust**. 

It runs discreetly in your menu bar, automatically saving everything you copy, and allows you to access your clipboard history with a single click.

## Features

- **Menu Bar Native**: Runs entirely in the macOS menu bar (no dock icon).
- **Auto-Saving**: Continuously monitors and saves your clipboard history in the background.
- **Blazing Fast**: Powered by Rust, ensuring minimal CPU and RAM usage.
- **Persistent Storage**: History survives app restarts using local storage.
- **Native Look & Feel**: Beautiful Vanilla CSS matching the macOS design language (supports Light & Dark mode).

## Tech Stack

- **Frontend**: React, TypeScript, Vanilla CSS
- **Backend**: Rust, Tauri
- **Clipboard Access**: `arboard` crate

## Installation

You can download the pre-compiled `.dmg` or `.app` from the [Releases](https://github.com/yourusername/clipboard-manager/releases) page, or build it yourself!

### Build from source

1. Ensure you have **Node.js**, **npm**, and **Rust** installed on your system.
2. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/clipboard-manager.git
   cd clipboard-manager
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Run in development mode:
   ```bash
   npm run tauri dev
   ```
5. Build for production:
   ```bash
   npm run tauri build
   ```
   *The compiled `.app` and `.dmg` will be available in `src-tauri/target/release/bundle/macos/`.*

## Contributing

Contributions, issues, and feature requests are welcome! Feel free to check the [issues page](https://github.com/yourusername/clipboard-manager/issues).

## License

This project is [MIT](https://github.com/yourusername/clipboard-manager/blob/main/LICENSE) EPSILON, LLC licensed.
