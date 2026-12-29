# Architecture note

## What I prioritized

1. **Never lose someone's writing.** Saving, merging and history got the most care.
2. **Access rules that hold on the server.** Hiding a button is not access control.
3. **Easy review.** One-click demo accounts, and a local run without a database or keys.

## Structure

```
Browser                  React + Tiptap editor
   | JSON over HTTP, session cookie
Next.js route handlers   src/app/api/**        parse input, call lib, return JSON
   |
Business logic           src/lib/documents.ts  documents, sharing, history, access
                         src/lib/live.ts       live editing and presence
   |
Postgres                 src/lib/db.ts         Neon when live, embedded PGlite locally
```

One Next.js app holds the interface and the API, so there is one thing to run and deploy.

## Key decisions

- **Documents are stored as editor JSON, not HTML.** Formatting survives exactly, and the server checks every edit against the same schema the editor uses.
- **Live editing sends small numbered edits, not whole documents.** The server puts them in one order inside a row lock and moves late edits on top of earlier ones (`prosemirror-collab`). Everyone ends with the same text, and an edit sent twice is saved once.
- **Held requests instead of WebSockets.** Vercel functions do not suit permanent connections, and a realtime service would be one more dependency. The browser keeps a request open for up to four seconds and the server answers as soon as something changes.
- **History is automatic.** A copy is kept every five minutes of editing, when another person takes over, and before a large deletion. Restoring keeps a copy first, so it can be undone.
- **One access check.** Opening, editing, sharing, restoring and deleting a document all go through `access()`. People without access get "not found", so they cannot learn that a document exists.
- **The same SQL locally and live.** PGlite is Postgres running inside Node, so reviewers need no database.
- **Real login.** Passwords are hashed with scrypt, only hashes of session tokens are stored, and repeated wrong passwords are slowed down. Google sign-in uses state and PKCE.

## Left out on purpose

| Left out | Why |
|---|---|
| Comments and suggestions | A feature of its own, and not needed for the core flow |
| Email verification, password reset, invitations | Need an email provider. They come first before real users |
| Images and tables | Need file storage and more editor work |

## Known shortcuts

- Held requests check the database about six times a second. For larger groups, Postgres notifications or a realtime service should replace this.
- Tables are created on start. Changing an existing table needs a migration tool.
- Tests cover the server and merging logic. The interface was checked by hand in a browser, not by an automated test.

## Next 2 to 4 hours

1. An automated browser test for login, sharing and two-person editing
2. Email verification and password reset
3. Comments on a selection
