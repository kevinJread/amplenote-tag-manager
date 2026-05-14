// Build step: bundles lib/plugin.js (which imports lib/embed.js) into a single
// JavaScript expression that evaluates to the plugin object.
//
// The output file (build/plugin.compiled.js) can be:
//   (1) consumed by alloy-org/plugin-builder — the "GitHub Developers Plugin" —
//       which is the recommended path (one click syncs your repo to Amplenote),
//   (2) pasted directly into the code block of your plugin note.
//
// See INSTALL.md for both paths.

import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";

const ENTRY = "lib/plugin.js";
const OUTFILE = "build/plugin.compiled.js";

await esbuild.build({
  entryPoints: [ENTRY],
  bundle: true,
  format: "esm",
  target: "es2020",
  platform: "neutral",
  outfile: OUTFILE,
  // Don't minify — readability matters when debugging plugins inside Amplenote
  minify: false,
  legalComments: "none",
});

// Post-process: convert the ESM bundle into a single expression. The bundle
// ends with something like:
//
//   var plugin_default = { ... };
//   export { plugin_default as default };
//
// We strip the export and wrap everything in an IIFE that evaluates to the
// plugin object. Amplenote's plugin loader accepts the resulting expression.

let bundle = fs.readFileSync(OUTFILE, "utf8");

// Capture the default-export local name (typically `plugin_default` or `plugin`)
const exportMatch = bundle.match(
  /export\s*\{\s*([A-Za-z_$][\w$]*)\s+as\s+default\s*\}\s*;?\s*$/m
);
if (!exportMatch) {
  throw new Error(
    "Could not find `export { X as default }` in bundled output. Did the entry point export a default value?"
  );
}
const defaultLocal = exportMatch[1];

// Remove the export statement
bundle = bundle.replace(exportMatch[0], "");

const wrapped =
  `// amplenote-tag-manager — built ${new Date().toISOString()}\n` +
  `(() => {\n${bundle.trim()}\nreturn ${defaultLocal};\n})()\n`;

fs.writeFileSync(OUTFILE, wrapped);

const sizeKB = (fs.statSync(OUTFILE).size / 1024).toFixed(1);
console.log(`✓ Built ${path.relative(".", OUTFILE)} (${sizeKB} KB)`);
console.log(`  Paste its contents into your plugin note's code block,`);
console.log(`  or point alloy-org/plugin-builder at this repo.`);
