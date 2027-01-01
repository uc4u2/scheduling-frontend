import { createSemanticModule, inferPageKind, normalizeSemanticModules } from "./websiteSemanticModules";
import { getCompatibleModuleChoices, WEBSITE_THEME_MODULE_MANIFESTS } from "./websiteThemeModules";

it.each(["modern-gradient", "ivory-studio", "aurelia", "maison-serein"])("keeps the %s landing slots separate", theme => {
  const page = { slug: "spring", title: "Spring", content: { meta: { landingPageVersion: 1 } } };
  const hero = createSemanticModule("hero", page);
  const body = createSemanticModule("richText", page);
  expect(inferPageKind(page)).toBe("landing");
  expect(hero.slot).toBe("landing.hero");
  expect(getCompatibleModuleChoices(theme, "landing", [hero])).toEqual(
    expect.arrayContaining([expect.objectContaining({ type: "pricing", slot: "landing.body" })])
  );
  expect(body.slot).toBe("landing.body");
  expect(getCompatibleModuleChoices(theme, "landing", [hero]).some(choice => choice.type === "hero")).toBe(false);
  expect(getCompatibleModuleChoices(theme, "landing", [hero, ...Array(8).fill(body)])).toEqual([]);
  expect(inferPageKind({ ...page, slug: "products" })).toBe("products");
  expect(inferPageKind({ ...page, content: {} })).toBe("generic");
  expect(getCompatibleModuleChoices("finwise", "landing")).toEqual([]);
});

it("checks each registered placement, serialized section and instance limit", () => {
  const rows = [];
  for (const [theme, manifest] of Object.entries(WEBSITE_THEME_MODULE_MANIFESTS)) {
    for (const [page, { slotRules }] of Object.entries(manifest.pages)) {
      const choices = getCompatibleModuleChoices(theme, page);
      for (const [slot, rule] of Object.entries(slotRules)) {
        for (const type of rule.allowedModuleTypes) {
          const key = [theme, page, slot, type].join("/");
          const matches = choice => choice.type === type && choice.slot === slot;
          if (!choices.some(matches)) throw Error("Missing choice: " + key);
          const first = createSemanticModule(type, { title: "Studio" }, slot);
          const second = createSemanticModule(type, { title: "Studio" }, slot);
          const modules = [{ ...second, enabled: false, order: 0 }, { ...first, order: 1 }];
          const input = { slug: page, content: { modules } };
          const saved = normalizeSemanticModules(JSON.parse(JSON.stringify(input)));
          if (saved[0]?.id !== second.id || saved[0].enabled !== false ||
              saved[1]?.id !== first.id || saved[1].slot !== slot || saved[1].order !== 1 ||
              JSON.stringify(saved[1].content) !== JSON.stringify(first.content)) {
            throw Error("Round trip: " + key);
          }
          const full = Array.from({ length: rule.maxInstances }, () => first);
          if (getCompatibleModuleChoices(theme, page, full).some(matches)) throw Error("Limit: " + key);
          rows.push({ theme, page, slot, type, max: rule.maxInstances, fields: Object.keys(first.content) });
        }
      }
    }
  }
  expect(rows.length).toBeGreaterThan(0);
  expect(new Set(rows.map(row => [row.theme, row.page, row.slot, row.type].join("/"))).size).toBe(rows.length);
  if (process.env.WEBSITE_SECTION_EVIDENCE) {
    require("fs").writeFileSync(process.env.WEBSITE_SECTION_EVIDENCE, JSON.stringify(rows));
  }
});

it.each(["iron-ember", "ivory-studio"])("prevents a second directory intro in %s", theme => {
  for (const page of ["jobs", "products"]) {
    const slot = page + ".intro";
    const existing = [{ id: "intro", slot, type: "featureStory" }];
    expect(getCompatibleModuleChoices(theme, page, existing).some(choice => choice.slot === slot)).toBe(false);
  }
});
