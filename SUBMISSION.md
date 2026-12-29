# Submission

| Item | Where |
|---|---|
| Live app | https://ajaia-docs-ruddy-mu.vercel.app |
| Source code | This folder, and https://github.com/Ayushm19/ajaia-docs |
| Setup and run instructions | `README.md` |
| Architecture note | `ARCHITECTURE.md` |
| AI workflow note | `AI_WORKFLOW.md` |
| Walkthrough video | `VIDEO_URL.txt` |
| Sample file for import | `tests/sample.docx` |

## Test accounts

Password for all three: `demo-pass-2026`. The login page also has one-click buttons.

- `alice@demo.test` owns the shared welcome document
- `bob@demo.test` can edit it
- `carol@demo.test` can only view it

## Working end to end

- Create, rename, edit, autosave, reopen and delete documents
- Bold, italic, underline, three heading levels, bulleted and numbered lists, undo and redo
- Import `.docx`, `.md` and `.txt` as new documents, by button or by dropping the file
- Share by email with view or edit access, change it, or remove it
- Separate "My documents" and "Shared with me" lists
- Live editing: other people's words appear as they type, with their name at their cursor and "is typing" at the top
- Two people typing at once both keep their text, even through a dropped connection
- Version history with preview and restore
- Export to Markdown
- Email and password signup, and Google sign-in

## Incomplete or left out

- No email verification, password reset or invitation emails
- Images and tables are not kept on import
- No repeatable browser test

What I would build next is at the end of `ARCHITECTURE.md`.
