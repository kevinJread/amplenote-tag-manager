import { renderEmbedHTML } from "./embed.js";

const BACKUP_TAG = "tag-manager/backup";

const plugin = {
  // ---------- Entry points ----------

  appOption: {
    "Open Tag Manager": async function (app) {
      await app.openEmbed();
      await app.navigate(
        "https://www.amplenote.com/notes/plugins/" + app.context.pluginUUID
      );
    },
  },

  // ---------- Embed rendering ----------

  async renderEmbed(app) {
    return renderEmbedHTML();
  },

  // ---------- RPC handlers (called from embed via window.callAmplenotePlugin) ----------

  async onEmbedCall(app, action, ...args) {
    try {
      switch (action) {
        case "loadTags":
          return await this._loadTags(app);
        case "deleteTags":
          return await this._deleteTags(app, args[0]);
        case "mergeTags":
          return await this._mergeTags(app, args[0], args[1]);
        case "exportBackup":
          return await this._exportBackup(app, args[0]);
        case "exportMergeBackup":
          return await this._exportMergeBackup(app, args[0], args[1]);
        case "openNote":
          return await this._openNote(app, args[0]);
        default:
          throw new Error(`Unknown action: ${action}`);
      }
    } catch (err) {
      console.error("[tag-manager] onEmbedCall error", action, err);
      return { error: String(err && err.message ? err.message : err) };
    }
  },

  // ---------- Core logic ----------

  /**
   * Loads every note once and aggregates a tag -> notes map client-side.
   * Then unions with app.getTags() so orphan tags (in the global registry
   * but applied to zero notes) also show up — these are the ghosts that
   * accumulate from imports and never get cleaned up.
   *
   * Returns: [{ name, count, notes: [{ uuid, name, updated, created }] }, ...]
   */
  async _loadTags(app) {
    const noteHandles = await app.filterNotes({});
    const tagMap = new Map();

    let missingTagsField = false;
    for (const nh of noteHandles) {
      let tags = nh.tags;
      if (!Array.isArray(tags)) {
        missingTagsField = true;
        tags = [];
      }
      for (const tag of tags) {
        if (!tagMap.has(tag)) tagMap.set(tag, []);
        tagMap.get(tag).push({
          uuid: nh.uuid,
          name: nh.name || "(untitled)",
          updated: nh.updated || nh.created || 0,
          created: nh.created || 0,
        });
      }
    }

    // Fallback path: filterNotes didn't include tags. Use getTags + per-tag filterNotes.
    if (missingTagsField && tagMap.size === 0) {
      console.warn(
        "[tag-manager] filterNotes did not return tags; falling back to per-tag enumeration"
      );
      const tags = this._normalizeTagList(await app.getTags());
      for (const name of tags) {
        const handles = await app.filterNotes({ tag: name });
        tagMap.set(
          name,
          handles.map((nh) => ({
            uuid: nh.uuid,
            name: nh.name || "(untitled)",
            updated: nh.updated || nh.created || 0,
            created: nh.created || 0,
          }))
        );
      }
    }

    // Union with the global tag registry to surface orphan tags (count 0)
    try {
      const globalTags = this._normalizeTagList(await app.getTags());
      for (const tagName of globalTags) {
        if (!tagMap.has(tagName)) tagMap.set(tagName, []);
      }
    } catch (e) {
      console.warn("[tag-manager] getTags() unavailable; orphans won't be shown", e);
    }

    const result = [];
    for (const [name, notes] of tagMap.entries()) {
      notes.sort((a, b) => (b.updated || 0) - (a.updated || 0));
      result.push({ name, count: notes.length, notes });
    }
    return result;
  },

  /** Normalize whatever shape getTags() returns into a plain string[] */
  _normalizeTagList(tags) {
    if (!Array.isArray(tags)) return [];
    return tags
      .map((t) => (typeof t === "string" ? t : t && (t.name || t.text)))
      .filter((s) => typeof s === "string" && s.length > 0);
  },

  /**
   * Sanitize text pasted into the search box. When users copy a tag list from
   * Amplenote's UI, Material Icon names come through as plain text — most
   * commonly `more_horiz` (the "⋯" separator). This converts those to commas
   * and produces a clean CSV string the filter can consume.
   *
   * Example input:
   *   "3 more_horiz 4 more_horiz 6495edff more_horiz imported more_horiz"
   * Output:
   *   "3, 4, 6495edff, imported"
   *
   * Leaves text without `more_horiz` markers untouched.
   *
   * NOTE: the embed inlines an equivalent function (see `parsePastedTagSearch`
   * in embed.js). If you change the parsing here, mirror it there.
   */
  _parsePastedTagSearch(text) {
    if (typeof text !== "string") return text;
    if (!/\bmore_horiz\b/.test(text)) return text;
    return text
      .replace(/\bmore_horiz\b/g, ",")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .join(", ");
  },

  /**
   * Format whatever Amplenote returns for `updated`/`created` into YYYY-MM-DD.
   * Handles: numbers in Unix seconds, numbers in Unix milliseconds, ISO date
   * strings, Date instances, and falsy values. Returns "—" on anything
   * unrecognized rather than throwing.
   *
   * Heuristic for number vs ms: any sane Unix timestamp in seconds is < 1e12
   * (year 33658). Anything ≥ 1e12 must be milliseconds. This safely
   * disambiguates without needing to know Amplenote's exact format.
   */
  _formatDate(value) {
    if (!value) return "—";
    let d;
    if (value instanceof Date) {
      d = value;
    } else if (typeof value === "string") {
      d = new Date(value);
    } else if (typeof value === "number" && Number.isFinite(value)) {
      d = new Date(value < 1e12 ? value * 1000 : value);
    } else {
      return "—";
    }
    if (isNaN(d.getTime())) return "—";
    try {
      return d.toISOString().slice(0, 10);
    } catch (_) {
      return "—";
    }
  },

  /**
   * Removes the given tag names from every note that has them, then verifies
   * with app.getTags() that the tag is gone from the registry. Tags that
   * survive a second remove-pass are reported back as `lingering` so the user
   * knows the API couldn't fully clean them up.
   *
   * Returns: {
   *   removedTags:        how many of the requested tags are confirmed gone,
   *   removedFromNotes:   total (note, tag) removals performed,
   *   failures:           [{tag, note}] where removeNoteTag returned false,
   *   lingering:          tag names still present in app.getTags() after retry,
   * }
   */
  async _deleteTags(app, tagNames) {
    if (!Array.isArray(tagNames) || tagNames.length === 0) {
      return { removedTags: 0, removedFromNotes: 0, failures: [], lingering: [] };
    }

    let removedFromNotes = 0;
    const failures = [];

    const removePass = async (tag) => {
      const handles = await app.filterNotes({ tag });
      for (const nh of handles) {
        const ok = await app.removeNoteTag({ uuid: nh.uuid }, tag);
        if (ok) removedFromNotes++;
        else failures.push({ tag, note: nh.name || nh.uuid });
      }
    };

    // Pass 1: remove the tag from every currently-tagged note
    for (const tagName of tagNames) {
      await removePass(tagName);
    }

    // Verify against the global registry; orphans + race-condition survivors
    // get retried in pass 2
    let stillRegistered = new Set();
    try {
      stillRegistered = new Set(this._normalizeTagList(await app.getTags()));
    } catch (e) {
      console.warn("[tag-manager] getTags() unavailable; skipping verification", e);
      return {
        removedTags: tagNames.length - failures.length,
        removedFromNotes,
        failures,
        lingering: [],
      };
    }

    const survivors = tagNames.filter((t) => stillRegistered.has(t));

    // Pass 2: retry any tag the registry still knows about
    for (const tagName of survivors) {
      await removePass(tagName);
    }

    // Final verification
    let finalRegistered = new Set();
    try {
      finalRegistered = new Set(this._normalizeTagList(await app.getTags()));
    } catch (e) {
      finalRegistered = stillRegistered;
    }
    const lingering = tagNames.filter((t) => finalRegistered.has(t));

    return {
      removedTags: tagNames.length - lingering.length,
      removedFromNotes,
      failures,
      lingering,
    };
  },

  /**
   * Writes a backup note containing the given tags + their notes.
   * Returns: { uuid, url, name }
   */
  async _exportBackup(app, tagsData) {
    if (!Array.isArray(tagsData) || tagsData.length === 0) {
      throw new Error("No tags to back up");
    }

    const dateStr = new Date().toISOString().slice(0, 19).replace("T", " ");
    const dateSlug = new Date().toISOString().slice(0, 10);
    const noteName = `Tag Manager Backup ${dateSlug}`;

    const totalNotes = tagsData.reduce(
      (n, t) => n + (t.notes ? t.notes.length : 0),
      0
    );

    const lines = [];
    lines.push(`> Created: ${dateStr}`);
    lines.push(
      `> Tags backed up: **${tagsData.length}** — affecting **${totalNotes}** note references`
    );
    lines.push("");
    lines.push(
      "If you need to restore a tag, re-apply it to the listed notes. " +
        "The `tag-manager/backup` tag on this note will keep all your backups grouped."
    );
    lines.push("");

    for (const t of tagsData) {
      const notes = t.notes || [];
      lines.push(`## \`${t.name}\` (${notes.length})`);
      lines.push("");
      if (notes.length === 0) {
        lines.push("_No notes had this tag._");
        lines.push("");
        continue;
      }
      for (const n of notes) {
        const updated = this._formatDate(n.updated);
        const safeName = (n.name || "(untitled)").replace(/\]/g, "\\]");
        lines.push(
          `- [${safeName}](https://www.amplenote.com/notes/${n.uuid}) — updated ${updated}`
        );
      }
      lines.push("");
    }

    const noteUUID = await app.createNote(noteName, [BACKUP_TAG]);
    await app.insertNoteContent({ uuid: noteUUID }, lines.join("\n"));

    return {
      uuid: noteUUID,
      url: `https://www.amplenote.com/notes/${noteUUID}`,
      name: noteName,
    };
  },

  async _openNote(app, uuid) {
    await app.navigate(`https://www.amplenote.com/notes/${uuid}`);
    return true;
  },

  /**
   * Merges N source tags into a single target tag. For each note that has any
   * source tag, the target tag is added (idempotent) and the source is removed.
   * The target can be brand new, an existing tag, or even one of the sources.
   *
   * Returns: {
   *   target,
   *   sourcesProcessed,   // count of source tags considered (excludes target-equals-source no-op)
   *   affectedNotes,      // unique note UUIDs touched
   *   notesTagged,        // successful addNoteTag calls
   *   notesUntagged,      // successful removeNoteTag calls
   *   failures,           // [{ note, op: "add"|"remove", tag, error? }]
   *   lingering,          // source tag names still in registry after merge
   * }
   */
  async _mergeTags(app, sourceTagNames, targetTagName) {
    if (!Array.isArray(sourceTagNames) || sourceTagNames.length === 0) {
      throw new Error("No source tags selected for merge");
    }
    if (
      typeof targetTagName !== "string" ||
      !targetTagName.trim()
    ) {
      throw new Error("Target tag name is required");
    }
    const target = targetTagName.trim();

    // Tag-name sanity. Amplenote allows hierarchical tags via "/", but reject
    // obvious garbage so we don't write half-broken state.
    if (/[\n\r\t]/.test(target) || target.startsWith("/") || target.endsWith("/")) {
      throw new Error(`Invalid target tag name: "${target}"`);
    }

    let notesTagged = 0;
    let notesUntagged = 0;
    const failures = [];
    const affectedNoteUUIDs = new Set();
    const sourcesActuallyProcessed = sourceTagNames.filter((s) => s !== target);

    for (const source of sourcesActuallyProcessed) {
      const handles = await app.filterNotes({ tag: source });
      for (const nh of handles) {
        affectedNoteUUIDs.add(nh.uuid);
        const handle = { uuid: nh.uuid };

        // Step 1: tag with target (no-op if note already has it; addNoteTag is idempotent)
        try {
          const added = await app.addNoteTag(handle, target);
          if (added) notesTagged++;
        } catch (e) {
          failures.push({
            note: nh.name || nh.uuid,
            op: "add",
            tag: target,
            error: String(e && e.message ? e.message : e),
          });
          // If we can't add the target, skip removing the source — better to
          // leave the note with the source tag than drop it from the merge entirely.
          continue;
        }

        // Step 2: remove source
        const removed = await app.removeNoteTag(handle, source);
        if (removed) {
          notesUntagged++;
        } else {
          failures.push({ note: nh.name || nh.uuid, op: "remove", tag: source });
        }
      }
    }

    // Verify: sources should no longer be in the global tag registry
    let lingering = [];
    try {
      const remaining = new Set(this._normalizeTagList(await app.getTags()));
      lingering = sourcesActuallyProcessed.filter((t) => remaining.has(t));
    } catch (e) {
      console.warn("[tag-manager] getTags() unavailable post-merge", e);
    }

    return {
      target,
      sourcesProcessed: sourcesActuallyProcessed.length,
      affectedNotes: affectedNoteUUIDs.size,
      notesTagged,
      notesUntagged,
      failures,
      lingering,
    };
  },

  /**
   * Writes a backup note for a merge operation. Reuses BACKUP_TAG so all
   * Tag Manager backups (delete + merge) stay grouped.
   *
   * sourcesData: [{ name, count, notes: [{uuid, name, updated}] }]
   * targetTagName: the eventual target tag
   */
  async _exportMergeBackup(app, sourcesData, targetTagName) {
    if (!Array.isArray(sourcesData) || sourcesData.length === 0) {
      throw new Error("No source tags to back up");
    }
    if (typeof targetTagName !== "string" || !targetTagName.trim()) {
      throw new Error("Target tag name is required for backup");
    }
    const target = targetTagName.trim();

    const dateStr = new Date().toISOString().slice(0, 19).replace("T", " ");
    const dateSlug = new Date().toISOString().slice(0, 10);
    const noteName = `Tag Merge Backup ${dateSlug}`;

    const totalNotes = sourcesData.reduce(
      (n, t) => n + (t.notes ? t.notes.length : 0),
      0
    );

    const lines = [];
    lines.push(`> Created: ${dateStr}`);
    lines.push(
      `> Merge: **${sourcesData.length}** source tag${sourcesData.length === 1 ? "" : "s"} → target \`${target}\``
    );
    lines.push(`> Affected: **${totalNotes}** note reference${totalNotes === 1 ? "" : "s"}`);
    lines.push("");
    lines.push(
      `After this merge, every listed note carries the tag \`${target}\`. To roll back, ` +
        `re-apply each source tag to the notes in its section and remove \`${target}\` ` +
        `from those notes (if it wasn't originally there).`
    );
    lines.push("");

    for (const t of sourcesData) {
      const notes = t.notes || [];
      lines.push(`## \`${t.name}\` (${notes.length}) → \`${target}\``);
      lines.push("");
      if (notes.length === 0) {
        lines.push("_No notes had this tag — nothing to roll back._");
        lines.push("");
        continue;
      }
      for (const n of notes) {
        const updated = this._formatDate(n.updated);
        const safeName = (n.name || "(untitled)").replace(/\]/g, "\\]");
        lines.push(
          `- [${safeName}](https://www.amplenote.com/notes/${n.uuid}) — updated ${updated}`
        );
      }
      lines.push("");
    }

    const noteUUID = await app.createNote(noteName, [BACKUP_TAG]);
    await app.insertNoteContent({ uuid: noteUUID }, lines.join("\n"));

    return {
      uuid: noteUUID,
      url: `https://www.amplenote.com/notes/${noteUUID}`,
      name: noteName,
    };
  },
};

export default plugin;
