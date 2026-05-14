// amplenote-tag-manager — built 2026-05-14T05:13:22.837Z
(() => {
// lib/embed.js
function renderEmbedHTML() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Tag Manager</title>
<style>
  :root {
    --bg: #ffffff;
    --bg-elev: #f7f7f8;
    --bg-row-hover: #f0f1f3;
    --border: #e3e4e8;
    --text: #1f2328;
    --text-muted: #6a737d;
    --accent: #2563eb;
    --accent-fg: #ffffff;
    --danger: #b42318;
    --danger-bg: #fef3f2;
    --warn-bg: #fffaeb;
    --warn-fg: #b54708;
    --ok: #027a48;
    --ok-bg: #ecfdf3;
    --shadow: 0 1px 2px rgba(0,0,0,0.04), 0 1px 3px rgba(0,0,0,0.06);
    --radius: 6px;
    --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #1a1b1e;
      --bg-elev: #25262b;
      --bg-row-hover: #2c2e33;
      --border: #373a40;
      --text: #e6e6e6;
      --text-muted: #909296;
      --accent: #4c8bf5;
      --danger: #ff6b6b;
      --danger-bg: #2a1a1a;
      --warn-bg: #2a2418;
      --warn-fg: #f5b54b;
      --ok: #51cf66;
      --ok-bg: #1a2a1f;
    }
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0;
    background: var(--bg);
    color: var(--text);
    font-family: var(--sans);
    font-size: 14px;
    line-height: 1.4;
    height: 100%;
  }
  body { display: flex; flex-direction: column; }
  .toolbar {
    position: sticky; top: 0; z-index: 10;
    background: var(--bg);
    border-bottom: 1px solid var(--border);
    padding: 10px 14px;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  .toolbar h1 {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
    margin-right: 8px;
  }
  .toolbar .spacer { flex: 1; }
  .search {
    flex: 1;
    min-width: 180px;
    padding: 6px 10px;
    border: 1px solid var(--border);
    background: var(--bg-elev);
    color: var(--text);
    border-radius: var(--radius);
    font: inherit;
  }
  .search:focus { outline: 2px solid var(--accent); outline-offset: -1px; }
  select.sort {
    padding: 6px 8px;
    border: 1px solid var(--border);
    background: var(--bg-elev);
    color: var(--text);
    border-radius: var(--radius);
    font: inherit;
  }
  button {
    font: inherit;
    padding: 6px 12px;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--bg-elev);
    color: var(--text);
    cursor: pointer;
    white-space: nowrap;
  }
  button:hover:not(:disabled) { background: var(--bg-row-hover); }
  button:disabled { opacity: 0.5; cursor: not-allowed; }
  button.primary {
    background: var(--accent);
    color: var(--accent-fg);
    border-color: var(--accent);
  }
  button.primary:hover:not(:disabled) { filter: brightness(0.95); }
  button.danger {
    background: var(--danger);
    color: #fff;
    border-color: var(--danger);
  }
  button.ghost {
    background: transparent;
    border-color: transparent;
    color: var(--text-muted);
    padding: 4px 8px;
  }
  button.ghost:hover { color: var(--text); background: var(--bg-row-hover); }
  .actionbar {
    padding: 8px 14px;
    border-bottom: 1px solid var(--border);
    background: var(--bg-elev);
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    font-size: 13px;
  }
  .actionbar .count { color: var(--text-muted); }
  .actionbar .count strong { color: var(--text); }
  .scroll { flex: 1; overflow: auto; padding: 4px 0; }
  .row {
    display: grid;
    grid-template-columns: 32px 1fr auto 32px;
    align-items: center;
    padding: 6px 14px;
    border-bottom: 1px solid var(--border);
    gap: 8px;
  }
  .row:hover { background: var(--bg-row-hover); }
  .row.selected { background: rgba(37, 99, 235, 0.08); }
  @media (prefers-color-scheme: dark) {
    .row.selected { background: rgba(76, 139, 245, 0.16); }
  }
  .row input[type=checkbox] { width: 16px; height: 16px; cursor: pointer; }
  .row .tag-name {
    font-family: var(--mono);
    font-size: 13px;
    color: var(--text);
    word-break: break-all;
  }
  .row .badge {
    display: inline-block;
    min-width: 24px;
    padding: 1px 8px;
    border-radius: 10px;
    background: var(--bg-elev);
    color: var(--text-muted);
    font-size: 12px;
    text-align: center;
    border: 1px solid var(--border);
  }
  .row .badge.one { color: var(--warn-fg); background: var(--warn-bg); border-color: transparent; }
  .row .expand {
    background: none; border: none; padding: 2px;
    color: var(--text-muted); cursor: pointer; font-size: 14px;
  }
  .row .expand:hover { color: var(--text); }
  .notes-list {
    background: var(--bg-elev);
    padding: 6px 14px 10px 60px;
    border-bottom: 1px solid var(--border);
    font-size: 13px;
  }
  .notes-list .note {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 10px;
    padding: 3px 0;
  }
  .notes-list a {
    color: var(--accent);
    text-decoration: none;
    cursor: pointer;
  }
  .notes-list a:hover { text-decoration: underline; }
  .notes-list .date { color: var(--text-muted); font-size: 12px; white-space: nowrap; }
  .empty, .loading {
    padding: 40px;
    text-align: center;
    color: var(--text-muted);
  }
  .toast {
    position: fixed;
    bottom: 16px;
    left: 50%;
    transform: translateX(-50%);
    background: var(--text);
    color: var(--bg);
    padding: 8px 16px;
    border-radius: var(--radius);
    font-size: 13px;
    box-shadow: var(--shadow);
    opacity: 0;
    transition: opacity 0.2s;
    pointer-events: none;
    max-width: 90%;
    text-align: center;
  }
  .toast.show { opacity: 0.95; }
  .toast.error { background: var(--danger); color: #fff; }
  .toast.success { background: var(--ok); color: #fff; }
  .modal-bg {
    position: fixed; inset: 0;
    background: rgba(0,0,0,0.4);
    display: none;
    align-items: center;
    justify-content: center;
    z-index: 100;
    padding: 20px;
  }
  .modal-bg.show { display: flex; }
  .modal {
    background: var(--bg);
    border-radius: 8px;
    padding: 20px;
    max-width: 480px;
    width: 100%;
    box-shadow: 0 10px 25px rgba(0,0,0,0.3);
    border: 1px solid var(--border);
  }
  .modal h2 { margin: 0 0 8px; font-size: 16px; }
  .modal p { margin: 8px 0; color: var(--text-muted); }
  .modal .tags-preview {
    background: var(--bg-elev);
    border-radius: var(--radius);
    padding: 8px 10px;
    margin: 8px 0;
    max-height: 140px;
    overflow: auto;
    font-family: var(--mono);
    font-size: 12px;
    border: 1px solid var(--border);
  }
  .modal .tags-preview .item { padding: 1px 0; }
  .modal .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 14px;
  }
  .summary {
    padding: 10px 14px;
    border-bottom: 1px solid var(--border);
    font-size: 12px;
    color: var(--text-muted);
  }
</style>
</head>
<body>
  <div class="toolbar">
    <h1>\u{1F3F7}\uFE0F Tag Manager</h1>
    <input class="search" id="search" placeholder="Filter tags\u2026" autocomplete="off" />
    <select class="sort" id="sort">
      <option value="count-asc">Count \u2191 (orphans first)</option>
      <option value="count-desc">Count \u2193 (busiest first)</option>
      <option value="name-asc">Name A\u2192Z</option>
      <option value="name-desc">Name Z\u2192A</option>
    </select>
    <button id="refresh" title="Reload tags">\u21BB Refresh</button>
  </div>

  <div class="actionbar">
    <label><input type="checkbox" id="check-all" /> Select visible</label>
    <button class="ghost" id="select-singletons">Select 1-note tags</button>
    <button class="ghost" id="clear-selection">Clear</button>
    <span class="spacer" style="flex:1"></span>
    <span class="count"><strong id="sel-count">0</strong> selected (<strong id="sel-notes">0</strong> notes)</span>
    <button class="primary" id="backup-and-delete" disabled>Backup &amp; Delete</button>
    <button class="danger" id="delete-only" disabled>Delete</button>
  </div>

  <div id="summary" class="summary"></div>

  <div class="scroll" id="list">
    <div class="loading">Loading tags\u2026</div>
  </div>

  <div class="modal-bg" id="modal">
    <div class="modal" role="dialog" aria-labelledby="modal-title">
      <h2 id="modal-title">Confirm</h2>
      <p id="modal-body"></p>
      <div class="tags-preview" id="modal-preview"></div>
      <div class="actions">
        <button id="modal-cancel">Cancel</button>
        <button class="danger" id="modal-confirm">Confirm</button>
      </div>
    </div>
  </div>

  <div class="toast" id="toast"></div>

<script>
(function () {
  "use strict";

  // ---------- State ----------
  const state = {
    tags: [],            // [{ name, count, notes: [{uuid,name,updated}] }]
    filter: "",
    sort: "count-asc",
    selected: new Set(), // tag names
    expanded: new Set(), // tag names
    busy: false,
  };

  // ---------- DOM refs ----------
  const $ = (id) => document.getElementById(id);
  const list = $("list");
  const summary = $("summary");
  const search = $("search");
  const sort = $("sort");
  const checkAll = $("check-all");
  const selCount = $("sel-count");
  const selNotes = $("sel-notes");
  const btnBackupDelete = $("backup-and-delete");
  const btnDelete = $("delete-only");
  const btnRefresh = $("refresh");
  const btnSelectSingletons = $("select-singletons");
  const btnClearSelection = $("clear-selection");
  const modal = $("modal");
  const modalTitle = $("modal-title");
  const modalBody = $("modal-body");
  const modalPreview = $("modal-preview");
  const modalCancel = $("modal-cancel");
  const modalConfirm = $("modal-confirm");
  const toast = $("toast");

  // ---------- RPC ----------
  async function call(action, ...args) {
    if (typeof window.callAmplenotePlugin !== "function") {
      throw new Error("Not running inside Amplenote (callAmplenotePlugin missing)");
    }
    const res = await window.callAmplenotePlugin(action, ...args);
    if (res && typeof res === "object" && res.error) {
      throw new Error(res.error);
    }
    return res;
  }

  // ---------- Toast ----------
  let toastTimer = null;
  function showToast(msg, kind = "") {
    toast.textContent = msg;
    toast.className = "toast show " + kind;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.className = "toast"; }, 3500);
  }

  // ---------- Confirm dialog ----------
  function confirmModal({ title, body, previewItems, confirmLabel = "Confirm", danger = true }) {
    return new Promise((resolve) => {
      modalTitle.textContent = title;
      modalBody.textContent = body;
      modalPreview.innerHTML = "";
      if (previewItems && previewItems.length) {
        modalPreview.style.display = "";
        for (const item of previewItems) {
          const div = document.createElement("div");
          div.className = "item";
          div.textContent = item;
          modalPreview.appendChild(div);
        }
      } else {
        modalPreview.style.display = "none";
      }
      modalConfirm.textContent = confirmLabel;
      modalConfirm.className = danger ? "danger" : "primary";
      modal.classList.add("show");

      const cleanup = (val) => {
        modal.classList.remove("show");
        modalCancel.onclick = null;
        modalConfirm.onclick = null;
        resolve(val);
      };
      modalCancel.onclick = () => cleanup(false);
      modalConfirm.onclick = () => cleanup(true);
    });
  }

  // ---------- Filtering & sorting ----------
  function visibleTags() {
    const q = state.filter.trim().toLowerCase();
    let rows = state.tags;
    if (q) rows = rows.filter((t) => t.name.toLowerCase().includes(q));
    const cmp = {
      "count-asc": (a, b) => a.count - b.count || a.name.localeCompare(b.name),
      "count-desc": (a, b) => b.count - a.count || a.name.localeCompare(b.name),
      "name-asc": (a, b) => a.name.localeCompare(b.name),
      "name-desc": (a, b) => b.name.localeCompare(a.name),
    }[state.sort];
    return [...rows].sort(cmp);
  }

  // ---------- Render ----------
  function fmtDate(unixSec) {
    if (!unixSec) return "\u2014";
    const d = new Date(unixSec * 1000);
    if (isNaN(d.getTime())) return "\u2014";
    return d.toISOString().slice(0, 10);
  }

  function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);
  }

  function render() {
    if (state.busy && state.tags.length === 0) {
      list.innerHTML = '<div class="loading">Loading tags\u2026</div>';
      summary.textContent = "";
      return;
    }

    const visible = visibleTags();
    const totalNotes = visible.reduce((n, t) => n + t.count, 0);
    summary.textContent =
      \`\${state.tags.length} tags total \xB7 \${visible.length} shown \xB7 \${totalNotes} note references\`;

    if (visible.length === 0) {
      list.innerHTML =
        '<div class="empty">No tags match your filter.</div>';
      updateSelectionUI();
      return;
    }

    const frag = document.createDocumentFragment();
    for (const t of visible) {
      const selected = state.selected.has(t.name);
      const expanded = state.expanded.has(t.name);

      const row = document.createElement("div");
      row.className = "row" + (selected ? " selected" : "");
      row.dataset.tag = t.name;
      row.innerHTML = \`
        <input type="checkbox" data-act="select" \${selected ? "checked" : ""} aria-label="Select \${escapeHTML(t.name)}" />
        <span class="tag-name">\${escapeHTML(t.name)}</span>
        <span class="badge \${t.count === 1 ? "one" : ""}">\${t.count}</span>
        <button class="expand" data-act="expand" aria-expanded="\${expanded}" title="\${expanded ? "Hide notes" : "Show notes"}">\${expanded ? "\u25BE" : "\u25B8"}</button>
      \`;
      frag.appendChild(row);

      if (expanded) {
        const nl = document.createElement("div");
        nl.className = "notes-list";
        if (t.notes.length === 0) {
          nl.innerHTML = '<div class="note"><em>No notes attached to this tag.</em></div>';
        } else {
          nl.innerHTML = t.notes.map((n) => \`
            <div class="note">
              <a data-uuid="\${escapeHTML(n.uuid)}">\${escapeHTML(n.name)}</a>
              <span class="date">\${fmtDate(n.updated)}</span>
            </div>
          \`).join("");
        }
        frag.appendChild(nl);
      }
    }

    list.innerHTML = "";
    list.appendChild(frag);
    updateSelectionUI();
  }

  function updateSelectionUI() {
    const selectedTags = state.tags.filter((t) => state.selected.has(t.name));
    const noteCount = selectedTags.reduce((n, t) => n + t.count, 0);
    selCount.textContent = selectedTags.length;
    selNotes.textContent = noteCount;
    const has = selectedTags.length > 0;
    btnBackupDelete.disabled = !has || state.busy;
    btnDelete.disabled = !has || state.busy;

    // Sync the "select visible" checkbox
    const visibleNames = visibleTags().map((t) => t.name);
    const allChecked =
      visibleNames.length > 0 && visibleNames.every((n) => state.selected.has(n));
    const someChecked = visibleNames.some((n) => state.selected.has(n));
    checkAll.checked = allChecked;
    checkAll.indeterminate = !allChecked && someChecked;
  }

  // ---------- Event handlers ----------
  list.addEventListener("click", (e) => {
    const noteLink = e.target.closest("a[data-uuid]");
    if (noteLink) {
      e.preventDefault();
      const uuid = noteLink.dataset.uuid;
      call("openNote", uuid).catch((err) => showToast(err.message, "error"));
      return;
    }

    const row = e.target.closest(".row");
    if (!row) return;
    const tag = row.dataset.tag;

    if (e.target.matches('[data-act="select"]')) {
      if (e.target.checked) state.selected.add(tag);
      else state.selected.delete(tag);
      row.classList.toggle("selected", e.target.checked);
      updateSelectionUI();
      return;
    }

    if (e.target.closest('[data-act="expand"]')) {
      if (state.expanded.has(tag)) state.expanded.delete(tag);
      else state.expanded.add(tag);
      render();
      return;
    }
  });

  search.addEventListener("input", (e) => {
    state.filter = e.target.value;
    render();
  });

  sort.addEventListener("change", (e) => {
    state.sort = e.target.value;
    render();
  });

  checkAll.addEventListener("change", (e) => {
    const visible = visibleTags();
    if (e.target.checked) {
      for (const t of visible) state.selected.add(t.name);
    } else {
      for (const t of visible) state.selected.delete(t.name);
    }
    render();
  });

  btnSelectSingletons.addEventListener("click", () => {
    state.selected.clear();
    for (const t of state.tags) {
      if (t.count <= 1) state.selected.add(t.name);
    }
    render();
  });

  btnClearSelection.addEventListener("click", () => {
    state.selected.clear();
    render();
  });

  btnRefresh.addEventListener("click", () => loadTags());

  btnDelete.addEventListener("click", () => runDelete(false));
  btnBackupDelete.addEventListener("click", () => runDelete(true));

  // Close modal on escape
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("show")) {
      modalCancel.click();
    }
  });

  // ---------- Operations ----------
  async function loadTags() {
    state.busy = true;
    render();
    try {
      const tags = await call("loadTags");
      state.tags = tags || [];
      // Keep selections only if the tag still exists
      const names = new Set(state.tags.map((t) => t.name));
      for (const s of [...state.selected]) if (!names.has(s)) state.selected.delete(s);
      for (const s of [...state.expanded]) if (!names.has(s)) state.expanded.delete(s);
    } catch (err) {
      showToast("Failed to load tags: " + err.message, "error");
    } finally {
      state.busy = false;
      render();
    }
  }

  async function runDelete(backup) {
    const selectedTags = state.tags.filter((t) => state.selected.has(t.name));
    if (selectedTags.length === 0) return;
    const noteCount = selectedTags.reduce((n, t) => n + t.count, 0);

    // Skip confirmation when nothing is at risk (all selected tags have 0 notes)
    const needsConfirm = noteCount > 0;

    if (needsConfirm) {
      const ok = await confirmModal({
        title: backup ? "Backup and delete tags?" : "Delete tags?",
        body: backup
          ? \`A backup note will be created first, then \${selectedTags.length} tag(s) will be removed from \${noteCount} note(s). The notes themselves will not be deleted.\`
          : \`This will remove \${selectedTags.length} tag(s) from \${noteCount} note(s). The notes themselves will not be deleted. Continue without a backup?\`,
        previewItems: selectedTags.slice(0, 30).map((t) => \`\${t.name} (\${t.count})\`)
          .concat(selectedTags.length > 30 ? [\`\u2026and \${selectedTags.length - 30} more\`] : []),
        confirmLabel: backup ? "Backup & delete" : "Delete without backup",
        danger: true,
      });
      if (!ok) return;
    }

    state.busy = true;
    updateSelectionUI();

    try {
      if (backup && noteCount > 0) {
        const backupResult = await call("exportBackup", selectedTags);
        showToast(\`Backup saved: \${backupResult.name}\`, "success");
      }
      const res = await call("deleteTags", selectedTags.map((t) => t.name));
      const msg =
        \`Removed \${res.removedTags} tag\${res.removedTags === 1 ? "" : "s"} from \${res.removedFromNotes} note\${res.removedFromNotes === 1 ? "" : "s"}\` +
        (res.failures && res.failures.length ? \` (\${res.failures.length} failure\${res.failures.length === 1 ? "" : "s"})\` : "");
      showToast(msg, "success");
      state.selected.clear();
      await loadTags();
    } catch (err) {
      showToast("Operation failed: " + err.message, "error");
    } finally {
      state.busy = false;
      updateSelectionUI();
    }
  }

  // ---------- Boot ----------
  loadTags();
})();
</script>
</body>
</html>`;
}

