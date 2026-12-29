import { animate, motion, useMotionValue } from "motion/react";
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { BulletsIcon, HistoryIcon, NumbersIcon } from "./icons";
import { Avatar, penOf } from "./person";
import StatusMark from "./react-bits/StatusMark";

// Both scenes are pure functions of the clock, so they can pause, restart and jump to their last frame.
const ALICE = "Alice Owner";
const BOB = "Bob Editor";

/** The latest entry whose time has come. */
function current<T>(ms: number, steps: [number, T][]) {
  let value = steps[0][1];
  for (const [at, next] of steps) if (ms >= at) value = next;
  return value;
}

/** Travels to whichever element carries the matching data-at. Its x and y ease differently, so the path curves like a hand. */
function Pointer({ frame, to, name, color, down, gone }: {
  frame: RefObject<HTMLDivElement | null>;
  to: string;
  name: string;
  color: string;
  down: boolean;
  gone: boolean;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const placed = useRef(false);
  useLayoutEffect(() => {
    const target = frame.current?.querySelector(`[data-at="${to}"]`)?.getBoundingClientRect();
    const box = frame.current?.getBoundingClientRect();
    if (!target || !box) return;
    const duration = placed.current ? 0.55 : 0;
    placed.current = true;
    animate(x, target.left - box.left + target.width / 2, { duration, ease: [0.3, 0, 0.1, 1] });
    animate(y, target.top - box.top + target.height / 2, { duration, ease: [0.6, 0, 0.2, 1] });
  }, [frame, to, x, y]);
  return (
    <motion.div className="pointer" style={{ x, y }} data-gone={gone || undefined} data-down={down || undefined}>
      <svg viewBox="0 0 24 24">
        <path d="M4 3l16 7.2-7 2.4-3.1 6.9z" fill={color} stroke="#14172b" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
      <span style={{ background: color }}>{name}</span>
    </motion.div>
  );
}

const TASKS = ["release notes", "room for the demo", "tell support"];
const BOBS = "book a band, obviously";

export function TogetherScene({ ms }: { ms: number }) {
  const frame = useRef<HTMLDivElement>(null);
  const after = (at: number) => ms >= at || undefined;
  const between = (from: number, to: number) => (ms >= from && ms < to) || undefined;
  const typed = Math.max(0, Math.min(BOBS.length, Math.floor((ms - 10_200) / 70)));
  const to = current(ms, [
    [0, "start"], [500, "h-from"], [1150, "h-to"], [1800, "tool-h"],
    [3000, "day-from"], [3550, "day-to"], [4050, "tool-b"],
    [5100, "list-from"], [5650, "list-to"], [6250, "tool-list"],
    [7500, "share"], [9300, "start"],
  ]);
  const press = [[2350, 2550], [4600, 4800], [6800, 7000], [8050, 8250]].some(([a, b]) => between(a, b));
  const tool = (id: string, label: ReactNode, at: number, until: number) => (
    <span data-at={id} data-on={between(at, until)}>{label}</span>
  );
  return (
    <div className="frame" ref={frame}>
      <i className="pointer-start" data-at="start" />
      <div className="paper">
        <header>
          <div className="tools">
            {tool("tool-h", <b>H1</b>, 2400, 3300)}
            {tool("tool-b", <b>B</b>, 4650, 5400)}
            {tool("tool-i", <em>I</em>, Infinity, 0)}
            {tool("tool-list", <BulletsIcon />, 6850, 7600)}
            {tool("tool-n", <NumbersIcon />, Infinity, 0)}
          </div>
          <div className="crew">
            <Avatar name={ALICE} size={26} />
            <span className="joiner" data-on={after(9100)}><Avatar name={BOB} size={26} /></span>
          </div>
          <span className="share" data-at="share">Share</span>
        </header>
        <div className="words">
          <p className="w-title" data-done={after(2400)}>
            <i data-at="h-from" />
            <span className="pick" data-on={between(1150, 2900)}>Launch plan</span>
            <i data-at="h-to" />
          </p>
          <p>
            The beta goes out on <i data-at="day-from" />
            <span className="pick" data-on={between(3550, 5000)}>
              <span className="w-day" data-done={after(4650)}>Thursday</span>
            </span>
            <i data-at="day-to" />.
          </p>
          <div className="w-list" data-done={after(6850)}>
            {TASKS.map((task, i) => (
              <p key={task} style={{ transitionDelay: `${i * 70}ms` }}>
                {i === 0 && <i data-at="list-from" />}
                <span className="pick" data-on={between(5650 + i * 130, 7500)}>{task}</span>
                {i === 2 && <i data-at="list-to" />}
              </p>
            ))}
            <p className="w-bob" data-on={after(9800)}>
              {BOBS.slice(0, typed)}
              <i className="typing" data-on={between(9800, 12_600)} style={{ background: penOf(BOB) }}>
                <b style={{ background: penOf(BOB) }}>Bob</b>
              </i>
            </p>
          </div>
        </div>
        <footer>
          <StatusMark
            status={between(10_200, 11_900) || between(2400, 2900) || between(6850, 7300) ? "running" : "done"}
            label={between(10_200, 11_900) || between(2400, 2900) || between(6850, 7300) ? "Saving" : "Saved"}
            size={16}
            fontSize={13}
            color="#555b78"
            doneColor="#0d7355"
            strike={false}
          />
        </footer>
        <div className="invite" data-on={between(8100, 9200)}>
          <Avatar name={BOB} size={30} />
          <span>
            <strong>Bob</strong> can edit
          </span>
        </div>
      </div>
      <Pointer frame={frame} to={to} name="Alice" color={penOf(ALICE)} down={press} gone={ms < 250 || ms >= 9500} />
    </div>
  );
}

const VERSIONS = [
  { by: ALICE, time: "2:05", lines: 1 },
  { by: ALICE, time: "2:20", lines: 4 },
  { by: BOB, time: "2:32", lines: 5 },
  { by: "", time: "Now", lines: 0 },
];
const BODY = ["The beta goes out on Thursday.", ...TASKS, BOBS];

export function HistoryScene({ ms }: { ms: number }) {
  const frame = useRef<HTMLDivElement>(null);
  const between = (from: number, to: number) => (ms >= from && ms < to) || undefined;
  const wiped = ms >= 2100;
  const opened = ms >= 3500 && ms < 9300;
  const restored = ms >= 9300;
  // The slider overshoots to the oldest version, then settles on the one worth keeping
  const at = current(ms, [[0, 3], [4600, 2], [5300, 1], [6000, 0], [7000, 1], [7500, 2]]);
  const to = current(ms, [
    [0, "start"], [2500, "button"], [3900, "mark-3"], [4600, "mark-2"], [5300, "mark-1"], [6000, "mark-0"],
    [7000, "mark-1"], [7500, "mark-2"], [8300, "button"], [9900, "start"],
  ]);
  const holding = between(4450, 7950);
  return (
    <div className="frame" ref={frame}>
      <i className="pointer-start" data-at="start" />
      <div className="stack" data-open={opened || undefined}>
        {VERSIONS.map((version, i) => {
          const depth = at - i; // 0 is in front, negative has flown past
          const now = i === 3;
          const lines = now && !wiped ? BODY.length : version.lines;
          return (
            <div
              key={version.time}
              className="paper"
              style={{
                zIndex: i,
                transform: depth < 0
                  ? "translate3d(0, 9em, 14em) rotateX(-28deg)"
                  : `translate3d(0, ${opened ? depth * -3.7 : 0}em, ${opened ? depth * -4 : 0}em)`,
                opacity: depth === 0 || (depth > 0 && opened) ? 1 : 0,
                filter: depth > 0 ? `brightness(${1 - depth * 0.07})` : undefined,
              }}
            >
              <header>
                {version.by && !restored ? <Avatar name={version.by} size={24} /> : <i className="now-dot" />}
                <strong>{restored ? "Now" : version.by ? version.by.split(" ")[0] : "Now"}</strong>
                {version.by && !restored && <span>{version.time}</span>}
                {restored && <em>Restored</em>}
              </header>
              <div className="words">
                <p className="w-title" data-done data-wiped={(now && wiped) || undefined}>
                  <span className="pick" data-on={(now && between(1000, 2100)) || undefined}>Launch plan</span>
                </p>
                {BODY.map((line, n) => (
                  <p
                    key={line}
                    className={n ? "w-item" : undefined}
                    data-wiped={n >= lines || undefined}
                    style={{ transitionDelay: now && wiped ? `${(5 - n) * 35}ms` : undefined }}
                  >
                    <span className="pick" data-on={(now && between(1120 + n * 90, 2100)) || undefined}>{line}</span>
                  </p>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <span className="keycap" data-on={between(1500, 2700)} data-down={between(2000, 2220)}>Delete</span>
      <div className="rewind" data-open={opened || undefined}>
        <div className="rewind-line">
          <i className="rewind-thumb" data-held={holding} style={{ left: `${(at / 3) * 100}%` }} />
          {VERSIONS.map((version, i) => (
            <span key={version.time} data-at={`mark-${i}`} data-on={i === at || undefined} style={{ left: `${(i / 3) * 100}%` }}>
              <small>{version.time}</small>
            </span>
          ))}
        </div>
        <b data-at="button" data-down={between(3300, 3500) || between(9100, 9300)}>
          <HistoryIcon /> {opened ? "Restore" : "History"}
        </b>
      </div>
      <Pointer
        frame={frame}
        to={to}
        name="You"
        color="#fff"
        down={!!(between(3300, 3500) || between(9100, 9300) || holding)}
        gone={ms < 2400 || ms >= 10_100}
      />
    </div>
  );
}
