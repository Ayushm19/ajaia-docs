# AI workflow note

## Tools

**Claude Code** (Claude Opus 5.6) planned, wrote and tested the app with me. It ran commands on my machine and used a browser to test the app and set up hosting. No other AI tool was used.

## How the work was split

I had it read the brief and propose a stack and scope before writing any code. Then I decided:

| Decision | AI's proposal | What I chose |
|---|---|---|
| Stack | Next.js, with Express or FastAPI as alternatives | Next.js |
| Database | Neon Postgres | Neon Postgres |
| Login | Three seeded demo users only | **Changed:** real email and password signup plus Google sign-in, with demo users kept for reviewers |
| Interface | A plain, functional design | **Rejected as too basic.** I asked for a redesign using React Bits, with my earlier projects as a guide to the standard, not the look. I then rejected several login pages, including a dark panel, a moving background and a bare form, and set the final direction: form on the left, a two-slide animation of the product on the right |
| Extras | View and edit roles as the one recommended extra | **Expanded:** roles, Markdown export and version history |
| Live co-editing | Leave it out, because it needs a merge engine and a WebSocket server | **Overruled.** I wanted to see the other person type. It was then built without WebSockets, on the existing database |

## Where it saved the most time

- Writing the first complete version: schema, API, editor and tests.
- Permission tests. It listed every action a stranger, viewer and editor should be refused, which is tedious to do by hand.
- Playing two users at once: first to force save conflicts, later to type over each other while one connection was cut.

## AI output that was wrong and got changed

- **History could lose work.** Snapshots were limited to one every five minutes. In a two-user test, Bob overwrote Alice's text inside that window and her version was not kept. The rule now also keeps a copy when someone else takes over and before a large deletion, and a test covers it.
- **Code blocks grew.** Every Markdown import added a blank line to code blocks. A round-trip test caught it.
- **A hold-to-delete button** looked good but ignored a screen reader's click. It was replaced with a normal button in a confirmation dialog.
- **The redesign's first pass had faults** found by looking at it: a word count stuck at 0, two demo people with the same colour, faint status text, and buttons wrapping on phones.
- **Hint text sat on top of a real document.** I found this using the live app from two accounts: "Start writing" was still drawn when the only line held a line break. Retesting every editor option after that turned up two more. Undo could erase what another person had just written, and restyling a whole document added blank lines. Both now have tests.
- **"Saved" was shown when it was not true.** In the first live editing version, someone who lost access and kept typing still saw "Saved". Rereading the code before testing that case caught it.
- **Live editing was correct but unfair.** With two people typing non-stop, one person's words could lag by five seconds, because late edits were sent back to be retried. Measuring it on the live site showed this. The server now merges late edits itself.
- **A type error** in the API client was stopped by the production build.

One suspected bug was not one: a heading came out at the wrong level because the automated test pressed a key faster than a person could. It was traced with logging before deciding, rather than "fixed" on a guess.

## How it was checked

- 28 automated tests. One has three simulated people making random edits, with replies arriving late or never, and checks that everyone ends with the same document. The ones that need a database use a real Postgres engine, not a mock.
- Type check and production build before publishing.
- In a real browser, with Claude Code operating it: formatting, reload, sharing, two people typing side by side, a cut connection, restore, import, delete, leaving mid-save, and screens from 320 to 1440 pixels wide.
- On the live site: the main flow as all three demo users, and a real Google sign-in.
- Direct API requests as each demo user and while logged out, to confirm the server refuses what the interface hides.
- A scan for secrets before the code was made public.