// lib/plugin.js
var BACKUP_TAG = "tag-manager/backup";
var plugin = {
  // ---------- Entry points ----------
  appOption: {
    "Tag Manager": async function(app) {
      await app.openEmbed();
      await app.navigate(
        "https://www.amplenote.com/notes/plugins/" + app.context.pluginUUID
      );
    }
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
    const tagMap = /* @__PURE__ */ new Map();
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
          created: nh.created || 0
        });
      }
    }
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
            created: nh.created || 0
          }))
        );
      }
    }
    const result = [];
    for (const [name, notes] of tagMap.entries()) {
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
    const tagsRemoved = /* @__PURE__ */ new Set();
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
      failures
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
    const dateStr = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace("T", " ");
    const dateSlug = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const noteName = `Tag Manager Backup ${dateSlug}`;
    const totalNotes = tagsData.reduce(
      (n, t) => n + (t.notes ? t.notes.length : 0),
      0
    );
    const lines = [];
    lines.push(`> Created: ${dateStr}`);
    lines.push(
      `> Tags backed up: **${tagsData.length}** \u2014 affecting **${totalNotes}** note references`
    );
    lines.push("");
    lines.push(
      "If you need to restore a tag, re-apply it to the listed notes. The `tag-manager/backup` tag on this note will keep all your backups grouped."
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
        const updated = n.updated ? new Date(n.updated * 1e3).toISOString().slice(0, 10) : "\u2014";
        const safeName = (n.name || "(untitled)").replace(/\]/g, "\\]");
        lines.push(
          `- [${safeName}](https://www.amplenote.com/notes/${n.uuid}) \u2014 updated ${updated}`
        );
      }
      lines.push("");
    }
    const noteUUID = await app.createNote(noteName, [BACKUP_TAG]);
    await app.insertNoteContent({ uuid: noteUUID }, lines.join("\n"));
    return {
      uuid: noteUUID,
      url: `https://www.amplenote.com/notes/${noteUUID}`,
      name: noteName
    };
  },
  async _openNote(app, uuid) {
    await app.navigate(`https://www.amplenote.com/notes/${uuid}`);
    return true;
  }
};
var plugin_default = plugin;
return plugin_default;
})()
