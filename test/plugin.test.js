import { mockApp } from "./mock-app.js";
import plugin from "../lib/plugin.js";

const FIXTURES = [
  {
    uuid: "n1",
    name: "Recipe ideas",
    tags: ["recipes", "cooking", "imported"],
    updated: 1_700_000_000,
    created: 1_600_000_000,
  },
  {
    uuid: "n2",
    name: "Sourdough log",
    tags: ["recipes", "cooking"],
    updated: 1_710_000_000,
    created: 1_650_000_000,
  },
  {
    uuid: "n3",
    name: "Random thought",
    tags: ["imported"],
    updated: 1_690_000_000,
    created: 1_690_000_000,
  },
  {
    uuid: "n4",
    name: "Untagged",
    tags: [],
    updated: 1_705_000_000,
    created: 1_705_000_000,
  },
  {
    uuid: "n5",
    name: "Singleton",
    tags: ["orphan-tag"],
    updated: 1_650_000_000,
    created: 1_650_000_000,
  },
];

describe("onEmbedCall dispatch", () => {
  test("returns an error object for unknown actions instead of throwing", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(app, "nope");
    expect(result).toHaveProperty("error");
    expect(result.error).toMatch(/Unknown action/);
  });

  test("catches thrown errors and returns them as { error }", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    app.filterNotes = async () => { throw new Error("boom"); };
    const result = await plugin.onEmbedCall(app, "loadTags");
    expect(result.error).toBe("boom");
  });
});

describe("loadTags", () => {
  test("aggregates tag counts from filterNotes in one pass", async () => {
    const { app, calls } = mockApp({ notes: FIXTURES });
    const tags = await plugin.onEmbedCall(app, "loadTags");

    // Should only have called filterNotes once (no per-tag fallback needed)
    expect(calls.filterNotes).toHaveLength(1);
    expect(calls.filterNotes[0]).toEqual({});

    const byName = Object.fromEntries(tags.map((t) => [t.name, t]));
    expect(byName["recipes"].count).toBe(2);
    expect(byName["cooking"].count).toBe(2);
    expect(byName["imported"].count).toBe(2);
    expect(byName["orphan-tag"].count).toBe(1);
    expect(byName).not.toHaveProperty("");
  });

  test("includes note name and updated timestamp on each tagged note", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    const tags = await plugin.onEmbedCall(app, "loadTags");
    const recipes = tags.find((t) => t.name === "recipes");
    expect(recipes.notes.map((n) => n.uuid).sort()).toEqual(["n1", "n2"]);
    const n2 = recipes.notes.find((n) => n.uuid === "n2");
    expect(n2.name).toBe("Sourdough log");
    expect(n2.updated).toBe(1_710_000_000);
  });

  test("sorts notes within a tag by updated descending", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    const tags = await plugin.onEmbedCall(app, "loadTags");
    const recipes = tags.find((t) => t.name === "recipes");
    expect(recipes.notes[0].uuid).toBe("n2"); // newer
    expect(recipes.notes[1].uuid).toBe("n1");
  });

  test("falls back to per-tag enumeration when noteHandles lack tags", async () => {
    // Build a mock where filterNotes({}) returns notes with NO `tags` field,
    // but filterNotes({ tag }) still works (Amplenote-shaped lookup).
    const { app } = mockApp({
      notes: FIXTURES,
      tags: ["recipes", "cooking", "imported", "orphan-tag"],
    });
    const callLog = [];
    const realFilter = app.filterNotes.bind(app);
    app.filterNotes = async (opts) => {
      callLog.push(opts);
      const result = await realFilter(opts);
      if (!opts || !opts.tag) {
        // Strip tags to force the plugin into the fallback path
        return result.map(({ tags, ...rest }) => rest);
      }
      return result;
    };
    const tags = await plugin.onEmbedCall(app, "loadTags");
    // First call: filterNotes({}) (the fast path attempt).
    // Then for each enumerated tag: filterNotes({ tag }).
    expect(callLog.length).toBeGreaterThan(1);
    expect(callLog[0]).toEqual({});
    const byName = Object.fromEntries(tags.map((t) => [t.name, t]));
    expect(byName["recipes"].count).toBe(2);
    expect(byName["orphan-tag"].count).toBe(1);
  });
});

