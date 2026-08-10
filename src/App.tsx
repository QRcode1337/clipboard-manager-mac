import { useState, useEffect, useRef } from "react";
import { listen } from "@tauri-apps/api/event";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { getCurrentWindow } from "@tauri-apps/api/window";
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
  const [selectedIndex, setSelectedIndex] = useState(0);
  const itemRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const selectedIdRef = useRef<number | null>(null);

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

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    const selected = filteredItems[selectedIndex];
    if (selected) {
      selectedIdRef.current = selected.id;
      itemRefs.current.get(selected.id)?.scrollIntoView({ block: "nearest" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIndex]);

  useEffect(() => {
    if (selectedIdRef.current === null) return;
    const idx = filteredItems.findIndex((item) => item.id === selectedIdRef.current);
    setSelectedIndex(idx === -1 ? 0 : idx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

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
