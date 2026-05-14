# Amplenote Tag Manager

An Amplenote plugin to audit, search, and bulk-delete tags. Built for the all-too-common case of importing from Apple Notes, Evernote, or another tool and ending up with hundreds of single-use tags polluting your tag list.

## Features

- 📋 **Lists every tag** in your account with note counts — `tagName (N)`
- 🔎 **Live filter** by tag name
- ↕️ **Sort** by count (orphans first) or name
- 🧷 **One-click "Select 1-note tags"** for fast cleanup of imports
- 📂 **Click a tag to expand** — shows every note that uses it, with last-updated date and a link to open it
- ☑️ **Multi-select + bulk delete** — remove a tag from every note in one go
- 💾 **Backup-before-delete** — writes a markdown note listing every deleted tag and its notes, tagged `tag-manager/backup`, so you can re-tag if you change your mind
- 🛡️ Notes themselves are never touched — only the tag metadata is removed

The plugin opens as a full-screen embed inside Amplenote, so it works on desktop, web, and mobile.

## Screenshots

_(Add screenshots after first install — the embed renders the toolbar, tag list with counts, expandable note details, and a confirm dialog.)_

## Install (end-user)

See [INSTALL.md](./INSTALL.md) for step-by-step instructions. Two paths:

1. **Recommended:** install the [GitHub Developers Plugin](https://www.amplenote.com/plugins/FZf22PXCKTRTB1tJwta1Nepq) (a.k.a. alloy-org/plugin-builder) and point it at this repo — updates flow in with one click.
2. **Manual:** copy the contents of `build/plugin.compiled.js` into the code block of a new note that also contains a metadata table (template provided in `INSTALL.md`).

Once installed, run **Tag Manager** from the quick-open menu (`Cmd-O` / `Ctrl-O`) or your app menu.

## Develop

Requires Node 18+.

```bash
git clone <this-repo>
cd amplenote-tag-manager
npm install
npm test          # runs Jest against the mock Amplenote app
npm run build     # bundles lib/ → build/plugin.compiled.js
```

### Project layout

```
lib/
  plugin.js          # the plugin actions (appOption, renderEmbed, onEmbedCall)
  embed.js           # the embed UI — HTML + CSS + JS as a tagged template
test/
  mock-app.js        # in-memory mock of the Amplenote app interface
  plugin.test.js     # unit tests for tag loading, deletion, backup, dispatch
build/
  plugin.compiled.js # bundled IIFE expression (the thing you paste into Amplenote)
esbuild.js           # the build script
```

### How it works

- `appOption["Tag Manager"]` calls `app.openEmbed()` then `app.navigate()` to open the embed full-screen.
- `renderEmbed` returns a self-contained HTML document (the embed runs in a sandboxed iframe, so all CSS/JS lives in that string).
- The embed talks to the host via `window.callAmplenotePlugin(action, ...args)`, which round-trips through `onEmbedCall`. Supported actions:
  - `loadTags` — single `app.filterNotes({})` call, aggregates tag → notes client-side. Falls back to per-tag `filterNotes` if the host doesn't return tags in note handles.
  - `deleteTags(names[])` — iterates `app.removeNoteTag` for every (note, tag) pair.
  - `exportBackup(tagsData)` — creates a markdown note tagged `tag-manager/backup`.
  - `openNote(uuid)` — `app.navigate` to a note.
- All errors are caught in `onEmbedCall` and returned as `{ error }` so the embed can surface them as a toast rather than blow up the iframe.

### Tests

Tests use a hand-rolled mock of the Amplenote `app` interface (no jsdom needed — `renderEmbed` just returns a string). Cover:
- Tag aggregation (fast path and per-tag fallback)
- Sort ordering of notes within a tag
- Bulk-delete across multiple tags
- Backup note creation, markdown escaping
- Error handling for unknown actions and rejected promises

## Roadmap

- Tag rename (merge tag A into tag B across all notes)
- Hierarchical tag awareness (warn when deleting a parent that has children)
- Undo last delete from within the embed (using the most recent backup note)
- Sharable presets for "1-note import junk" patterns

## License

MIT — see [LICENSE](./LICENSE).

## Contributing

Issues and PRs welcome. Please run `npm test` before opening a PR.
