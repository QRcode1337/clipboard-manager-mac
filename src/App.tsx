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
  const [query, setQuery] = useState("");

  useEffect(() => {
    localStorage.setItem("clipboard-history", JSON.stringify(items));
  }, [items]);

  useEffect(() => {
    // Listen for events from Rust
    const unlisten = listen<string>("clipboard-update", (event) => {
      setItems((prev) => {
        // Prevent exact duplicates consecutively
        if (prev.length > 0 && prev[0].text === event.payload) {
          return prev;
        }
        return [
          {
            id: Date.now(),
            text: event.payload,
            timestamp: new Date(),
          },
          ...prev,
        ].slice(0, 500); // keep last 500 items
      });
    });

    return () => {
      unlisten.then((f) => f());
    };
  }, []);

  const filteredItems = items.filter((item) =>
    item.text.toLowerCase().includes(query.toLowerCase())
  );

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
        )}
      </div>
    </div>
  );
}

export default App;
