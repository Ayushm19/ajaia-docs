"use client";

import { animate, motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { memo, useEffect, useReducer, useRef, useState } from "react";
import { PauseIcon, PlayIcon } from "./icons";
import { HistoryScene, TogetherScene } from "./login-scenes";

const SLIDES = [
  {
    tab: "Sharing",
    line: "Write it together.",
    length: 13_600,
    Scene: memo(TogetherScene),
    alt: "Example: Alice turns plain notes into a formatted plan and shares it with Bob, who adds a line.",
  },
  {
    tab: "History",
    line: "Lose nothing.",
    length: 12_400,
    Scene: memo(HistoryScene),
    alt: "Example: a document is wiped by accident, then an earlier version is found in its history and restored.",
  },
];
const TICK = 40;
const SPRING = { type: "spring", stiffness: 240, damping: 30 } as const;

type State = { slide: number; ms: number[]; run: number[] };
/** Restarts the slide being opened. The one being left keeps its last frame while it slides away. */
const open = (state: State, to: number): State => ({
  slide: to,
  ms: state.ms.map((ms, i) => (i === to ? 0 : ms)),
  run: state.run.map((run, i) => (i === to ? run + 1 : run)),
});
function reduce(state: State, action: number | "tick"): State {
  if (action !== "tick") return open(state, action);
  if (state.ms[state.slide] >= SLIDES[state.slide].length) return open(state, (state.slide + 1) % SLIDES.length);
  return { ...state, ms: state.ms.map((ms, i) => (i === state.slide ? ms + TICK : ms)) };
}

export function LoginStage() {
  const stage = useRef<HTMLElement>(null);
  const [{ slide, ms, run }, send] = useReducer(reduce, { slide: 0, ms: [0, 0], run: [0, 0] });
  const [playing, setPlaying] = useState(true);
  const [still, setStill] = useState(false);

  // One number moves the slides, the tab marker and the colour, so all three follow the finger.
  const position = useMotionValue(0);
  const track = useTransform(position, (p) => `${p * -50}%`);
  const marker = useTransform(position, (p) => `${p * 100}%`);
  const background = useTransform(position, [0, 1], ["#ffdc3d", "#ff8f6b"]);

  useEffect(() => setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  useEffect(() => {
    if (!playing || still) return;
    const timer = setInterval(() => stage.current?.clientWidth && !document.hidden && send("tick"), TICK);
    return () => clearInterval(timer);
  }, [playing, still]);
  useEffect(() => {
    const move = animate(position, slide, still ? { duration: 0 } : SPRING);
    return () => move.stop();
  }, [position, slide, still]);

  const width = () => stage.current?.clientWidth || 1;
  function pan(_: unknown, { offset }: PanInfo) {
    const p = slide - offset.x / width();
    position.set(p < 0 ? p / 4 : p > 1 ? 1 + (p - 1) / 4 : p);
  }
  function release(_: unknown, { offset, velocity }: PanInfo) {
    const pull = offset.x + velocity.x * 0.2;
    const to = Math.abs(pull) < width() / 4 ? slide : Math.max(0, Math.min(1, slide - Math.sign(pull)));
    if (to === slide) animate(position, slide, SPRING);
    else send(to);
  }

  return (
    <motion.section ref={stage} className="stage" aria-label="What Ajaia Docs does" style={{ background }}>
      <motion.div className="stage-track" style={{ x: track }} onPan={pan} onPanEnd={release}>
        {SLIDES.map(({ tab, line, length, Scene, alt }, i) => (
          <figure key={tab} id={`slide-${i}`} role="tabpanel" aria-labelledby={`tab-${i}`} aria-hidden={i !== slide}>
            <figcaption>
              <span className="stage-line">{line}</span>
              <span className="sr-only">{alt}</span>
            </figcaption>
            <div className="scene" aria-hidden="true">
              <Scene key={run[i]} ms={still ? length : ms[i]} />
            </div>
          </figure>
        ))}
      </motion.div>
      <div className="stage-bar">
        <div
          className="stage-tabs"
          role="tablist"
          aria-label="Examples"
          onKeyDown={(e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            const to = 1 - slide;
            send(to);
            document.getElementById(`tab-${to}`)?.focus();
          }}
        >
          <motion.i style={{ x: marker }}>
            {!still && <b style={{ scale: `${ms[slide] / SLIDES[slide].length} 1` }} />}
          </motion.i>
          {SLIDES.map(({ tab }, i) => (
            <button
              key={tab}
              id={`tab-${i}`}
              role="tab"
              aria-selected={i === slide}
              aria-controls={`slide-${i}`}
              tabIndex={i === slide ? 0 : -1}
              onClick={() => send(i)}
            >
              {tab}
            </button>
          ))}
        </div>
        {!still && (
          <button className="stage-pause" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause animation" : "Play animation"}>
            {playing ? <PauseIcon /> : <PlayIcon />}
          </button>
        )}
      </div>
    </motion.section>
  );
}
