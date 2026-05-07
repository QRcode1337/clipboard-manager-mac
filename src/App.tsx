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
        ].slice(0, 100); // keep last 100 items
      });
    });

    return () => {
      unlisten.then((f) => f());
    };
  }, []);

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
      <div className="list">
        {items.length === 0 ? (
          <div className="empty-state">Nothing copied yet</div>
        ) : (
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
        )}
      </div>
    </div>
  );
}

export default App;
