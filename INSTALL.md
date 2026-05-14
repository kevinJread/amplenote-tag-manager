# Installing Tag Manager in Amplenote

You need an Amplenote account that allows plugins. Pick one of the two install paths.

---

## Option A — GitHub sync (recommended)

Best for any plugin you intend to keep iterating on.

1. In Amplenote, install [**Plugin Builder**](https://www.amplenote.com/plugins/FZf22PXCKTRTB1tJwta1Nepq) (a.k.a. the "GitHub Developers Plugin"). Go to **Settings → Plugins → Add a plugin** and search for "Plugin Builder".
2. Create a new, empty note named **Tag Manager** (the name will be visible in the quick-open menu).
3. Open that note, run Plugin Builder, and paste the URL of this repo (e.g. `https://github.com/kevinJread/amplenote-tag-manager`). It will fetch + bundle the source and write the metadata table and code block into the note for you.
4. Go to **Settings → Plugins**, find your "Tag Manager" note in the dropdown next to "Add a plugin", and click **Add Plugin**.
5. Open quick-open (`Cmd-O` / `Ctrl-O`) and search for **Tag Manager**.

When the repo updates, run Plugin Builder again from the same note to refresh.

---

## Option B — Manual paste

Use this when you don't want to install another plugin first, or you're tweaking the code locally.

1. Build the bundle locally: `npm install && npm run build`. This produces `build/plugin.compiled.js`.
2. In Amplenote, create a new note named **Tag Manager**.
3. **Insert a native Amplenote table at the top of the note.** Type `/table` (or use the toolbar's table button) and pick a **2-column, 4-row** table. _Do not paste a markdown table as text — Amplenote won't convert it, and the plugin parser will read the raw pipes as broken configuration keys._
4. Fill in the table rows exactly:

   | Left cell | Right cell |
   |---|---|
   | `name` | `Tag Manager` |
   | `description` | `Audit, search, and bulk-delete tags across your notes.` |
   | `icon` | `label_off` |
   | `instructions` | `Open quick-open (Cmd/Ctrl-O) and run "Tag Manager".` |

   (If the table insert adds a header row, just leave it blank or label the columns "Field" / "Value" — it won't affect the plugin.)
5. Below the table, **insert a JavaScript code block.** Type ` ``` ` then `js` and Enter, or use the toolbar's code-block option and pick `js` as the language.
6. Open `build/plugin.compiled.js`, copy the entire file contents, and paste them inside the JS code block.
7. Watch for the **green plugin icon** at the top of the note. Red = the code block didn't compile (check the browser DevTools console for the error).
8. Go to **Settings → Plugins**, pick **Tag Manager** from the dropdown, click **Add Plugin**.
9. Open quick-open (`Cmd-O` / `Ctrl-O`) and run **Tag Manager**.

---

## Using the plugin

1. Run **Tag Manager** from quick-open. A full-screen embed opens with a list of every tag and its note count.
2. **Triage:**
   - Sort by **Count ↑** to surface orphan tags (the most common Apple Notes import junk).
   - Use the search box for a specific tag prefix.
   - Click the **▸** on any tag to see the notes that use it. Click a note title to jump to it in a new tab.
3. **Cleanup:**
   - Tick tags individually, or hit **Select 1-note tags** for fast bulk selection.
   - **Backup & Delete** writes a markdown backup note (tagged `tag-manager/backup`) before removing the tags. **Delete** skips the backup.
   - You'll see a confirmation showing exactly how many notes will be affected, except when no notes are at risk (e.g. all selected tags are 0-count) — those go through silently.
4. Refresh the list anytime via the **↻ Refresh** button.

## Recovering a deleted tag

Backups are plain markdown notes. Find them via the `tag-manager/backup` tag — each lists the original tag names and links to every affected note. To restore, open a backup and re-apply the tag (manually or via another plugin) to the listed notes.

## Troubleshooting

- **Red plugin icon** in the plugin note: the code block isn't compiling. Open browser DevTools → Console for the parse error. Most common cause is a missing/extra character when pasting — re-paste from `build/plugin.compiled.js`.
- **"Tag Manager" doesn't show up in quick-open:** confirm you clicked **Add Plugin** in Settings → Plugins. The plugin needs to be enabled separately from existing in a note.
- **Embed shows "Loading tags…" forever:** open DevTools → Console. The plugin logs errors prefixed `[tag-manager]`.
- **A tag won't delete (shows up under "failures"):** Amplenote's `removeNoteTag` returns `false` for shared tags from a shared notebook. That's intentional — you can't unilaterally remove a tag that another user is using.
