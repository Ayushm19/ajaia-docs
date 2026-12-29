# Ajaia Docs

A lightweight collaborative document editor: rich text, live editing with other people, file import, sharing with view or edit access, version history, and Markdown export.

**Live app:** https://ajaia-docs-ruddy-mu.vercel.app

## Try it in two minutes

The login page has one-click buttons for three demo accounts. All use the password `demo-pass-2026`.

| Account | What it shows |
|---|---|
| `alice@demo.test` | Owns "Welcome to Ajaia Docs" and manages who can open it |
| `bob@demo.test` | Can edit Alice's document, but not share or delete it |
| `carol@demo.test` | Can only view it |

1. Log in as Alice, open the welcome document and press **Share**.
2. In a private window, log in as Bob and open the document under **Shared with me**. Put the two windows side by side.
3. Type as Bob. Alice sees the words appear, with Bob's name at his cursor and "Bob is typing" at the top.
4. Type in both at once. Both texts are kept, and Undo only takes back your own.
5. Open **History** to preview and restore an earlier version.

You can also create your own account with an email and password, or continue with Google. The demo accounts are shared by everyone, so their documents may have been changed by other visitors.

## Run it locally

Needs Node.js 20.9 or newer. No database, account or key is required.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The first login takes a few seconds while the local database is created. Data is stored in `.data/`; delete that folder to start again.

To use a real Postgres database or Google sign-in, copy `.env.example` to `.env.local` and fill it in. Tables and demo data are created on first use.

```bash
npm test           # access rules, two people typing at once, history, login, import and export
npm run typecheck
npm run build
```

## File import

**Import a file** on the home page, or dropping a file anywhere on it, creates a new document you own.

| Type | What is kept |
|---|---|
| `.docx` | Headings, bold, italic, underline, lists, links. Images are left out and tables become plain text |
| `.md` | The same, plus quotes and code blocks. Raw HTML is shown as text, never run |
| `.txt` | Paragraphs and line breaks. Must be UTF-8 |

Files can be up to 4 MB. Other types are refused with a message.

## Known limits

- Live editing is built for a handful of people in a document, not hundreds.
- A window that is hidden or minimised stops following and catches up when you return to it.
- You can only share with someone who already has an account. No invitation emails are sent.
- Email addresses are not verified and there is no password reset.
- Google sign-in will not attach to an existing password account with the same email.

## Credits

The folder, access switch, save status and tooltips are [React Bits](https://reactbits.dev) components by David Haz, used under the licence in `src/components/react-bits/LICENSE.md`.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the reasoning and [AI_WORKFLOW.md](AI_WORKFLOW.md) for how AI was used.
