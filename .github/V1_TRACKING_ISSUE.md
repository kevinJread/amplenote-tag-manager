# [tracking] v0.1.0 — initial release

This issue tracks the v1 feature set that was scoped before the first commit.

## Goals

Make it easy to clean up the long tail of useless tags that import processes (Apple Notes, Evernote, etc.) create. The plugin opens a full-screen embed listing every tag with its note count, supports filtering/sorting, and lets the user bulk-delete tags with an optional pre-delete backup.

## In scope for v0.1.0

- [x] List every tag in the account with its note count
- [x] Click a tag to expand its list of notes (title + last-updated date)
- [x] Open a note from the list in a new view (`app.navigate`)
- [x] Live filter by tag-name substring
- [x] Sort: count ↑ (default — orphans first), count ↓, name A→Z, name Z→A
- [x] Multi-select tags + bulk delete
- [x] "Select 1-note tags" quick action
- [x] Pre-delete backup note (tagged `tag-manager/backup`)
- [x] Skip confirmation when no notes are at risk (all selected tags have 0 affected notes)
- [x] Surface partial failures (e.g. shared tags that can't be removed)
- [x] Works on desktop, web, and mobile via `app.openEmbed`
- [x] Unit tests against a mocked Amplenote app
- [x] `npm run build` produces a paste-able IIFE bundle
- [x] Compatible with alloy-org/plugin-builder for GitHub sync

## Out of scope for v0.1.0 (see future issues)

- Tag rename / merge (move A's notes onto B)
- Hierarchical-tag awareness (warn before deleting a parent with children)
- Undo last delete from inside the embed (currently: re-tag manually using the backup note)
- "Useless tag" presets (e.g. matches `imported`, `inbox-N`, single-character tags)

## Acceptance

- [ ] Plugin installs cleanly via Plugin Builder
- [ ] Plugin installs cleanly via manual paste
- [ ] Plugin runs without errors against a real account with at least 200 tags
- [ ] Bulk delete of 10+ tags completes in under 30s for an account with ~1000 notes
- [ ] Backup note is created before any destructive operation
