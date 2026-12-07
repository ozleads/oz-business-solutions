"use client";

import { useEffect, useState } from "react";

const KEY = "theme";

export function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    setTheme(current);
  }, []);

  function choose(next: "light" | "dark") {
    document.documentElement.dataset.theme = next;
    localStorage.setItem(KEY, next);
    setTheme(next);
  }

  return (
    <div className="theme-toggle" role="group" aria-label="Theme">
      <button type="button" className={theme === "light" ? "is-active" : undefined} onClick={() => choose("light")}>
        Light
      </button>
      <button type="button" className={theme === "dark" ? "is-active" : undefined} onClick={() => choose("dark")}>
        Dark
      </button>
    </div>
  );
}
