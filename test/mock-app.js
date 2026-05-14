// Minimal Amplenote app mock — covers the API surface the plugin uses.
// Build up a fake notebook and pass mockApp() to plugin methods.

export function mockApp({ notes = [], tags = null } = {}) {
  // notes: [{ uuid, name, tags: [...], updated, created }]
  const notesByUUID = new Map(notes.map((n) => [n.uuid, { ...n }]));
  const calls = {
    filterNotes: [],
    removeNoteTag: [],
    addNoteTag: [],
    createNote: [],
    insertNoteContent: [],
    navigate: [],
    openEmbed: 0,
    alert: [],
  };
  const createdNotes = [];

  const app = {
    context: { pluginUUID: "test-plugin-uuid" },

    async filterNotes(opts = {}) {
      calls.filterNotes.push(opts);
      let result = [...notesByUUID.values()];
      if (opts.tag) {
        // Replicate Amplenote's comma-separated AND semantics + ^ negation
        const tagParts = opts.tag.split(",");
        for (const part of tagParts) {
          const t = part.trim();
          if (t.startsWith("^")) {
            const neg = t.slice(1);
            result = result.filter((n) => !(n.tags || []).includes(neg));
          } else {
            result = result.filter((n) => (n.tags || []).includes(t));
          }
        }
      }
      // Return shallow copies so the plugin can't mutate our fixture
      return result.map((n) => ({ ...n, tags: [...(n.tags || [])] }));
    },

    async getTags() {
      if (tags) return tags;
      const set = new Set();
      for (const n of notesByUUID.values()) {
        for (const t of n.tags || []) set.add(t);
      }
      return [...set];
    },

    async removeNoteTag({ uuid }, tag) {
      calls.removeNoteTag.push({ uuid, tag });
      const note = notesByUUID.get(uuid);
      if (!note) return false;
      const before = (note.tags || []).length;
      note.tags = (note.tags || []).filter((t) => t !== tag);
      return note.tags.length < before || before === 0;
    },

    async addNoteTag({ uuid }, tag) {
      calls.addNoteTag.push({ uuid, tag });
      const note = notesByUUID.get(uuid);
      if (!note) return false;
      if (!note.tags) note.tags = [];
      if (!note.tags.includes(tag)) note.tags.push(tag);
      return true;
    },

    async createNote(name, tagsArg = []) {
      calls.createNote.push({ name, tags: tagsArg });
      const uuid = "new-" + (createdNotes.length + 1);
      const newNote = {
        uuid,
        name,
        tags: [...tagsArg],
        created: Math.floor(Date.now() / 1000),
        updated: Math.floor(Date.now() / 1000),
        content: "",
      };
      notesByUUID.set(uuid, newNote);
      createdNotes.push(newNote);
      return uuid;
    },

    async insertNoteContent({ uuid }, content) {
      calls.insertNoteContent.push({ uuid, content });
      const note = notesByUUID.get(uuid);
      if (note) note.content = (note.content || "") + content;
    },

    async openEmbed() {
      calls.openEmbed++;
    },

    async navigate(url) {
      calls.navigate.push(url);
      return true;
    },

    async alert(msg, opts) {
      calls.alert.push({ msg, opts });
      return null;
    },
  };

  return { app, calls, getNotes: () => [...notesByUUID.values()], getCreatedNotes: () => createdNotes };
}
