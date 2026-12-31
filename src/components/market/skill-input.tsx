"use client";
import { useEffect, useId, useState } from "react";

/** Search box for one skill: the browser lists matching skills as you type, best match first. */
export function SkillInput({ id, defaultValue, placeholder }: { id: string; defaultValue?: string; placeholder: string }) {
  const list = useId();
  const [text, setText] = useState(defaultValue ?? ""); const [names, setNames] = useState<string[]>([]); const [active, setActive] = useState(false);
  useEffect(() => {
    if (!active) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const r = await fetch(`/api/skills?q=${encodeURIComponent(text.trim())}`).then((x) => x.json()).catch(() => ({ items: [] }));
      if (!stale) setNames((r.items ?? []).map((i: { name: string }) => i.name));
    }, 150);
    return () => { stale = true; clearTimeout(timer); };
  }, [text, active]);
  return (<>
    <input id={id} name="skill" value={text} list={list} maxLength={80} autoComplete="off" className="input" placeholder={placeholder}
      onFocus={() => setActive(true)} onChange={(e) => { setActive(true); setText(e.target.value); }} />
    <datalist id={list}>{names.map((n) => <option key={n} value={n} />)}</datalist>
  </>);
}
