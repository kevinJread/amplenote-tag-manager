# Changelog

All notable changes to Tag Manager are tracked here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning follows [SemVer](https://semver.org/).

## [0.4.0] — 2026-05-14

### Added
- **Tag merge.** New "Merge…" button + two-step modal. Select N source tags, pick a target (existing tag via autocomplete or a brand-new name), and the plugin runs `addNoteTag(target)` + `removeNoteTag(source)` for every affected note. Target may equal one of the sources (treated as a no-op for that source, useful for "absorb-into-existing"). Includes its own backup flow (`Tag Merge Backup …` note tagged `tag-manager/backup`).
- **Orphan tag handling.** `_loadTags` now unions note-aggregated tags with `app.getTags()`, so tags that live in the registry but apply to zero notes are visible (red `0` badge). New quick-select button **Select orphans** and toggle filter **Orphans only**.
- **Registry verification.** Every delete and merge calls `app.getTags()` after the main pass, retries any surviving tags, and reports remaining "lingering" tags by name in the toast. Closes the gap where `removeNoteTag` succeeds-per-note but the global tag registry doesn't immediately reflect it.
- **CSV paste-cleanup in the search bar.** Paste a tag-header row from Amplenote (which surfaces icon names like `more_horiz` as plain text) and the plugin auto-strips `more_horiz` and rejoins the tokens with commas. The filter then switches to exact-match per term — so 11 pasted tag names show exactly the matching 11 rows.
- **Click anywhere on a row to select.** Full-row click toggles the checkbox. Expand button and note links retain their own behaviors. Cursor turns `pointer` on hover.
- **`_formatDate` helper.** Handles every shape Amplenote returns for note timestamps (Unix seconds, Unix milliseconds, ISO string, `Date` instance, falsy) — never throws.

### Changed
- **Default sort is alphabetical** (`name-asc`). Count-asc was useful for the very first cleanup pass; for ongoing audit, alphabetical scans easier.
- **`appOption` label is now `"Open Tag Manager"`** instead of `"Tag Manager"`, so quick-open never confuses the action with the plugin source note (which is typically also named "Tag Manager").
- Action-bar buttons rearranged with merge sitting beside delete; "Select 1-note tags" tightened to strict `count === 1` (was `<= 1`, which conflated 1-note with orphan).

### Fixed
- **`RangeError: Invalid time value`** thrown on every Backup-and-Delete and Merge-with-backup. Caused by `new Date(n.updated * 1000).toISOString()` assuming seconds-since-epoch when Amplenote sometimes returns milliseconds (or an ISO string). All backup paths now route through `_formatDate`.
- **Visible dates in the expanded note panel.** Same `* 1000` bug in the embed's `fmtDate` had been silently rendering `"—"` for every date; users with millisecond timestamps now see real `YYYY-MM-DD` strings.
- **Markdown table in INSTALL.md.** The old "paste this markdown table" instruction relied on Amplenote auto-parsing pasted markdown — which it doesn't. Users hit `Invalid plugin configuration key: "|-|-"` and friends. Install now directs users to insert a native Amplenote table via `/table`.

### Tests
- Suite grew from 16 → 56 (40 new, mostly around merge, orphan handling, date formatting, paste parsing, and registry verification).

## [0.3.0] — internal release

### Added
- Tag merge feature (see v0.4.0 entry above for description).

## [0.2.0] — internal release

### Added
- Orphan tag detection and "Orphans only" filter.
- Registry verification on delete with retry pass.

### Changed
- Default sort to alphabetical.

## [0.1.0] — 2026-05-13

### Added
- Initial release.
- `appOption` entry point opening a full-screen embed.
- Tag list with note counts, expandable per-tag note view, search filter, count-asc default sort.
- Bulk delete of selected tags with backup-before-delete option.
- Backup notes tagged `tag-cleaner/backup` (now `tag-manager/backup` since v0.4.0).
- 16 unit tests.
