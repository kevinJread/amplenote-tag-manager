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

    // Should have called filterNotes once (no per-tag fallback needed),
    // plus one getTags() for orphan union
    const filterNotesAll = calls.filterNotes.filter(
      (o) => !o || Object.keys(o).length === 0
    );
    expect(filterNotesAll).toHaveLength(1);

    const byName = Object.fromEntries(tags.map((t) => [t.name, t]));
    expect(byName["recipes"].count).toBe(2);
    expect(byName["cooking"].count).toBe(2);
    expect(byName["imported"].count).toBe(2);
    expect(byName["orphan-tag"].count).toBe(1);
  });

  test("includes orphan tags (in getTags() but applied to zero notes)", async () => {
    // Notes only carry "recipes"; the registry knows about "ghost-tag" too
    const notes = [{ uuid: "n1", name: "A", tags: ["recipes"], updated: 1 }];
    const { app } = mockApp({
      notes,
      tags: ["recipes", "ghost-tag", "another-ghost"],
    });
    const tags = await plugin.onEmbedCall(app, "loadTags");
    const byName = Object.fromEntries(tags.map((t) => [t.name, t]));
    expect(byName["recipes"].count).toBe(1);
    expect(byName["ghost-tag"].count).toBe(0);
    expect(byName["ghost-tag"].notes).toEqual([]);
    expect(byName["another-ghost"].count).toBe(0);
  });

  test("survives getTags() throwing — falls back to note-aggregated tags only", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    app.getTags = async () => { throw new Error("offline"); };
    const tags = await plugin.onEmbedCall(app, "loadTags");
    // Should still return the 4 tags found on notes
    expect(tags.length).toBe(4);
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
        return result.map(({ tags, ...rest }) => rest);
      }
      return result;
    };
    const tags = await plugin.onEmbedCall(app, "loadTags");
    expect(callLog.length).toBeGreaterThan(1);
    expect(callLog[0]).toEqual({});
    const byName = Object.fromEntries(tags.map((t) => [t.name, t]));
    expect(byName["recipes"].count).toBe(2);
    expect(byName["orphan-tag"].count).toBe(1);
  });
});

