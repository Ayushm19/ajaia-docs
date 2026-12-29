# Architecture note

## Priorities

1. **Never lose someone's writing.** This is what makes a document editor trustworthy, so saving, conflicts and history got the most care.
2. **Access rules that hold on the server.** Hiding a button is not access control.
3. **Easy to review.** One-click demo accounts, and a local run that needs no accounts or keys.

## Shape

```
Browser: React + Tiptap editor
   | JSON over HTTP, session cookie
Next.js route handlers   src/app/api/**        thin: parse input, call lib, return JSON
   |
Business logic           src/lib/documents.ts  every access decision is in access()
   |
Postgres                 src/lib/db.ts         Neon when deployed, embedded PGlite locally
```

One Next.js app holds the interface and API, so there is one thing to run and deploy. SQL is written directly; with six tables, an ORM would add more than it saves.

## Key decisions

**Documents are stored as Tiptap JSON, not HTML.** Formatting survives exactly. The server checks every save against the same schema the editor uses (`src/lib/extensions.ts`), so a crafted request cannot store anything the editor could not produce.

**Autosave with version numbers.** Each save says which version it was based on. If someone else saved first, the server answers 409 and the user chooses between loading the other version and keeping theirs as a new document. The check runs inside a row lock, so two simultaneous saves cannot both win.

**History is automatic.** A snapshot is kept at most every five minutes, and always when the author changes, so one person's work cannot disappear under another's. Restoring first saves the current state, so a restore can be undone. The last 50 are kept.

**One place for access.** `access()` loads a document together with the caller's role and is used by every operation. People without access get "not found", so they cannot learn that a document exists.

**The same SQL locally and live.** Locally the app uses PGlite, which is Postgres compiled to run inside Node. Reviewers need no database, and there is no second SQL dialect to maintain.

**The interface explains access at a glance.** Documents appear as pages showing their own first lines. Each person has a fixed colour, and shared pages carry their owner's. Animated parts come from React Bits, copied into the project, and are used only where they do a job, such as the folder that opens to show which file types it accepts. Reduced-motion settings are respected.

**Login is small but real.** Passwords are hashed with scrypt, only a hash of each session token is stored, and repeated wrong passwords are slowed down. Google sign-in uses the authorization code flow with state and PKCE. It refuses to attach to an existing password account, because emails are not verified and linking could hand an account to the wrong person.

## Left out on purpose

| Left out | Why |
|---|---|
| Live co-editing | Needs a merge engine such as Yjs and a WebSocket server, which Vercel functions do not suit. A half-working version is worse than clear conflict handling |
| Comments and suggestions | Depend on stable text positions, which are best built on top of co-editing |
| Invitation emails, email verification, password reset | All need an email provider. They come first before real users |
| Images and tables | Need file storage and more editor surface. The import screen says they are not kept |

## Known shortcuts

- Tables are created on first start. The first schema change should bring a migration tool.
- Opening History loads the full content of up to 50 versions. Large documents would need them loaded one at a time.
- Another person's changes appear when your window regains focus, not immediately.
- Tests cover the server logic. The interface was checked step by step in a real browser, but there is no repeatable browser test.

## Next 2 to 4 hours

1. One automated browser test for the login, edit, share and conflict path.
2. Email verification and password reset.
3. "Bob is also here" presence, as a first step towards live co-editing.
