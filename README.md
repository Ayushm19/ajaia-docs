# Ajaia Docs

A lightweight collaborative document editor: rich text, live co-editing, file import, sharing, version history and Markdown export.

**Live app:** https://ajaia-docs-ruddy-mu.vercel.app

## Test accounts

Use the one-click buttons on the login page, or the password `demo-pass-2026`.

| Account | Access to "Welcome to Ajaia Docs" |
|---|---|
| `alice@demo.test` | Owner: edit, share, delete |
| `bob@demo.test` | Edit only |
| `carol@demo.test` | View only |

**To see sharing and live editing:** open the document as Alice, then as Bob in a private window (under **Shared with me**). Put the windows side by side and type in both.

You can also sign up with an email and password, or continue with Google. Everyone uses the same demo accounts, so their documents may have been changed by other visitors.

## Run locally

Needs Node.js 20.9 or newer. No database, account or key.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The first login takes a few seconds while the local database is created in `.data/`. Delete that folder to start again.

To use your own Postgres or Google sign-in, copy `.env.example` to `.env.local` and fill it in.

```bash
npm test
npm run typecheck
npm run build
```

## File import

Press **Import a file** or drop a file on the home page. It becomes a new document you own. Up to 4 MB; other types are refused with a message.

| Type | What is kept |
|---|---|
| `.docx` | Headings, bold, italic, underline, lists, links. Images are dropped and tables become plain text |
| `.md` | The same, plus quotes and code blocks. Raw HTML is shown as text, never run |
| `.txt` | Paragraphs and line breaks. Must be UTF-8 |

## Known limits

- Live editing is built for a handful of people per document, not hundreds.
- You can only share with someone who already has an account. No invitation emails are sent.
- There is no email verification or password reset.

## More

[ARCHITECTURE.md](ARCHITECTURE.md) · [AI_WORKFLOW.md](AI_WORKFLOW.md) · [SUBMISSION.md](SUBMISSION.md)

Some interface parts are [React Bits](https://reactbits.dev) components by David Haz, under the licence in `src/components/react-bits/LICENSE.md`.
