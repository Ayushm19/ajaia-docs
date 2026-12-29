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
| Extras | View and edit roles as the one recommended extra | **Expanded:** roles, Markdown export and version history |

## Where it saved the most time

- Writing the first complete version: schema, API, editor and tests.
- Permission tests. It listed every action a stranger, viewer and editor should be refused, which is tedious to do by hand.
- Playing two users at once to force save conflicts.

## AI output that was wrong and got changed

- **History could lose work.** Snapshots were limited to one every five minutes. In a two-user test, Bob overwrote Alice's text inside that window and her version was not kept. A change of author now always creates a snapshot, and a test covers it.
- **Code blocks grew.** Every Markdown import added a blank line to code blocks. A round-trip test caught it.
- **A type error** in the API client was stopped by the production build.

One suspected bug was not one: a heading came out at the wrong level because the automated test pressed a key faster than a person could. It was traced with logging before deciding, rather than "fixed" on a guess.

## How it was checked

- 19 automated tests against a real Postgres engine, with no mocked database.
- Type check and production build before publishing.
- By hand in a browser: formatting, reload, sharing, conflicts, restore, import, leaving mid-save, and a phone-sized screen.
- Direct API requests as each demo user and while logged out, to confirm the server refuses what the interface hides.
- A scan for secrets before the code was made public.
