import { getCompatibleModuleChoices, getCompatibleSlots } from "./websiteThemeModules";
import { getThemeOverrideContract, NEXTJS_PAGE_STYLE_BASE_FIELDS } from "./websiteThemeOverrides";

const key = "maison-serein";

test("Maison Serein exposes its editable home and landing page slots", () => {
  expect(getCompatibleSlots(key, "home")["home.hero"].allowedModuleTypes).toEqual(["hero"]);
  const choices = getCompatibleModuleChoices(key, "generic");
  expect(choices.map(choice => choice.type)).toEqual(expect.arrayContaining([
    "hero", "team", "beforeAfter", "pricing", "bookingCta", "featureStory", "gallery",
  ]));
  expect(choices.every(choice => choice.slot === "generic.primaryContent")).toBe(true);
  expect(getCompatibleSlots(key, "gallery")["projects.primaryContent"]).toBeTruthy();
  expect(getCompatibleSlots(key, "team")["about.team"]).toBeTruthy();
});

test("Maison Serein offers the shared palette without unrelated theme controls", () => {
  const contract = getThemeOverrideContract(key);
  expect(contract.acceptedFields).toEqual([
    ...NEXTJS_PAGE_STYLE_BASE_FIELDS, "typographyScale", "fontPair", "contentWidth",
    "headingLineHeight", "heroPosition", "heroAlignment", "heroOverlay",
  ]);
  expect(contract.defaults.brandPrimaryColor).toBe("#722f36");
  expect(contract.defaults.pageBackground).toBe("#faf7f1");
});

test("mixed sections share the eight-place generic slot and hidden sections reserve their positions", () => {
  const modules = Array.from({ length: 8 }, (_, i) => ({
    slot: "generic.primaryContent", type: i % 2 ? "faq" : "richText", enabled: i !== 0,
  }));
  expect(getCompatibleModuleChoices("maison-serein", "generic", modules)).toHaveLength(0);
  expect(getCompatibleModuleChoices("maison-serein", "generic", modules.slice(1)).length).toBeGreaterThan(0);
});

test("Aurelia offers the same functional slots with its own palette", () => {
  expect(getCompatibleSlots("aurelia", "generic")).toEqual(getCompatibleSlots(key, "generic"));
  const contract = getThemeOverrideContract("aurelia");
  expect(contract.acceptedFields).toEqual([
    ...NEXTJS_PAGE_STYLE_BASE_FIELDS, "typographyScale", "fontPair", "contentWidth",
    "headingLineHeight", "heroPosition", "heroAlignment", "heroOverlay",
  ]);
  expect(contract.defaults.brandPrimaryColor).toBe("#304d40");
  expect(contract.defaults.pageBackground).toBe("#f7f5ef");
});
