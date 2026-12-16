# Amplenote Tag Manager

An Amplenote plugin to audit, search, merge, and bulk-delete tags. Built for the all-too-common case of importing from Apple Notes, Evernote, or another tool and ending up with hundreds of single-use tags polluting your tag list — and useful afterwards as an ongoing tag-hygiene tool.

The plugin opens as a full-screen embed inside Amplenote, so it works on desktop, web, and mobile.

## Did we do something special?

From green tea to dirty chais; we're a weird bunch. A donation to our coffee club is always welcome.

[![Buy me a coffee](https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20coffee&emoji=&slug=coact&button_colour=BD5FFF&font_colour=ffffff&font_family=Poppins&outline_colour=000000&coffee_colour=FFDD00)](https://www.buymeacoffee.com/coact)


## Features

**Audit**
- 📋 Every tag in your account, with note counts: `tagName (N)`
- 👻 **Orphan tag detection** — tags in the global registry but applied to zero notes (the kind that survive imports) show up with `count: 0` and a distinct badge
- 🔎 **Live filter** by tag name (substring) or by a comma-separated list (exact match per term)
- 📋 **Paste tag headers directly** — copy a tag-list row from Amplenote (which comes through as `tag1 more_horiz tag2 more_horiz …`) and paste it into the search box; `more_horiz` is auto-stripped and replaced with commas
- ↕️ Sort by name (default) or count; click any tag row to expand and see every note that uses it with last-updated date

**Curate**
- ☑️ Click anywhere on a row to toggle its selection — full row is the hit target
- 🧷 Quick-select buttons: **1-note tags**, **orphan tags**, **all visible** (works alongside the filter to bulk-select any filtered subset)
- ↪️ Open any listed note in a new view straight from the embed

**Modify**
- 🗑️ **Bulk delete** — strip a tag from every note that has it (the notes themselves are never touched, only the tag metadata)
- 🔀 **Bulk merge** — collapse N source tags into a single target. Target can be brand new, an existing tag, or even one of the sources (which lets it act as a "rename" or "absorb-into-existing")
- 💾 **Backup-before-modify** — every destructive operation can write a markdown backup note (tagged `tag-manager/backup`) listing every affected tag and note for rollback
- ✅ **Registry verification** — after every delete/merge, the plugin re-queries `app.getTags()` and retries any tags that stubbornly remain; if Amplenote's API still won't drop one, it's reported in the toast by name

## Screenshots

_(Add screenshots after first install — capture the embed showing the tag list with mixed-count badges and a filtered view; the expanded note panel; the merge target dialog; the delete confirmation.)_

## Install (end-user)

See [INSTALL.md](./INSTALL.md) for step-by-step instructions. Two paths:

1. **Recommended:** install [Plugin Builder](https://www.amplenote.com/plugins/FZf22PXCKTRTB1tJwta1Nepq) (a.k.a. alloy-org/plugin-builder) and point it at this repo — updates flow in with one click.
2. **Manual:** copy the contents of `build/plugin.compiled.js` into the code block of a new note that also contains the required metadata table (template provided in `INSTALL.md`).

Once installed, run **Open Tag Manager** from the editor's `{` plugin menu, or from quick-open (`Cmd-O` / `Ctrl-O`).

## Develop

Requires Node 18+.

```bash
git clone https://github.com/kevinJread/amplenote-tag-manager
cd amplenote-tag-manager
npm install
npm test          # runs Jest against the mock Amplenote app — 56 tests
npm run build     # bundles lib/ → build/plugin.compiled.js
```

### Project layout

```
lib/
  plugin.js          # plugin actions: appOption, renderEmbed, onEmbedCall, and the
                     # action handlers (_loadTags, _deleteTags, _mergeTags,
                     # _exportBackup, _exportMergeBackup, _openNote). Also pure
                     # helpers _normalizeTagList, _formatDate, _parsePastedTagSearch.
  embed.js           # the embed UI — self-contained HTML + CSS + JS as a tagged
                     # template. Renders inside Amplenote's sandboxed iframe.
test/
  mock-app.js        # in-memory mock of the Amplenote app interface (filterNotes,
                     # getTags, addNoteTag, removeNoteTag, createNote,
                     # insertNoteContent, navigate, openEmbed, alert)
  plugin.test.js     # 56 unit tests for tag loading, deletion, merge, backup,
                     # date formatting, paste parsing, error dispatch
build/
  plugin.compiled.js # bundled IIFE expression (paste this into Amplenote)
esbuild.js           # build script: ESM → single-expression IIFE
.github/
  ISSUE_TEMPLATE/    # bug + feature templates
  V1_TRACKING_ISSUE.md  # historical v0.1.0 scope tracking
```

### How it works

The plugin exports three top-level actions:

- **`appOption["Open Tag Manager"]`** — runs `app.openEmbed()` then `app.navigate()` to open the embed full-screen. Action label is deliberately distinct from any plausible note title (which used to cause quick-open collisions).
- **`renderEmbed(app)`** — returns a self-contained HTML document. The embed runs inside a sandboxed iframe, so all CSS/JS lives inside that string (no host-app styling is inherited).
- **`onEmbedCall(app, action, ...args)`** — bridges the embed UI's `window.callAmplenotePlugin(action, ...args)` calls back to plugin code. Any thrown error is caught and returned as `{ error: "…" }` so the iframe surfaces a toast instead of crashing.

#### RPC actions exposed to the embed

| Action | Purpose |
|--------|---------|
| `loadTags` | One `filterNotes({})` call → aggregate tag→notes map → union with `getTags()` for orphan detection |
| `deleteTags(names[])` | Remove each tag from every tagged note. Verify with `getTags()`, retry survivors, report `lingering` if registry won't drop them |
| `mergeTags(sources[], target)` | For each tagged note: `addNoteTag(target)` (idempotent) → `removeNoteTag(source)`. Then same registry verification as delete |
| `exportBackup(tagsData)` | Write a markdown backup note tagged `tag-manager/backup` listing every tag and its notes |
| `exportMergeBackup(sourcesData, target)` | Same, with merge-aware rollback instructions |
| `openNote(uuid)` | `app.navigate()` to a note |

#### Embed UI

- Toolbar: title, search input, sort dropdown, refresh
- Action bar: select-visible checkbox, "Select 1-note", "Select orphans", "Orphans only" toggle, "Clear", selection counter, **Merge…**, **Backup & Delete**, **Delete**
- Tag list: full-row click toggles selection, expand button toggles a note panel showing every note with its last-updated date
- Modals: confirm-delete with affected-note count; merge target picker with datalist autocomplete + backup checkbox + live validation
- All operations show a result toast (success or red error) summarising counts, failures, and any lingering tags

### Tests

Tests use a hand-rolled mock of the Amplenote `app` interface (no jsdom needed — embed code isn't executed in tests; we only assert on the HTML it produces). 56 tests cover:

- Tag aggregation (fast path, per-tag fallback, orphan union from `getTags`)
- Delete with verification + retry, lingering report
- Merge: new-target, existing-target, target-equals-source, idempotent add, all validation paths, rollback semantics when `addNoteTag` fails, lingering report
- Backup markdown output: format, escape rules, all date input shapes (Unix seconds, Unix milliseconds, ISO strings, Date objects, missing)
- Date formatter and paste-cleanup parser: each handled directly via the plugin's pure helpers

## Roadmap

- Undo last operation from within the embed (using the most recent `tag-manager/backup` note)
- Hierarchical-tag awareness (warn when deleting a parent that has children)
- Saved presets for common cleanup patterns (e.g. "color-hex tags", "single-character tags")
- Keyboard shortcuts (j/k navigation, space to select, m to merge, etc.)

## Contributing

Issues and PRs welcome. Please `npm test` before opening a PR. Bug reports and feature requests should use the templates in `.github/ISSUE_TEMPLATE/`.

## License

MIT — see [LICENSE](./LICENSE).