describe("deleteTags", () => {
  test("removes a tag from every note it appears on", async () => {
    const { app, getNotes } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(app, "deleteTags", ["imported"]);
    expect(result.removedFromNotes).toBe(2);
    expect(result.removedTags).toBe(1);
    expect(result.failures).toEqual([]);
    expect(result.lingering).toEqual([]);

    const allTags = getNotes().flatMap((n) => n.tags || []);
    expect(allTags).not.toContain("imported");
    expect(allTags).toContain("recipes");
    expect(allTags).toContain("cooking");
  });

  test("removes multiple tags in one call", async () => {
    const { app, getNotes } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(app, "deleteTags", ["imported", "orphan-tag"]);
    expect(result.removedTags).toBe(2);
    expect(result.removedFromNotes).toBe(3);
    expect(result.lingering).toEqual([]);

    const allTags = getNotes().flatMap((n) => n.tags || []);
    expect(allTags).not.toContain("imported");
    expect(allTags).not.toContain("orphan-tag");
  });

  test("handles empty input gracefully", async () => {
    const { app, calls } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(app, "deleteTags", []);
    expect(result.removedTags).toBe(0);
    expect(result.removedFromNotes).toBe(0);
    expect(result.lingering).toEqual([]);
    expect(calls.filterNotes).toHaveLength(0);
  });

  test("records failures when removeNoteTag returns false", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    app.removeNoteTag = async () => false;
    const result = await plugin.onEmbedCall(app, "deleteTags", ["recipes"]);
    expect(result.removedFromNotes).toBe(0);
    expect(result.failures.length).toBeGreaterThan(0);
  });

  test("retries removal when a tag still appears in getTags() after pass 1", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    const removeCalls = [];
    // First call to removeNoteTag for any (note, tag) returns false; subsequent calls succeed.
    const tried = new Set();
    app.removeNoteTag = async ({ uuid }, tag) => {
      const key = uuid + "/" + tag;
      removeCalls.push(key);
      if (!tried.has(key)) {
        tried.add(key);
        return false; // simulate transient failure
      }
      // Actually mutate the underlying note so getTags reflects the change
      return true;
    };
    // We don't need getTags to lie — since removeNoteTag returns true on retry
    // but doesn't actually mutate, getTags still shows the tag (because the mock
    // computes it from notes). Override getTags so it reports the tag as gone
    // only after pass 2.
    let getTagsCalls = 0;
    app.getTags = async () => {
      getTagsCalls++;
      // Pass 1 verification: tag still there → triggers retry
      // Pass 2 verification: tag now gone
      return getTagsCalls === 1 ? ["recipes"] : [];
    };
    const result = await plugin.onEmbedCall(app, "deleteTags", ["recipes"]);
    // Two passes should have been performed
    expect(getTagsCalls).toBeGreaterThanOrEqual(2);
    expect(result.lingering).toEqual([]);
    expect(result.removedTags).toBe(1);
  });

  test("reports lingering tags when the registry refuses to drop them", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    // Stubborn tag: getTags always reports "imported" as present, no matter
    // how many times we remove it.
    app.getTags = async () => ["recipes", "cooking", "imported", "orphan-tag"];
    const result = await plugin.onEmbedCall(app, "deleteTags", ["imported"]);
    expect(result.lingering).toEqual(["imported"]);
    expect(result.removedTags).toBe(0);
    // First-pass note removal should still have happened
    expect(result.removedFromNotes).toBeGreaterThan(0);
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

describe("mergeTags", () => {
  test("merges two sources into a brand-new target tag", async () => {
    const { app, getNotes } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(
      app,
      "mergeTags",
      ["recipes", "cooking"],
      "food"
    );

    expect(result.target).toBe("food");
    expect(result.sourcesProcessed).toBe(2);
    expect(result.affectedNotes).toBe(2); // n1, n2
    expect(result.lingering).toEqual([]);
    expect(result.failures).toEqual([]);

    const notes = getNotes();
    const n1 = notes.find((n) => n.uuid === "n1");
    const n2 = notes.find((n) => n.uuid === "n2");
    expect(n1.tags).toContain("food");
    expect(n1.tags).not.toContain("recipes");
    expect(n1.tags).not.toContain("cooking");
    expect(n2.tags).toContain("food");
    expect(n2.tags).not.toContain("recipes");
  });

  test("merges into an existing tag without losing its existing notes", async () => {
    // recipes is on n1, n2; cooking is on n1, n2 → merge {recipes} into cooking
    const { app, getNotes } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(
      app,
      "mergeTags",
      ["recipes"],
      "cooking"
    );
    expect(result.target).toBe("cooking");
    const notes = getNotes();
    expect(notes.find((n) => n.uuid === "n1").tags).toContain("cooking");
    expect(notes.find((n) => n.uuid === "n1").tags).not.toContain("recipes");
    expect(notes.find((n) => n.uuid === "n2").tags).toContain("cooking");
  });

  test("handles target equal to one of the sources (skips that source as no-op)", async () => {
    const { app, getNotes } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(
      app,
      "mergeTags",
      ["recipes", "cooking"],
      "recipes"
    );
    // "recipes" itself shouldn't be counted as processed (it's the target)
    expect(result.sourcesProcessed).toBe(1);
    expect(result.target).toBe("recipes");
    const notes = getNotes();
    // n1 and n2 should retain "recipes" and lose "cooking"
    expect(notes.find((n) => n.uuid === "n1").tags).toContain("recipes");
    expect(notes.find((n) => n.uuid === "n1").tags).not.toContain("cooking");
  });

  test("does not double-add when target is already on a note", async () => {
    const { app, calls } = mockApp({ notes: FIXTURES });
    // n1 already has both "recipes" and "imported"; merge recipes → imported
    await plugin.onEmbedCall(app, "mergeTags", ["recipes"], "imported");
    // addNoteTag should still have been called (it's idempotent per the mock)
    const addCallsForN1 = calls.addNoteTag.filter(
      (c) => c.uuid === "n1" && c.tag === "imported"
    );
    expect(addCallsForN1.length).toBe(1);
  });

  test("rejects an empty target tag", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(app, "mergeTags", ["recipes"], "  ");
    expect(result.error).toMatch(/Target tag name is required/);
  });

  test("rejects target with invalid characters", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(
      app,
      "mergeTags",
      ["recipes"],
      "bad\nname"
    );
    expect(result.error).toMatch(/Invalid target tag name/);
  });

  test("rejects empty source list", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(app, "mergeTags", [], "food");
    expect(result.error).toMatch(/No source tags/);
  });

  test("records a failure if addNoteTag throws (and skips removing the source)", async () => {
    const { app, getNotes } = mockApp({ notes: FIXTURES });
    app.addNoteTag = async () => { throw new Error("network"); };
    const result = await plugin.onEmbedCall(
      app,
      "mergeTags",
      ["recipes"],
      "food"
    );
    expect(result.failures.length).toBeGreaterThan(0);
    expect(result.failures[0]).toMatchObject({ op: "add", tag: "food" });
    // Source tags should NOT have been removed since add failed
    const n1 = getNotes().find((n) => n.uuid === "n1");
    expect(n1.tags).toContain("recipes");
  });

  test("reports lingering source tags when registry refuses to drop them", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    // Override getTags so "recipes" appears stuck
    app.getTags = async () => ["recipes", "cooking", "imported", "orphan-tag", "food"];
    const result = await plugin.onEmbedCall(
      app,
      "mergeTags",
      ["recipes"],
      "food"
    );
    expect(result.lingering).toContain("recipes");
  });
});

