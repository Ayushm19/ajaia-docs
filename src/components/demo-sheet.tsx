"use client";

import { useEffect, useState } from "react";
import { Avatar, penOf } from "./person";
import StatusMark from "./react-bits/StatusMark";

const ALICE = "Alice Owner";
const BOB = "Bob Editor";
type Line = { by: string; kind: "h" | "p" | "li"; text: string; mark?: string };
const LINES: Line[] = [
  { by: ALICE, kind: "h", text: "Launch plan" },
  { by: ALICE, kind: "p", text: "The beta goes out on Thursday. Bob, can you add what’s left?", mark: "Thursday" },
  { by: BOB, kind: "li", text: "Write the release notes" },
  { by: BOB, kind: "li", text: "Book a room for the demo" },
  { by: BOB, kind: "li", text: "Tell support by Wednesday" },
];
const TICK = 42;

// One clock: each line starts a pause after the previous one ends, longer when the document changes hands.
const timeline = LINES.reduce<{ start: number; end: number }[]>((all, line, i) => {
  const previous = all[i - 1];
  const start = previous ? previous.end + (LINES[i - 1].by === line.by ? 9 : 44) : 22;
  return [...all, { start, end: start + line.text.length }];
}, []);
const handover = timeline[1].end + 10;
const LAST = timeline[timeline.length - 1].end + 24;

/** Plays the real flow once: write, share, hand over, versions kept. Not live co-editing, because the app has none. */
export function DemoSheet() {
  const [tick, setTick] = useState(0);
  const done = tick >= LAST;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setTick(LAST);
  }, []);
  useEffect(() => {
    if (done) return;
    const timer = setInterval(() => setTick((t) => t + 1), TICK);
    return () => clearInterval(timer);
  }, [done]);

  const typing = timeline.findIndex(({ start, end }) => tick >= start && tick < end);
  const caretLine = typing >= 0 ? typing : timeline.findLastIndex(({ start }) => tick >= start);

  return (
    <figure className="demo-sheet">
      <figcaption className="sr-only">
        Example: Alice writes a launch plan and shares it with Bob, who adds three tasks. A version is kept for each of them.
      </figcaption>
      <div aria-hidden="true">
        <header>
          <strong>Launch plan</strong>
          <StatusMark
            status={typing >= 0 ? "running" : "done"}
            label={typing >= 0 ? "Saving" : "Saved"}
            size={16}
            fontSize={13}
            color="#555b78"
            doneColor="#0d7355"
            strike={false}
          />
        </header>
        <div className="demo-text">
          {LINES.map((line, i) => {
            const shown = Math.max(0, Math.min(line.text.length, tick - timeline[i].start));
            const [before, after] = line.mark ? line.text.split(line.mark) : [line.text, ""];
            const full = shown === line.text.length;
            return (
              <div key={line.text} className={`demo-${line.kind}`} data-started={shown > 0 || undefined}>
                {full && line.mark ? (
                  <>
                    {before}
                    <mark>{line.mark}</mark>
                    {after}
                  </>
                ) : (
                  line.text.slice(0, shown)
                )}
                {i === caretLine && !done && (
                  <i className="caret" style={{ background: penOf(line.by) }}>
                    <b style={{ background: penOf(line.by) }}>{line.by.split(" ")[0]}</b>
                  </i>
                )}
                <span className="unwritten">{line.text.slice(shown)}</span>
              </div>
            );
          })}
        </div>
        <footer>
          <span data-on={tick >= handover || undefined}>
            <Avatar name={ALICE} size={22} /> Version by Alice
          </span>
          <span data-on={tick >= LAST - 12 || undefined}>
            <Avatar name={BOB} size={22} /> Version by Bob
          </span>
        </footer>
      </div>
      <p className="handover" aria-hidden="true" data-on={(tick >= handover && tick < timeline[2].start + 20) || undefined}>
        Shared with Bob <em>Can edit</em>
      </p>
      <button className="replay" onClick={() => setTick(done ? 0 : LAST)}>
        {done ? "Replay" : "Skip"}
        <span className="sr-only"> the example</span>
      </button>
    </figure>
  );
}
