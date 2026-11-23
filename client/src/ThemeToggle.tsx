// Two-state theme toggle, same rules as the marketing site: system theme by default, stored only when it differs.
import { useEffect, useState } from "react";

const meta = () => document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')!;
const system = matchMedia("(prefers-color-scheme: dark)");
const rendered = () => (meta().content === "light dark" ? (system.matches ? "dark" : "light") : meta().content);

export function ThemeToggle() {
  const [scheme, setScheme] = useState(rendered);
  useEffect(() => {
    const sync = () => setScheme(rendered());
    const onStorage = (e: StorageEvent) => { if (e.key === "color-scheme") { meta().content = e.newValue ?? "light dark"; sync(); } };
    system.addEventListener("change", sync); addEventListener("storage", onStorage);
    return () => { system.removeEventListener("change", sync); removeEventListener("storage", onStorage); };
  }, []);

  function flip() {
    const target = scheme === "dark" ? "light" : "dark";
    const sys = system.matches ? "dark" : "light";
    meta().content = target === sys ? "light dark" : target;
    try { if (target === sys) localStorage.removeItem("color-scheme"); else localStorage.setItem("color-scheme", target); } catch {}
    setScheme(target);
  }

  const toDark = scheme !== "dark";
  return (
    <button type="button" className="theme-toggle" onClick={flip} aria-label={toDark ? "Switch to dark theme" : "Switch to light theme"} title={toDark ? "Dark theme" : "Light theme"}>
      <span aria-hidden="true">{toDark ? "☾" : "☀"}</span>
    </button>
  );
}