describe("exportMergeBackup", () => {
  test("creates a backup note describing source → target", async () => {
    const { app, calls, getCreatedNotes } = mockApp({ notes: FIXTURES });
    const sourcesData = [
      {
        name: "recipes",
        count: 2,
        notes: [
          { uuid: "n1", name: "Recipe ideas", updated: 1_700_000_000 },
          { uuid: "n2", name: "Sourdough log", updated: 1_710_000_000 },
        ],
      },
    ];
    const result = await plugin.onEmbedCall(
      app,
      "exportMergeBackup",
      sourcesData,
      "food"
    );

    expect(calls.createNote).toHaveLength(1);
    expect(calls.createNote[0].tags).toEqual(["tag-manager/backup"]);
    expect(result.name).toMatch(/Tag Merge Backup/);

    const [created] = getCreatedNotes();
    expect(created.content).toContain("`recipes` (2) → `food`");
    expect(created.content).toContain("Recipe ideas");
    expect(created.content).toContain("Sourdough log");
    expect(created.content).toContain("target `food`");
  });

  test("rejects empty source data", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(app, "exportMergeBackup", [], "food");
    expect(result.error).toMatch(/No source tags/);
  });

  test("rejects empty target", async () => {
    const { app } = mockApp({ notes: FIXTURES });
    const result = await plugin.onEmbedCall(
      app,
      "exportMergeBackup",
      [{ name: "x", notes: [] }],
      ""
    );
    expect(result.error).toMatch(/Target tag name is required/);
  });
});

describe("appOption entry point", () => {
  test("opens embed and navigates to the plugin's full-screen view", async () => {
    const { app, calls } = mockApp({ notes: FIXTURES });
    await plugin.appOption["Open Tag Manager"](app);
    expect(calls.openEmbed).toBe(1);
    expect(calls.navigate[0]).toContain("/plugins/test-plugin-uuid");
  });
});

describe("_formatDate (bug fix for 'Invalid Time Value' on backup)", () => {
  test("handles Unix seconds (number < 1e12)", () => {
    // 1_700_000_000 seconds = 2023-11-14
    expect(plugin._formatDate(1_700_000_000)).toBe("2023-11-14");
  });

  test("handles Unix milliseconds (number >= 1e12)", () => {
    // 1_700_000_000_000 ms = 2023-11-14
    expect(plugin._formatDate(1_700_000_000_000)).toBe("2023-11-14");
  });

  test("handles ISO date strings", () => {
    expect(plugin._formatDate("2023-11-14T12:34:56Z")).toBe("2023-11-14");
  });

  test("handles Date objects", () => {
    expect(plugin._formatDate(new Date("2023-11-14T12:34:56Z"))).toBe("2023-11-14");
  });

  test("returns em dash for falsy values", () => {
    expect(plugin._formatDate(null)).toBe("—");
    expect(plugin._formatDate(undefined)).toBe("—");
    expect(plugin._formatDate(0)).toBe("—");
    expect(plugin._formatDate("")).toBe("—");
  });

  test("returns em dash for invalid input instead of throwing", () => {
    expect(plugin._formatDate("not a date")).toBe("—");
    expect(plugin._formatDate(NaN)).toBe("—");
    expect(plugin._formatDate(Infinity)).toBe("—");
    expect(plugin._formatDate({})).toBe("—");
    expect(plugin._formatDate([])).toBe("—");
  });
});

