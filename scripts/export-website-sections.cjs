// Export evaluated Builder contracts for the backend. Run from the React root.
const fs = require("node:fs");
const path = require("node:path");
const { transformSync } = require("@babel/core");

function load(file) {
  const source = fs.readFileSync(file, "utf8");
  const { code } = transformSync(source, {
    babelrc: false, configFile: false, plugins: ["@babel/plugin-transform-modules-commonjs"],
  });
  const output = {};
  Function("require", "exports", code)(name =>
    name.startsWith(".") ? load(path.resolve(path.dirname(file), name + ".js")) : require(name), output);
  return output;
}

const { WEBSITE_THEME_MODULE_MANIFESTS, SEMANTIC_SLOT_LABELS } = load("src/utils/websiteThemeModules.js");
const { SEMANTIC_MODULE_LABELS, createSemanticModule } = load("src/utils/websiteSemanticModules.js");
const { NEXTJS_THEME_OVERRIDE_CONTRACT } = load("src/utils/websiteThemeOverrides.js");
const rules = [];
const themes = {};
for (const [key, manifest] of Object.entries(WEBSITE_THEME_MODULE_MANIFESTS)) {
  const pages = {};
  for (const [kind, page] of Object.entries(manifest.pages)) {
    const slots = page.slotRules;
    let index = rules.findIndex(rule => JSON.stringify(rule) === JSON.stringify(slots));
    if (index < 0) index = rules.push(slots) - 1;
    pages[kind] = index;
  }
  themes[key] = { pages, style: NEXTJS_THEME_OVERRIDE_CONTRACT[key]?.acceptedFields || [] };
}
const fields = {};
for (const type of Object.keys(SEMANTIC_MODULE_LABELS)) {
  fields[type] = Object.keys(createSemanticModule(type, { title: "" }, "generic.primaryContent").content);
}
process.stdout.write(JSON.stringify({ themes, rules, fields, labels: SEMANTIC_MODULE_LABELS,
  placements: SEMANTIC_SLOT_LABELS }, null, 0) + "\n");
