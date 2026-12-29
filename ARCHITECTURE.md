# Architecture note

## Priorities

1. **Never lose someone's writing.** This is what makes a document editor trustworthy, so saving, merging and history got the most care.
2. **Access rules that hold on the server.** Hiding a button is not access control.
3. **Easy to review.** One-click demo accounts, and a local run that needs no accounts or keys.

## Shape

```
Browser: React + Tiptap editor
   | JSON over HTTP, session cookie
Next.js route handlers   src/app/api/**        thin: parse input, call lib, return JSON
   |
Business logic           src/lib/documents.ts  every access decision is in access()
                         src/lib/live.ts       live editing and who is here
   |
Postgres                 src/lib/db.ts         Neon when deployed, embedded PGlite locally
```

One Next.js app holds the interface and API, so there is one thing to run and deploy. SQL is written directly; with eight tables, an ORM would add more than it saves.

## Key decisions

**Documents are stored as Tiptap JSON, not HTML.** Formatting survives exactly. The server checks every edit against the same schema the editor uses (`src/lib/extensions.ts`), so a crafted request cannot store anything the editor could not produce.

**Live editing on the database that is already there.** The editor sends small edits, not whole documents, each made on top of a numbered version. The server puts them in one order inside a row lock. If someone else was first, it moves the late edit on top of theirs, and the sender's editor repeats the same move (`prosemirror-collab`), so everyone ends up with the same text. If a window ever disagrees with the server, it stops and says so instead of saving. Nobody has to choose between two versions, and Undo only takes back your own typing. A lost reply or a dropped connection is safe, because an edit sent twice is recognised and saved once.

**Held requests instead of WebSockets.** Vercel functions are a poor fit for a permanent connection, and a separate realtime service would be one more account to set up. While someone else is in the document, the browser keeps a request open for up to four seconds and the server answers as soon as there is news. Alone, it checks every two seconds. The same request carries edits, cursor position and who is typing.

**History is automatic.** A snapshot is kept every five minutes of editing. One is also kept when another person takes over after a pause, and before any edit that removes more than a few words, so one person's work does not disappear under another's. Two people typing together do not fill the list. Restoring first saves the current state, so a restore can be undone. The last 50 are kept.

**One place for access.** `access()` loads a document together with the caller's role and is used by every operation. People without access get "not found", so they cannot learn that a document exists.

**The same SQL locally and live.** Locally the app uses PGlite, which is Postgres compiled to run inside Node. Reviewers need no database, and there is no second SQL dialect to maintain.

**The interface explains access at a glance.** Documents appear as pages showing their own first lines. Each person has a fixed colour, and shared pages carry their owner's. Animated parts come from React Bits, copied into the project, and are used only where they do a job, such as the folder that opens to show which file types it accepts. Reduced-motion settings are respected.

**Login is small but real.** Passwords are hashed with scrypt, only a hash of each session token is stored, and repeated wrong passwords are slowed down. Google sign-in uses the authorization code flow with state and PKCE. It refuses to attach to an existing password account, because emails are not verified and linking could hand an account to the wrong person.

## Left out on purpose

| Left out | Why |
|---|---|
| Comments and suggestions | The next natural step now that edits are shared as steps, but a feature of its own |
| Offline editing | Edits survive a dropped connection while the page stays open. Closing it offline loses what was not sent, after a warning |
| Invitation emails, email verification, password reset | All need an email provider. They come first before real users |
| Images and tables | Need file storage and more editor surface. The import screen says they are not kept |

## Known shortcuts

- Tables are created on start, and new ones are only ever added. The first change to an existing table should bring a migration tool.
- A held request checks the database about six times a second. That suits a handful of people per document. Beyond that, Postgres notifications or a realtime service should replace the checking.
- The last 5,000 edits per document are kept. A window left open past that has to reload, and can keep its unsent text as a new document.
- Opening History loads the full content of up to 50 versions. Large documents would need them loaded one at a time.
- Tests cover the server logic. The interface was checked step by step in a real browser, but there is no repeatable browser test.

## Next 2 to 4 hours

1. One automated browser test for the login, share and two-person editing path.
2. Email verification and password reset.
3. Comments on a selection.