describe("backup with various date formats (regression: 'Invalid Time Value')", () => {
  const cases = [
    { label: "Unix seconds", updated: 1_700_000_000, expected: "2023-11-14" },
    { label: "Unix milliseconds", updated: 1_700_000_000_000, expected: "2023-11-14" },
    { label: "ISO string", updated: "2023-11-14T10:00:00Z", expected: "2023-11-14" },
    { label: "Date object", updated: new Date("2023-11-14T10:00:00Z"), expected: "2023-11-14" },
    { label: "missing", updated: undefined, expected: "—" },
  ];

  for (const c of cases) {
    test(`_exportBackup handles \`updated\` as ${c.label}`, async () => {
      const { app, getCreatedNotes } = mockApp({ notes: [] });
      const result = await plugin.onEmbedCall(app, "exportBackup", [
        {
          name: "test",
          count: 1,
          notes: [{ uuid: "n1", name: "Sample", updated: c.updated }],
        },
      ]);
      expect(result).not.toHaveProperty("error");
      const [created] = getCreatedNotes();
      expect(created.content).toContain(`updated ${c.expected}`);
    });

    test(`_exportMergeBackup handles \`updated\` as ${c.label}`, async () => {
      const { app, getCreatedNotes } = mockApp({ notes: [] });
      const result = await plugin.onEmbedCall(
        app,
        "exportMergeBackup",
        [
          {
            name: "src",
            count: 1,
            notes: [{ uuid: "n1", name: "Sample", updated: c.updated }],
          },
        ],
        "target"
      );
      expect(result).not.toHaveProperty("error");
      const [created] = getCreatedNotes();
      expect(created.content).toContain(`updated ${c.expected}`);
    });
  }
});

describe("_parsePastedTagSearch (Amplenote tag-list paste cleanup)", () => {
  test("converts a real tag-header paste to comma-separated", () => {
    const input =
      "3 more_horiz 4 more_horiz 5 more_horiz 6 more_horiz 6495edff more_horiz 7 more_horiz 8 more_horiz 9 more_horiz ccccccff more_horiz ffff00ff more_horiz imported more_horiz";
    expect(plugin._parsePastedTagSearch(input)).toBe(
      "3, 4, 5, 6, 6495edff, 7, 8, 9, ccccccff, ffff00ff, imported"
    );
  });

  test("handles trailing more_horiz without leaving an empty token", () => {
    expect(plugin._parsePastedTagSearch("foo more_horiz bar more_horiz")).toBe(
      "foo, bar"
    );
  });

  test("handles leading more_horiz", () => {
    expect(plugin._parsePastedTagSearch("more_horiz foo more_horiz bar")).toBe(
      "foo, bar"
    );
  });

  test("collapses extra whitespace between tokens", () => {
    expect(
      plugin._parsePastedTagSearch("  foo   more_horiz   bar  more_horiz  baz  ")
    ).toBe("foo, bar, baz");
  });

  test("leaves plain text without more_horiz untouched", () => {
    expect(plugin._parsePastedTagSearch("regular search query")).toBe(
      "regular search query"
    );
    expect(plugin._parsePastedTagSearch("imported,from,evernote")).toBe(
      "imported,from,evernote"
    );
  });

  test("returns non-strings unchanged", () => {
    expect(plugin._parsePastedTagSearch(null)).toBe(null);
    expect(plugin._parsePastedTagSearch(undefined)).toBe(undefined);
    expect(plugin._parsePastedTagSearch(42)).toBe(42);
  });

  test("doesn't match more_horiz as a substring of another word", () => {
    // Hypothetical tag names that include the substring shouldn't be stripped
    expect(plugin._parsePastedTagSearch("more_horizontal")).toBe(
      "more_horizontal"
    );
    expect(plugin._parsePastedTagSearch("zmore_horizz")).toBe("zmore_horizz");
  });

  test("preserves hierarchical tag names (slash-separated)", () => {
    expect(
      plugin._parsePastedTagSearch("food/recipes more_horiz work/notes")
    ).toBe("food/recipes, work/notes");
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
