import { renderEmbedHTML } from "./embed.js";

const BACKUP_TAG = "tag-manager/backup";

const plugin = {
  // ---------- Entry points ----------

  appOption: {
    "Tag Manager": async function (app) {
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
        case "exportBackup":
          return await this._exportBackup(app, args[0]);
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
   * Returns: [{ name, count, notes: [{ uuid, name, updated, created }] }, ...]
   */
  async _loadTags(app) {
    const noteHandles = await app.filterNotes({});
    const tagMap = new Map();

    let missingTagsField = false;
    for (const nh of noteHandles) {
      let tags = nh.tags;

      // Defensive: if filterNotes returned bare handles without tags, hydrate one.
      // (Don't do this in a loop — it would be N+1. Just flag it so we can warn.)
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
      const tags = await app.getTags();
      for (const t of tags) {
        const name = typeof t === "string" ? t : t.name || t.text;
        if (!name) continue;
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

    const result = [];
    for (const [name, notes] of tagMap.entries()) {
      // Stable sort within tag: most recently updated first
      notes.sort((a, b) => (b.updated || 0) - (a.updated || 0));
      result.push({ name, count: notes.length, notes });
    }
    return result;
  },

  /**
   * Removes the given tag names from every note that has them.
   * Returns: { removedTags: number, removedFromNotes: number, failures: [{tag, note}] }
   */
  async _deleteTags(app, tagNames) {
    if (!Array.isArray(tagNames) || tagNames.length === 0) {
      return { removedTags: 0, removedFromNotes: 0, failures: [] };
    }

    let removedFromNotes = 0;
    const failures = [];
    const tagsRemoved = new Set();

    for (const tagName of tagNames) {
      const handles = await app.filterNotes({ tag: tagName });
      let removedAny = false;

      for (const nh of handles) {
        const ok = await app.removeNoteTag({ uuid: nh.uuid }, tagName);
        if (ok) {
          removedFromNotes++;
          removedAny = true;
        } else {
          failures.push({ tag: tagName, note: nh.name || nh.uuid });
        }
      }

      if (removedAny || handles.length === 0) {
        tagsRemoved.add(tagName);
      }
    }

    return {
      removedTags: tagsRemoved.size,
      removedFromNotes,
      failures,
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
        const updated = n.updated
          ? new Date(n.updated * 1000).toISOString().slice(0, 10)
          : "—";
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
};

export default plugin;