describe("deleteTags", () => {
  test("removes a tag from every note it appears on", async () => {
    const { app, calls, getNotes } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(app, "deleteTags", ["imported"]);
    expect(result.removedFromNotes).toBe(2);
    expect(result.removedTags).toBe(1);
    expect(result.failures).toEqual([]);

    const allTags = getNotes().flatMap((n) => n.tags || []);
    expect(allTags).not.toContain("imported");
    // Other tags remain
    expect(allTags).toContain("recipes");
    expect(allTags).toContain("cooking");
  });

  test("removes multiple tags in one call", async () => {
    const { app, getNotes } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(app, "deleteTags", ["imported", "orphan-tag"]);
    expect(result.removedTags).toBe(2);
    expect(result.removedFromNotes).toBe(3); // n1+n3 for imported, n5 for orphan-tag

    const allTags = getNotes().flatMap((n) => n.tags || []);
    expect(allTags).not.toContain("imported");
    expect(allTags).not.toContain("orphan-tag");
  });

  test("handles empty input gracefully", async () => {
    const { app, calls } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(app, "deleteTags", []);
    expect(result.removedTags).toBe(0);
    expect(result.removedFromNotes).toBe(0);
    expect(calls.filterNotes).toHaveLength(0);
  });

  test("records failures when removeNoteTag returns false", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    app.removeNoteTag = async () => false; // simulate shared tag
    const result = await plugin.onEmbedCall(app, "deleteTags", ["recipes"]);
    expect(result.removedFromNotes).toBe(0);
    expect(result.failures.length).toBe(2);
  });
});

describe("exportBackup", () => {
  test("creates a tagged backup note with markdown links to each note", async () => {
    const { app, calls, getCreatedNotes } = mockApp({ notes: FIXTURES });
    const tagsData = [
      {
        name: "imported",
        count: 2,
        notes: [
          { uuid: "n1", name: "Recipe ideas", updated: 1_700_000_000 },
          { uuid: "n3", name: "Random thought", updated: 1_690_000_000 },
        ],
      },
    ];
    const result = await plugin.onEmbedCall(app, "exportBackup", tagsData);

    expect(calls.createNote).toHaveLength(1);
    expect(calls.createNote[0].tags).toEqual(["tag-manager/backup"]);
    expect(result.uuid).toMatch(/^new-/);
    expect(result.url).toContain(result.uuid);

    const [created] = getCreatedNotes();
    expect(created.content).toContain("## `imported` (2)");
    expect(created.content).toContain("Recipe ideas");
    expect(created.content).toContain("Random thought");
    expect(created.content).toMatch(/https:\/\/www\.amplenote\.com\/notes\/n1/);
  });

  test("escapes closing brackets in note names so markdown links don't break", async () => {
    const { app, getCreatedNotes } = mockApp({ notes: [] });
    const tagsData = [
      {
        name: "weird",
        count: 1,
        notes: [{ uuid: "x1", name: "Has ] bracket", updated: 1_700_000_000 }],
      },
    ];
    await plugin.onEmbedCall(app, "exportBackup", tagsData);
    const [created] = getCreatedNotes();
    expect(created.content).toContain("Has \\] bracket");
  });

  test("throws when given no tags to back up", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(app, "exportBackup", []);
    expect(result.error).toMatch(/No tags to back up/);
  });
});

describe("openNote", () => {
  test("navigates to the note URL", async () => {
    const { app, calls } = mockApp({ notes: FIXTURES });
    await plugin.onEmbedCall(app, "openNote", "n2");
    expect(calls.navigate).toEqual(["https://www.amplenote.com/notes/n2"]);
  });
});

describe("appOption entry point", () => {
  test("opens embed and navigates to the plugin's full-screen view", async () => {
    const { app, calls } = mockApp({ notes: FIXTURES });
    await plugin.appOption["Tag Manager"](app);
    expect(calls.openEmbed).toBe(1);
    expect(calls.navigate[0]).toContain("/plugins/test-plugin-uuid");
  });
});

describe("renderEmbed", () => {
  test("returns valid-looking HTML containing the toolbar and script", async () => {
    const { app } = mockApp({ notes: [] });
    const html = await plugin.renderEmbed(app);
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("Tag Manager");
    expect(html).toContain("callAmplenotePlugin");
    // The embed self-bootstraps loadTags
    expect(html).toContain("loadTags");
  });
});
