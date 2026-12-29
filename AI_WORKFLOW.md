# AI workflow note

## Tool

**Claude Code** (Claude Opus 5.6). It proposed the plan, wrote the code, and tested it in a browser. I set the scope and direction, and tried the live app myself.

## What I changed or rejected

| Area | AI's proposal | My decision |
|---|---|---|
| Login | Three demo users only | Real email signup and Google sign-in, with demo users kept for reviewers |
| Design | A plain, functional interface | Rejected as too basic, then rejected several login pages before the current one |
| Extras | View and edit roles | Roles, version history and Markdown export |
| Live co-editing | Leave it out: too complex without a WebSocket server | Asked for it anyway. It now runs on the existing database |

I picked Neon Postgres for the database and agreed to its suggestion of Next.js.

## Where it saved the most time

- The first complete version: database, API, editor and tests
- Permission tests for every action a stranger, viewer or editor should be refused
- Acting as two users at once to look for lost text

## AI mistakes that were caught

- **History could lose work.** Bob could overwrite Alice's text within five minutes and no copy was kept. Found in a two-user test. The rule was changed and has a test.
- **Hint text covered a real document, and Undo could erase another person's words.** I found the first while using the live app. Retesting the editor found the second. Both have tests.
- **"Saved" was shown when it was not true,** for someone who lost access while typing. Found by rereading the code.
- **Live typing could lag by five seconds** when two people typed non-stop. Found by measuring on the live site. The server now merges late edits itself, and the slowest in the same test was under one second.

## How it was verified

- **Correctness:** 28 automated tests on a real Postgres engine, covering access, history, login, import, export and merging. One has three simulated people making random edits and checks that all end with the same document.
- **Experience:** every editor option, sharing, import, restore, a dropped connection, and phone to desktop widths, in a real browser.
- **Reliability:** type check and production build before each release, then the main flow again on the live site. API requests sent directly as each demo user confirmed the server refuses what the interface hides.
