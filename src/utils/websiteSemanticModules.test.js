import {
  candidateSemanticFieldPaths,
  createIronEmberProjectGalleryModule,
  createSemanticModule,
  inferPageKind,
  isWebsiteVideoReference,
  normalizeSemanticModuleMediaReferences,
  normalizeSemanticFieldPath,
  normalizeSemanticModules,
  sanitizeNextJsEditableText,
  upgradeLegacyIronEmberProjectGallery,
  ensureHomepageLatestArticlesModules,
  isHomepageLatestArticlesRemoved,
  withHomepageLatestArticlesRemoved,
  withNormalizedModules,
} from "./websiteSemanticModules";
import { getSemanticSlotDisplayLabel } from "./websiteThemeModules";
import { createIronEmberOriginalHomeModules } from "./ironEmberHomeBlueprint";
import { createClearClinicOriginalHomeModules } from "./clearClinicHomeBlueprint";
import { createHarborLineOriginalHomeModules } from "./harborLineHomeBlueprint";
import { createStillBloomOriginalHomeModules } from "./stillBloomHomeBlueprint";
import { getProfessionHomeBlueprint, getProfessionHomeBlueprintKeys } from "./professionHomeBlueprints";
import { createBlackLetterOriginalHomeModules } from "./blackLetterHomeBlueprint";
import { createCircuitNorthOriginalHomeModules } from "./circuitNorthHomeBlueprint";
import { createFrameAndFieldOriginalHomeModules } from "./frameAndFieldHomeBlueprint";
import { createSolaraStayOriginalHomeModules } from "./solaraStayHomeBlueprint";
import { createPawAndPineOriginalHomeModules } from "./pawAndPineHomeBlueprint";
import { createQuietHarborOriginalHomeModules } from "./quietHarborHomeBlueprint";
import { createFieldcraftOriginalHomeModules } from "./fieldcraftHomeBlueprint";
import { createLumeaClinicOriginalHomeModules } from "./lumeaClinicHomeBlueprint";
import { createNorthstarHealthOriginalHomeModules } from "./northstarHealthHomeBlueprint";
import { createMotionEditorialOriginalHomeModules } from "./motionEditorialHomeBlueprint";
import { createEldoraDarkOriginalHomeModules } from "./eldoraDarkHomeBlueprint";
import { createAeroGridHvacHomeModules } from "./aeroGridHvacHomeBlueprint";
import { createModernGradientOriginalHomeModules } from "./modernGradientHomeBlueprint";
import { createFinwiseOriginalHomeModules } from "./finwiseHomeBlueprint";
import { createVeloraHouseOriginalHomeModules } from "./veloraHouseHomeBlueprint";
import {
  createForgeMotionOriginalHomeModules,
  upgradeLegacyForgeMotionHomeModules,
} from "./forgeMotionHomeBlueprint";
import {
  createForgeMotionContactModules,
  upgradeForgeMotionContactModules,
} from "./forgeMotionContactBlueprint";
import {
  FORGE_MOTION_PAGE_STARTER_VERSION,
  createForgeMotionBlogPostPage,
  createForgeMotionPageModules,
  upgradeForgeMotionMarketingPage,
} from "./forgeMotionPageBlueprint";
import { createWebsiteBlogPostPage } from "./websiteBlogBlueprint";
import { normalizeFooterConfig } from "./headerFooter";
import {
  getCompatibleModuleChoices,
  getCompatibleSlots,
  getPageManifest,
  getThemeModuleDisplayLabel,
  getThemeModuleManifest,
  resolveFallbackSlot,
  WEBSITE_THEME_MODULE_MANIFESTS,
} from "./websiteThemeModules";

describe("website semantic modules", () => {
  it("creates a complete Forge Contact blueprint with canonical editable media and form modules", () => {
    const modules = createForgeMotionContactModules(7);
    expect(modules.map((module) => module.type)).toEqual([
      "hero",
      "contactIntro",
      "contactDetails",
      "hoursLocation",
      "map",
      "contactForm",
      "bookingCta",
    ]);
    expect(modules.find((module) => module.type === "hero")).toEqual(expect.objectContaining({
      id: "forge-contact-hero",
      slot: "contact.hero",
      content: expect.objectContaining({ image: expect.stringContaining("starter-media://forge-motion/"), imageAlt: expect.any(String) }),
    }));
    expect(modules.find((module) => module.type === "contactIntro")).toEqual(expect.objectContaining({
      id: "forge-contact-intro",
      slot: "contact.intro",
      content: expect.objectContaining({
        eyebrow: "Studio access",
        heading: "Details, location, and a direct line.",
      }),
    }));
    expect(modules.find((module) => module.type === "hoursLocation").content.items).toHaveLength(3);
    expect(modules.find((module) => module.type === "contactForm").content.formKey).toBe("contact");
    expect(modules.find((module) => module.type === "bookingCta").content.backgroundImage).toContain("starter-media://forge-motion/");
  });

  it("upgrades only generic Forge Contact defaults while preserving authored content and ids", () => {
    const upgraded = upgradeForgeMotionContactModules([
      { id: "saved-hero", type: "hero", enabled: true, slot: "contact.hero", order: 0, content: { heading: "Contact", image: "/website/enterprise-events-aurora/hero-01.jpg", imageAlt: "Barber cutting a client's hair in a dark studio." } },
      { id: "saved-details", type: "contactDetails", enabled: true, slot: "contact.details", order: 1, content: { heading: "Contact Details", items: [{ id: "location", title: "Main location", body: "123 Main Street" }] } },
      { id: "saved-hours", type: "hoursLocation", enabled: true, slot: "contact.hours", order: 2, content: { heading: "Office hours", items: [{ id: "hours", title: "Office hours", body: "Monday - Friday: 9AM - 6PM Saturday: 10AM - 4PM" }] } },
      { id: "saved-map", type: "map", enabled: true, slot: "contact.map", order: 3, content: { heading: "Contact Details", query: "123 Main Street", primaryCta: { label: "Book appointment", href: "#" } } },
      { id: "saved-form", type: "contactForm", enabled: true, slot: "contact.form", order: 4, content: { heading: "Get in touch", submitLabel: "Send" } },
      { id: "saved-cta", type: "bookingCta", enabled: true, slot: "contact.booking", order: 5, content: { eyebrow: "Next step", heading: "Prefer to choose a service first?", body: "Browse the service menu and continue through the existing booking flow.", primaryCta: { label: "View services", href: "/services" } } },
    ], 7);
    expect(upgraded.find((module) => module.id === "saved-hero").content.image).toContain("starter-media://forge-motion/");
    expect(upgraded.find((module) => module.id === "forge-contact-intro")).toEqual(expect.objectContaining({
      type: "contactIntro",
      slot: "contact.intro",
    }));
    expect(upgraded.find((module) => module.id === "saved-details").content.items[0]).toEqual(expect.objectContaining({ title: "Studio location", body: "123 Main Street" }));
    expect(upgraded.find((module) => module.id === "saved-hours").content.items).toHaveLength(3);
    expect(upgraded.find((module) => module.id === "saved-map").content.heading).toBe("Find the studio.");
    expect(upgraded.find((module) => module.id === "saved-map").content.primaryCta.href).toContain("google.com/maps/search");
    expect(upgraded.find((module) => module.id === "saved-form").content.heading).toBe("Start your training inquiry.");
    expect(upgraded.find((module) => module.id === "saved-cta").content.backgroundImage).toContain("starter-media://forge-motion/");
    expect(upgraded.find((module) => module.id === "saved-cta").content.primaryCta.label).toBe("View training services");

    const authored = upgradeForgeMotionContactModules([
      { id: "authored-hero", type: "hero", enabled: true, slot: "contact.hero", order: 0, content: { eyebrow: "Talk with Alex", heading: "Plan the next block", subheading: "A custom introduction", image: "https://example.com/custom.jpg", imageAlt: "Alex coaching" } },
    ], 7).find((module) => module.id === "authored-hero");
    expect(authored.content).toEqual(expect.objectContaining({ heading: "Plan the next block", image: "https://example.com/custom.jpg", imageAlt: "Alex coaching" }));
  });

  it("preserves the independent footer page-navigation visibility setting", () => {
    expect(normalizeFooterConfig({ show_navigation: false }).show_navigation).toBe(false);
    expect(normalizeFooterConfig({}).show_navigation).toBe(true);
  });
  it("normalizes legacy sections into semantic modules", () => {
    const modules = normalizeSemanticModules({
      slug: "home",
      is_homepage: true,
      content: {
        sections: [
          { id: "hero-1", type: "heroSplit", props: { heading: "Welcome" } },
          { id: "faq-1", type: "faq", props: { items: [{ question: "Q", answer: "A" }] } },
        ],
      },
    });
    expect(modules.map((module) => module.type)).toEqual(expect.arrayContaining(["hero", "faq"]));
  });

  it("creates semantic modules with deterministic default slots", () => {
    const page = { slug: "contact", is_homepage: false };
    const module = createSemanticModule("map", page);
    expect(module.slot).toBe("contact.map");
  });

  it("seeds Iron Ember Projects with six barber-specific editable gallery items", () => {
    const module = createIronEmberProjectGalleryModule({ slug: "gallery", title: "Gallery" });
    expect(module.type).toBe("gallery");
    expect(module.slot).toBe("projects.primaryContent");
    expect(module.content.items).toHaveLength(6);
    expect(new Set(module.content.items.map((item) => item.imageUrl)).size).toBe(6);
    expect(module.content.items.every((item) => item.imageAlt && item.caption)).toBe(true);
  });

  it("upgrades only the untouched legacy events gallery used by Iron Ember Projects", () => {
    const legacyPage = {
      slug: "gallery",
      content: {
        modules: [
          {
            id: "events-gallery",
            type: "gallery",
            enabled: true,
            slot: "projects.primaryContent",
            content: {
              items: [1, 2, 3, 4, 5, 6].map((index) => ({
                image: `/website/enterprise-events-aurora/carousel-0${index}.jpg`,
                imageUrl: `/website/enterprise-events-aurora/carousel-0${index}.jpg`,
              })),
            },
          },
        ],
      },
    };
    const upgraded = upgradeLegacyIronEmberProjectGallery(legacyPage);
    expect(upgraded).not.toBe(legacyPage);
    expect(upgraded.content.modules[0].content.items).toHaveLength(6);
    expect(upgraded.content.modules[0].content.items[0].title).toBe("Studio Ritual");

    const authored = {
      ...legacyPage,
      content: {
        modules: [{ ...legacyPage.content.modules[0], content: { items: [{ image: "https://example.com/authored.jpg", imageUrl: "https://example.com/authored.jpg" }] } }],
      },
    };
    expect(upgradeLegacyIronEmberProjectGallery(authored)).toBe(authored);
  });

  it("returns theme-compatible Add Section choices for a Next.js theme", () => {
    const choices = getCompatibleModuleChoices("modern-gradient", "home", []);
    expect(choices.some((choice) => choice.type === "gallery")).toBe(true);
    expect(choices.some((choice) => choice.type === "map")).toBe(true);
    expect(choices.some((choice) => choice.type === "featureStory")).toBe(true);
    expect(choices.some((choice) => choice.group === "BUSINESS")).toBe(true);
  });

  it("resolves fallback slots when a module is moved across theme/page slot contracts", () => {
    expect(resolveFallbackSlot("modern-gradient", "services", "faq", "services.afterList")).toBe("services.afterList");
    expect(resolveFallbackSlot("modern-gradient", "services", "faq", "home.afterServices")).toBe("services.afterList");
  });

  it("exposes manifests for all integrated Next.js themes", () => {
    expect(getThemeModuleManifest("modern-gradient")).toBeTruthy();
    expect(getThemeModuleManifest("eldora-dark")).toBeTruthy();
    expect(getThemeModuleManifest("motion-editorial")).toBeTruthy();
    expect(getThemeModuleManifest("finwise")).toBeTruthy();
    for (const key of ["eldora-dark", "aerogrid-hvac"]) {
      expect(getCompatibleSlots(key, "generic")["generic.finalCta"].allowedModuleTypes).toContain("bookingCta");
      expect(getCompatibleSlots(key, "maintenance")).toEqual(getCompatibleSlots(key, "generic"));
    }
    const { landing, ...ivoryPages } = getThemeModuleManifest("ivory-studio").pages;
    expect(ivoryPages).toEqual(getThemeModuleManifest("iron-ember").pages);
    expect(landing.slotRules["landing.hero"].allowedModuleTypes).toEqual(["hero"]);
    expect(getCompatibleSlots("ivory-studio", "generic")["generic.intro"].allowedModuleTypes).toContain("hero");
    expect(getCompatibleSlots("psychology-studio", "home")["home.afterFinalCta"]).toEqual({
      allowedModuleTypes: ["faq", "process", "cta"], maxInstances: 3, fallbackSlot: "home.finalCta",
    });
    expect(getCompatibleSlots("modern-gradient", "home")["home.afterFinalCta"]).toBeUndefined();
    expect(getThemeModuleManifest("iron-ember")).toBeTruthy();
    expect(getThemeModuleManifest("clear-clinic")).toBeTruthy();
    expect(getThemeModuleManifest("harbor-line")).toBeTruthy();
    expect(getThemeModuleManifest("still-bloom")).toBeTruthy();
    expect(getThemeModuleManifest("black-letter")).toBeTruthy();
    expect(getThemeModuleManifest("circuit-north")).toBeTruthy();
    expect(getThemeModuleManifest("solara-stay")).toBeTruthy();
    expect(getThemeModuleManifest("paw-and-pine")).toBeTruthy();
    expect(getThemeModuleManifest("quiet-harbor")).toBeTruthy();
    expect(getThemeModuleManifest("frame-and-field")).toBeTruthy();
    expect(getThemeModuleManifest("fieldcraft")).toBeTruthy();
    expect(getThemeModuleManifest("lumea-clinic")).toBeTruthy();
    expect(getThemeModuleManifest("northstar-health")).toBeTruthy();
    expect(getThemeModuleManifest("axis-and-co")).toBeTruthy();
    expect(getThemeModuleManifest("torque-house")).toBeTruthy();
    expect(getThemeModuleManifest("velora-house")).toBeTruthy();
    expect(getThemeModuleManifest("forge-motion")).toBeTruthy();
  });

  it("provides Forge Motion's source-native blueprint and an honest editable marketing schedule", () => {
    const modules = createForgeMotionOriginalHomeModules(7);
    expect(modules).toHaveLength(13);
    expect(new Set(modules.map((module) => module.id)).size).toBe(13);
    expect(modules.map((module) => module.type)).toEqual([
      "hero", "featureStory", "team", "services", "schedule", "stats", "portfolio",
      "bookingCta", "reviews", "contactDetails", "hoursLocation", "map", "contactForm",
    ]);
    expect(modules.find((module) => module.id === "forge-home-services").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "forge-home-reviews").content.source).toBe("operational");
    const schedule = modules.find((module) => module.id === "forge-home-schedule");
    expect(schedule.settings.availabilityMode).toBe("marketing-display-only");
    expect(schedule.content.items).toHaveLength(6);
    expect(schedule.content.items.every((item) => item.day && item.time && item.title && item.format && item.note)).toBe(true);
    expect(schedule.content.items.some((item) => ["Available", "Limited", "Full"].includes(item.note))).toBe(false);
    expect(modules.find((module) => module.id === "forge-home-proof").settings.claimsMode).toBe("indexed-coaching-principles");
    const hero = modules.find((module) => module.id === "forge-home-hero");
    expect(hero.content).toEqual(expect.objectContaining({
      posterImage: "",
      image: expect.stringContaining("starter-media://forge-motion/"),
      imagePosition: { x: 50, y: 45 },
      secondaryImages: expect.arrayContaining([expect.stringContaining("starter-media://forge-motion/")]),
      secondaryImagePositions: [{ x: 50, y: 42 }, { x: 50, y: 38 }],
      secondaryImageAlts: expect.any(Array),
      layerPanelEnabled: true,
      layerPanelEyebrow: "Training structure",
      layerPanelBody: "Strength · movement · repeatable progress",
    }));
    expect(hero.content.slides).toHaveLength(1);
    expect(hero.content.slides[0]).toEqual(expect.objectContaining({
      id: "forge-hero-slide-2",
      heading: expect.any(String),
      image: expect.stringContaining("starter-media://forge-motion/"),
      imagePosition: { x: 50, y: 42 },
      posterImage: "",
      imageAlt: expect.any(String),
    }));
    expect(modules.find((module) => module.id === "forge-home-proof").content.items).toHaveLength(4);
    expect(hero.content.secondaryImageAlts).toHaveLength(2);
    const portfolio = modules.find((module) => module.id === "forge-home-portfolio");
    expect(portfolio.content.items).toHaveLength(8);
    expect(new Set(portfolio.content.items.map((item) => item.id)).size).toBe(8);
    expect(portfolio.content.items.every((item) => item.imageAlt)).toBe(true);
    expect(portfolio.content.items.every((item) => item.image.includes("starter-media://forge-motion/"))).toBe(true);
    expect(modules.find((module) => module.id === "forge-home-cta").content).toEqual(expect.objectContaining({ backgroundImage: expect.stringContaining("starter-media://forge-motion/"), backgroundPoster: "" }));
    expect(modules.every((module) => module.settings.starterBlueprint === "forge-motion-original")).toBe(true);
    expect(getProfessionHomeBlueprint("forge-motion")).toEqual(expect.objectContaining({ label: "Forge Motion", createModules: expect.any(Function) }));
    modules.forEach((module, index) => expect(module.order).toBe(index));
  });

  it("upgrades only the known stale Iron Ember homepage when Forge Motion is active", () => {
    const stale = [{
      id: "legacy-hero",
      type: "hero",
      content: { eyebrow: "Barbershop / Grooming Studio", heading: "Cut With Character." },
      settings: {},
    }];
    const upgraded = upgradeLegacyForgeMotionHomeModules(stale, 7);
    expect(upgraded).toHaveLength(13);
    expect(upgraded[0]).toEqual(expect.objectContaining({ id: "forge-home-hero", type: "hero" }));
    expect(upgraded[0].content.heading).toBe("Build strength that holds up in real life.");
    expect(upgraded[0].content.image).toContain("starter-media://forge-motion/");

    const authored = [{ id: "custom-hero", type: "hero", content: { heading: "My real studio" } }];
    expect(upgradeLegacyForgeMotionHomeModules(authored, 7)).toBe(authored);
  });

  it("activates schedule as a canonical displayed-content module without changing live availability", () => {
    const module = createSemanticModule("schedule", { slug: "home", is_homepage: true });
    expect(module.slot).toBe("home.afterServices");
    expect(module.content).toEqual(expect.objectContaining({ heading: "Schedule", items: [] }));
    expect(getCompatibleSlots("forge-motion", "home")["home.afterServices"].allowedModuleTypes).toContain("schedule");
    expect(getCompatibleSlots("quiet-harbor", "home")["home.beforeContact"].allowedModuleTypes).toContain("latestArticles");
    expect(getCompatibleSlots("quiet-harbor", "home")["home.afterServices"].allowedModuleTypes).toContain("latestArticles");
    expect(createSemanticModule("latestArticles", { slug: "home", is_homepage: true })).toEqual(expect.objectContaining({
      type: "latestArticles",
      slot: "home.beforeContact",
      content: expect.objectContaining({
        heading: "Latest articles",
        limit: 6,
        primaryCta: expect.objectContaining({ label: "View all articles", href: "/blog" }),
      }),
    }));
    expect(getCompatibleModuleChoices("quiet-harbor", "home").some((choice) => choice.type === "latestArticles")).toBe(true);
    expect(getCompatibleModuleChoices("forge-motion", "home", []).some((choice) => choice.type === "schedule")).toBe(true);
  });

  it("provides Velora House's source-native salon blueprint with honest proof and nine editable portfolio items", () => {
    const modules = createVeloraHouseOriginalHomeModules();
    expect(modules).toHaveLength(10);
    expect(new Set(modules.map((module) => module.id)).size).toBe(10);
    expect(modules.map((module) => module.type)).toEqual([
      "hero", "featureStory", "proofBand", "services", "portfolio", "reviews",
      "contactIntro", "contactDetails", "contactForm", "bookingCta",
    ]);
    expect(modules.find((module) => module.id === "velora-home-services").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "velora-home-reviews").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "velora-home-portfolio").content.items).toHaveLength(9);
    expect(modules.find((module) => module.id === "velora-home-proof").settings.claimsMode).toBe("service-principles");
    expect(modules.some((module) => ["team", "beforeAfter"].includes(module.type))).toBe(false);
    expect(modules.every((module) => module.settings.starterBlueprint === "velora-house-original")).toBe(true);
    expect(getProfessionHomeBlueprint("velora-house")).toEqual(expect.objectContaining({ label: "Velora House", createModules: expect.any(Function) }));
    modules.forEach((module, index) => expect(module.order).toBe(index));
  });

  it("provides Northstar Health's source-native canonical homepage blueprint", () => {
    const modules = createNorthstarHealthOriginalHomeModules();
    expect(modules).toHaveLength(16);
    expect(new Set(modules.map((module) => module.id)).size).toBe(16);
    expect(modules.map((module) => module.type)).toEqual([
      "hero", "stats", "trustRail", "services", "team", "process", "featureStory", "reviews", "richText", "faq",
      "contactIntro", "contactDetails", "hoursLocation", "map", "contactForm", "bookingCta",
    ]);
    expect(modules.find((module) => module.type === "services").content.source).toBe("operational");
    expect(modules.find((module) => module.type === "reviews").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "northstar-home-care-story").content.items).toHaveLength(3);
  });

  it("infers canonical page kinds from legacy page slugs", () => {
    expect(inferPageKind({ slug: "services-classic" })).toBe("services");
    expect(inferPageKind({ slug: "projects-gallery" })).toBe("projects");
    expect(inferPageKind({ slug: "service-areas" })).toBe("service-areas");
    expect(inferPageKind({ slug: "service-detail-facial" })).toBe("service-detail");
    expect(inferPageKind({ slug: "products" })).toBe("products");
    expect(inferPageKind({ slug: "products-classic" })).toBe("products");
    expect(inferPageKind({ slug: "product-detail" })).toBe("product-detail");
    expect(inferPageKind({ slug: "jobs" })).toBe("jobs");
    expect(inferPageKind({ slug: "job-detail" })).toBe("job-detail");
    expect(inferPageKind({ slug: "blog" })).toBe("blog");
    expect(inferPageKind({ slug: "blog/build-a-repeatable-week" })).toBe("blog");
  });

  it("builds Forge fitness pages and unpublished nested blog drafts", () => {
    const modules = createForgeMotionPageModules("blog", 7);
    expect(modules.map((module) => module.type)).toEqual(["hero", "featureStory", "bookingCta"]);
    expect(modules.every((module) => module.id.startsWith("forge-blog-"))).toBe(true);

    const post = createForgeMotionBlogPostPage([{ slug: "blog/new-training-article" }], 7);
    expect(post.slug).toBe("blog/new-training-article-2");
    expect(post.path).toBe(post.slug);
    expect(post.published).toBe(false);
    expect(post.show_in_menu).toBe(false);
    expect(post.noindex).toBe(false);
    expect(post.content.meta.forgeMotionPageStarterVersion).toBe(FORGE_MOTION_PAGE_STARTER_VERSION);
    expect(post.content.modules.map((module) => module.type)).toEqual(["hero", "richText", "bookingCta"]);
  });

  it("builds neutral unpublished article drafts for every Next.js theme", () => {
    const pages = [
      {
        id: 1,
        slug: "home",
        is_homepage: true,
        content: {
          modules: [
            {
              id: "home-hero",
              type: "hero",
              content: { image: "/media/site-hero.jpg", imageAlt: "Tenant-owned hero" },
            },
          ],
        },
      },
      { id: 2, slug: "blog/choosing-a-service" },
    ];
    const article = createWebsiteBlogPostPage(pages, {
      title: "Choosing a service",
      slug: "choosing-a-service",
      description: "A concise guide to choosing the right service.",
    });

    expect(article.slug).toBe("blog/choosing-a-service-2");
    expect(article.title).toBe("Choosing a service");
    expect(article.published).toBe(false);
    expect(article.show_in_menu).toBe(false);
    expect(article.content.meta.websiteBlogPost).toBe(true);
    expect(article.content.modules.map((module) => module.type)).toEqual(["hero", "richText", "cta"]);
    expect(article.content.modules[0].content.image).toBe("");
    expect(article.content.modules[0].content.imagePosition).toEqual({ x: 50, y: 50 });
    expect(article.seo_description).toBe("A concise guide to choosing the right service.");

    Object.keys(WEBSITE_THEME_MODULE_MANIFESTS).forEach((themeKey) => {
      const manifest = getPageManifest(themeKey, "blog");
      expect(manifest.slotRules["blog.primaryContent"].allowedModuleTypes).toContain("richText");
    });
  });

  it("repairs stale Forge cross-profession pages without overwriting authored pages", () => {
    const repaired = upgradeForgeMotionMarketingPage({
      slug: "blog",
      title: "Blog",
      content: { modules: [{ id: "old", type: "richText", content: { heading: "Studio journal", body: "Barber care notes" } }], meta: {} },
    }, 7);
    expect(repaired.title).toBe("Training notes");
    expect(repaired.seo_description).toContain("strength");
    expect(repaired.content.modules[0].id).toBe("forge-blog-hero");

    const authored = upgradeForgeMotionMarketingPage({
      slug: "about",
      title: "Our coaching method",
      content: { modules: [{ id: "authored", type: "richText", content: { heading: "Our own words" } }], meta: {} },
    }, 7);
    expect(authored.content.modules[0].id).toBe("authored");
    expect(authored.title).toBe("Our coaching method");
    expect(authored.content.meta.forgeMotionPageStarterVersion).toBe(FORGE_MOTION_PAGE_STARTER_VERSION);
  });

  it("keeps Classic public iframe markup out of a newly editable Next hero", () => {
    expect(sanitizeNextJsEditableText('<iframe src="/{{slug}}/products?embed=1&mode=modal"></iframe>')).toBe("");
    expect(sanitizeNextJsEditableText("Browse the current product collection.")).toBe("Browse the current product collection.");
  });

  it("gives Iron Ember's canonical Journal page an explicit Builder module manifest", () => {
    const slots = getCompatibleSlots("iron-ember", "blog");
    expect(slots["blog.primaryContent"].allowedModuleTypes).toContain("richText");
    expect(slots["blog.finalCta"].allowedModuleTypes).toContain("cta");
  });

  it("offers an Iron Ember-only Selected Cuts module with eight editable canonical defaults", () => {
    const ironChoices = getCompatibleModuleChoices("iron-ember", "home", []);
    const otherChoices = getCompatibleModuleChoices("modern-gradient", "home", []);
    expect(ironChoices).toEqual(expect.arrayContaining([expect.objectContaining({ type: "selectedCuts", slot: "home.selectedCuts", label: "Selected Cuts" })]));
    expect(otherChoices.some((choice) => choice.type === "selectedCuts")).toBe(false);

    const module = createSemanticModule("selectedCuts", { slug: "home", is_homepage: true });
    expect(module.slot).toBe("home.selectedCuts");
    expect(module.content.items).toHaveLength(8);
    expect(new Set(module.content.items.map((item) => item.image))).toHaveProperty("size", 8);
    module.content.items.forEach((item) => {
      expect(item).toEqual(expect.objectContaining({ title: expect.any(String), category: expect.any(String), imageAlt: expect.any(String) }));
    });
  });

  it("provides the complete original Iron Ember homepage as canonical editable modules", () => {
    const modules = createIronEmberOriginalHomeModules();
    const selectedCuts = modules.find((module) => module.type === "selectedCuts");
    const craftStory = modules.find((module) => module.type === "featureStory");
    const hero = modules.find((module) => module.type === "hero");

    expect(modules.map((module) => module.type)).toEqual([
      "hero", "stats", "services", "richText", "team", "featureStory",
      "selectedCuts", "richText", "gallery", "process", "reviews", "faq",
      "contactIntro", "contactDetails", "hoursLocation", "map", "contactForm",
    ]);
    expect(new Set(modules.map((module) => module.id)).size).toBe(modules.length);
    expect(selectedCuts.content.items).toHaveLength(8);
    expect(new Set(selectedCuts.content.items.map((item) => item.image)).size).toBe(8);
    expect(craftStory.content.items).toHaveLength(3);
    expect(hero.content.signaturePanelEnabled).toBe(true);
    expect(hero.content.signaturePanelServiceLimit).toBe(4);
    expect(hero.content.signaturePanelEyebrow).toBe("Signature services");
    modules.forEach((module, index) => expect(module.order).toBe(index));

    const second = createIronEmberOriginalHomeModules();
    second[0].content.heading = "Changed in one draft";
    expect(modules[0].content.heading).toBe("Cut With Character.");
  });

  it("provides the complete source-native Clear Clinic homepage as canonical editable modules", () => {
    const modules = createClearClinicOriginalHomeModules();
    expect(modules.map((module) => module.type)).toEqual([
      "hero", "trustRail", "services", "team", "process", "featureStory",
      "reviews", "serviceAreas", "faq", "contactIntro", "contactDetails",
      "hoursLocation", "map", "contactForm", "bookingCta",
    ]);
    expect(new Set(modules.map((module) => module.id)).size).toBe(modules.length);
    expect(modules.find((module) => module.type === "featureStory").content.items).toHaveLength(3);
    expect(modules.find((module) => module.type === "hero").content.secondaryImages).toHaveLength(1);
    expect(modules.find((module) => module.type === "services").content.source).toBe("operational");
    expect(modules.find((module) => module.type === "reviews").content.source).toBe("operational");
    modules.forEach((module, index) => expect(module.order).toBe(index));
    expect(modules.every((module) => module.settings.starterBlueprint === "clear-clinic-original")).toBe(true);
  });

  it("resolves source-faithful profession homepage blueprints without affecting legacy templates", () => {
    expect(getProfessionHomeBlueprintKeys()).toEqual(expect.arrayContaining(["iron-ember", "clear-clinic", "still-bloom", "harbor-line", "black-letter", "circuit-north", "frame-and-field", "solara-stay", "paw-and-pine", "touchline-club"]));
    expect(getProfessionHomeBlueprint("clear-clinic")).toEqual(expect.objectContaining({ label: "Clear Clinic", createModules: expect.any(Function) }));
    expect(getProfessionHomeBlueprint("classic")).toBeNull();
    expect(getProfessionHomeBlueprint("")).toBeNull();
  });

  it("gives every registered profession homepage a canonical WebsiteForm section", () => {
    getProfessionHomeBlueprintKeys().forEach((themeKey) => {
      const blueprint = getProfessionHomeBlueprint(themeKey);
      expect(blueprint.createModules().some((module) => module.type === "contactForm")).toBe(true);
    });
  });

  it("gives every Next.js homepage one operational Published feedback section", () => {
    getProfessionHomeBlueprintKeys().forEach((themeKey) => {
      const modules = getProfessionHomeBlueprint(themeKey).createModules();
      const reviews = modules.filter((module) => module.type === "reviews");
      expect(reviews).toHaveLength(1);
      expect(reviews[0]).toEqual(expect.objectContaining({
        slot: "home.afterServices",
        content: expect.objectContaining({
          eyebrow: "Published feedback",
          source: "operational",
          items: [],
        }),
        settings: expect.objectContaining({ dataSource: "published-reviews" }),
      }));
    });
  });

  it("gives every Next.js homepage starter exactly one Latest Articles module before the footer band", () => {
    getProfessionHomeBlueprintKeys().forEach((themeKey) => {
      const modules = getProfessionHomeBlueprint(themeKey).createModules();
      const latest = modules.filter((module) => module.type === "latestArticles");
      expect(latest).toHaveLength(1);
      const contactIndex = modules.findIndex((module) =>
        ["contactIntro", "contactDetails", "hoursLocation", "locations", "map", "contactForm", "cta", "bookingCta"].includes(module.type)
      );
      const latestIndex = modules.findIndex((module) => module.type === "latestArticles");
      expect(latestIndex).toBeGreaterThanOrEqual(0);
      if (contactIndex >= 0) {
        expect(latestIndex).toBeLessThan(contactIndex);
      }
      expect(latest[0].content.limit).toBe(6);
    });
  });

  it("ensures missing homepage Latest Articles once, preserves existing placement, and respects removal opt-out", () => {
    const without = [
      { id: "hero", type: "hero", slot: "home.hero", order: 0, enabled: true, content: {} },
      { id: "who", type: "richText", slot: "home.afterServices", order: 1, enabled: true, content: { heading: "Who we support" } },
      { id: "contact", type: "contactForm", slot: "home.beforeContact", order: 2, enabled: true, content: {} },
    ];
    const page = { slug: "home", is_homepage: true, content: { modules: without } };
    const ensured = ensureHomepageLatestArticlesModules(without, page);
    expect(ensured.changed).toBe(true);
    expect(ensured.modules.filter((module) => module.type === "latestArticles")).toHaveLength(1);
    expect(ensured.modules.map((module) => module.type)).toEqual([
      "hero",
      "richText",
      "latestArticles",
      "contactForm",
    ]);

    const bridge = [
      { id: "hero", type: "hero", slot: "home.hero", order: 0, enabled: true, content: {} },
      { id: "who", type: "richText", slot: "home.afterServices", order: 1, enabled: true, content: { heading: "Who we support" } },
      {
        id: "bridge-latest",
        type: "latestArticles",
        slot: "home.afterServices",
        order: 2,
        enabled: true,
        content: { heading: "Bridge articles", limit: 6 },
      },
      { id: "contact", type: "contactForm", slot: "home.beforeContact", order: 3, enabled: true, content: {} },
    ];
    const preserved = ensureHomepageLatestArticlesModules(bridge, {
      slug: "home",
      is_homepage: true,
      content: { modules: bridge },
    });
    expect(preserved.changed).toBe(false);
    expect(preserved.modules.filter((module) => module.type === "latestArticles")).toHaveLength(1);
    expect(preserved.modules[2].id).toBe("bridge-latest");

    const duplicates = ensureHomepageLatestArticlesModules(
      [...bridge, { id: "dup", type: "latestArticles", slot: "home.beforeContact", order: 4, enabled: true, content: {} }],
      { slug: "home", is_homepage: true, content: { modules: bridge } }
    );
    expect(duplicates.changed).toBe(true);
    expect(duplicates.modules.filter((module) => module.type === "latestArticles")).toHaveLength(1);
    expect(duplicates.modules.find((module) => module.type === "latestArticles").id).toBe("bridge-latest");

    const removedPage = withHomepageLatestArticlesRemoved(page, true);
    expect(isHomepageLatestArticlesRemoved(removedPage)).toBe(true);
    const skipped = ensureHomepageLatestArticlesModules(without, removedPage);
    expect(skipped.changed).toBe(false);
    expect(skipped.modules.some((module) => module.type === "latestArticles")).toBe(false);

    expect(getSemanticSlotDisplayLabel("home.beforeContact")).toBe("Before footer");
    expect(getSemanticSlotDisplayLabel("home.afterServices")).toBe("After main content");
  });

  it("provides Black Letter's complete editable legal rhythm", () => {
    const modules = createBlackLetterOriginalHomeModules();
    expect(modules.map((module) => module.type)).toEqual([
      "hero", "trustRail", "services", "richText", "team", "featureStory",
      "process", "richText", "reviews", "faq", "contactIntro", "contactDetails",
      "hoursLocation", "map", "contactForm", "bookingCta",
    ]);
    expect(new Set(modules.map((module) => module.id)).size).toBe(modules.length);
    expect(modules.find((module) => module.id === "black-home-counsel-story").content.items).toHaveLength(3);
    expect(modules.find((module) => module.id === "black-home-practice-areas").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "black-home-reviews").content.source).toBe("operational");
    expect(modules.every((module) => module.settings.starterBlueprint === "black-letter-original")).toBe(true);
    modules.forEach((module, index) => expect(module.order).toBe(index));
  });

  it("provides Circuit North's complete editable technical rhythm without fake live telemetry", () => {
    const modules = createCircuitNorthOriginalHomeModules();
    expect(modules.map((module) => module.type)).toEqual([
      "hero", "stats", "services", "featureStory", "team", "reviews",
      "process", "richText", "faq", "contactIntro", "serviceAreas",
      "contactDetails", "hoursLocation", "map", "contactForm", "bookingCta",
    ]);
    expect(new Set(modules.map((module) => module.id)).size).toBe(modules.length);
    expect(modules.find((module) => module.id === "circuit-home-proof").content.items.map((item) => item.value)).toEqual(["MAP", "PLAN", "BUILD", "RUN"]);
    expect(modules.find((module) => module.id === "circuit-home-briefs").content.items).toHaveLength(3);
    expect(modules.find((module) => module.id === "circuit-home-services").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "circuit-home-reviews").content.source).toBe("operational");
    expect(modules.every((module) => module.settings.starterBlueprint === "circuit-north-original")).toBe(true);
    modules.forEach((module, index) => expect(module.order).toBe(index));
  });

  it("provides Frame & Field's current source rhythm with eight canonical Selected Assignments", () => {
    const modules = createFrameAndFieldOriginalHomeModules();
    expect(modules.map((module) => module.type)).toEqual([
      "hero", "featureStory", "gallery", "services", "reviews", "portfolio",
      "richText", "contactIntro", "contactDetails", "hoursLocation", "map",
      "faq", "contactForm", "bookingCta",
    ]);
    expect(new Set(modules.map((module) => module.id)).size).toBe(modules.length);
    const assignments = modules.find((module) => module.id === "frame-home-assignments");
    expect(assignments.content.items).toHaveLength(8);
    expect(new Set(assignments.content.items.map((item) => item.id)).size).toBe(8);
    assignments.content.items.forEach((item) => expect(item).toEqual(expect.objectContaining({ title: expect.any(String), category: expect.any(String), imageAlt: expect.any(String) })));
    expect(modules.find((module) => module.id === "frame-home-selected-frames").content.items).toHaveLength(6);
    expect(modules.find((module) => module.id === "frame-home-studio-notes").content.items).toHaveLength(3);
    expect(modules.find((module) => module.id === "frame-home-packages").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "frame-home-reviews").content.source).toBe("operational");
    expect(modules.every((module) => module.settings.starterBlueprint === "frame-and-field-original")).toBe(true);
    modules.forEach((module, index) => expect(module.order).toBe(index));
  });

  it("provides Solara Stay's complete editable destination rhythm", () => {
    const modules = createSolaraStayOriginalHomeModules();
    expect(modules).toHaveLength(12);
    expect(modules.map((module) => module.type)).toEqual(["hero", "services", "featureStory", "richText", "reviews", "faq", "contactIntro", "contactDetails", "hoursLocation", "map", "contactForm", "bookingCta"]);
    expect(new Set(modules.map((module) => module.id)).size).toBe(12);
    expect(modules.find((module) => module.id === "solara-home-stays").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "solara-home-reviews").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "solara-home-local-guide").content.items).toHaveLength(3);
    expect(modules.every((module) => module.settings.starterBlueprint === "solara-stay-original")).toBe(true);
    modules.forEach((module, index) => expect(module.order).toBe(index));
  });

  it("provides Paw & Pine's complete editable grooming rhythm", () => {
    const modules = createPawAndPineOriginalHomeModules();
    expect(modules).toHaveLength(14);
    expect(new Set(modules.map((module) => module.id)).size).toBe(14);
    expect(modules.find((module) => module.id === "paw-home-services").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "paw-home-reviews").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "paw-home-gallery").content.items).toHaveLength(6);
    expect(modules.every((module) => module.settings.starterBlueprint === "paw-and-pine-original")).toBe(true);
    modules.forEach((module, index) => expect(module.order).toBe(index));
  });

  it("provides Quiet Harbor's complete editable private-practice rhythm", () => {
    const modules = createQuietHarborOriginalHomeModules();
    expect(modules).toHaveLength(13);
    expect(new Set(modules.map((module) => module.id)).size).toBe(13);
    expect(modules.find((module) => module.id === "quiet-home-services").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "quiet-home-reviews").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "quiet-home-team").content.items).toHaveLength(3);
    expect(modules.every((module) => module.settings.starterBlueprint === "quiet-harbor-original")).toBe(true);
    modules.forEach((module, index) => expect(module.order).toBe(index));
  });

  it("provides Fieldcraft's complete editable local-trades rhythm", () => {
    const modules = createFieldcraftOriginalHomeModules();
    expect(modules).toHaveLength(17);
    expect(new Set(modules.map((module) => module.id)).size).toBe(17);
    expect(modules.find((module) => module.id === "field-home-services").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "field-home-reviews").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "field-home-before-after").content.items).toHaveLength(2);
    expect(modules.find((module) => module.id === "field-home-projects").content.items).toHaveLength(3);
    expect(modules.every((module) => module.settings.starterBlueprint === "fieldcraft-original")).toBe(true);
    modules.forEach((module, index) => expect(module.order).toBe(index));
  });

  it("provides Lumea Clinic's complete editable clinical-luxury rhythm without duplicating operational records", () => {
    const modules = createLumeaClinicOriginalHomeModules();
    expect(modules).toHaveLength(17);
    expect(new Set(modules.map((module) => module.id)).size).toBe(17);
    expect(modules.find((module) => module.id === "lumea-home-treatments").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "lumea-home-reviews").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "lumea-home-before-after").content.items).toHaveLength(1);
    expect(modules.find((module) => module.id === "lumea-home-hero").content.secondaryImages).toHaveLength(2);
    expect(modules.every((module) => module.settings.starterBlueprint === "lumea-clinic-original")).toBe(true);
    expect(getProfessionHomeBlueprint("lumea-clinic")).toEqual(expect.objectContaining({ label: "Lumea Clinic", createModules: expect.any(Function) }));
    expect(getProfessionHomeBlueprint("axis-and-co")).toEqual(expect.objectContaining({ label: "Axis & Co.", createModules: expect.any(Function) }));
    expect(getProfessionHomeBlueprint("torque-house")).toEqual(expect.objectContaining({ label: "Torque House", createModules: expect.any(Function) }));
    modules.forEach((module, index) => expect(module.order).toBe(index));
  });

  it("provides Motion Editorial's complete editable source rhythm", () => {
    const modules = createMotionEditorialOriginalHomeModules();
    expect(modules).toHaveLength(11);
    expect(new Set(modules.map((module) => module.id)).size).toBe(11);
    expect(modules.find((module) => module.id === "motion-home-story").content.items).toHaveLength(3);
    expect(modules.find((module) => module.id === "motion-home-services").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "motion-home-reviews").content.source).toBe("operational");
    expect(modules.every((module) => module.settings.starterBlueprint === "motion-editorial-original")).toBe(true);
    modules.forEach((module, index) => expect(module.order).toBe(index));
  });

  it("provides Eldora Dark's complete editable cinematic rhythm without fake customer claims", () => {
    const modules = createEldoraDarkOriginalHomeModules();
    expect(modules).toHaveLength(12);
    expect(modules.map((module) => module.id)).toEqual([
      "eldora-home-hero", "eldora-home-trust", "eldora-home-services", "eldora-home-process", "eldora-home-maintenance", "eldora-home-gallery", "eldora-home-areas", "eldora-home-reviews", "eldora-home-faq", "eldora-home-contact-form", "eldora-home-map", "eldora-home-cta",
    ]);
    expect(modules.find((module) => module.id === "eldora-home-services").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "eldora-home-services").settings.presentation).toBe("comfort-selector");
    expect(modules.find((module) => module.id === "eldora-home-reviews").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "eldora-home-trust").settings.claimsMode).toBe("capabilities");
    expect(modules.find((module) => module.id === "eldora-home-faq").content.items).toHaveLength(3);
    expect(modules.some((module) => module.type === "pricing")).toBe(false);
    expect(modules.every((module) => module.settings.starterBlueprint === "eldora-dark-original")).toBe(true);
    modules.forEach((module, index) => expect(module.order).toBe(index));
  });

  it("provides AeroGrid as a separate editable HVAC homepage", () => {
    const modules = createAeroGridHvacHomeModules();
    const hero = modules.find((module) => module.type === "hero");
    const services = modules.find((module) => module.type === "services");

    expect(modules).toHaveLength(12);
    expect(hero.content.heading).toBe("Comfort service without the runaround.");
    expect(hero.content.quickPoints).toHaveLength(3);
    expect(services.content.source).toBe("authored");
    expect(services.content.items).toHaveLength(6);
    expect(services.content.items.every((item) => item.image?.startsWith("starter-media://eldora-dark/"))).toBe(true);
    expect(services.settings.dataSource).toBe("authored");
    expect(modules.some((module) => module.type === "team")).toBe(false);
    expect(modules.every((module) => module.settings.starterBlueprint === "aerogrid-hvac-original")).toBe(true);
  });

  it("provides the approved Modern Gradient web-design sales homepage", () => {
    const modules = createModernGradientOriginalHomeModules();
    expect(modules).toHaveLength(10);
    expect(new Set(modules.map((module) => module.id)).size).toBe(10);
    expect(modules.find((module) => module.id === "wd-home-hero").content.heading).toBe(
      "A better website should make the next step obvious."
    );
    expect(modules.find((module) => module.id === "wd-home-hero").content.videoUrl).toBe(
      "starter-media://modern-gradient/hero-video"
    );
    expect(modules.find((module) => module.id === "wd-home-work").content.items).toHaveLength(5);
    expect(modules.find((module) => module.id === "wd-home-process").content.items).toHaveLength(6);
    expect(modules.find((module) => module.id === "wd-home-pricing").content.items).toHaveLength(3);
    expect(modules.find((module) => module.id === "wd-home-faq").content.items).toHaveLength(6);
    expect(modules.every((module) => module.settings.starterBlueprint === "web-design-starter")).toBe(true);
    modules.forEach((module, index) => expect(module.order).toBe(index));
  });

  it("provides Finwise's complete editable corporate rhythm without fake proof or duplicated operational prices", () => {
    const modules = createFinwiseOriginalHomeModules();
    expect(modules).toHaveLength(13);
    expect(new Set(modules.map((module) => module.id)).size).toBe(13);
    expect(modules.find((module) => module.id === "finwise-home-services").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "finwise-home-reviews").content.source).toBe("operational");
    expect(modules.find((module) => module.id === "finwise-home-trust").settings.claimsMode).toBe("capabilities");
    expect(modules.find((module) => module.id === "finwise-home-stats").settings.claimsMode).toBe("capabilities");
    expect(modules.find((module) => module.id === "finwise-home-pricing").settings.ownership).toBe("marketing-packages");
    expect(modules.find((module) => module.id === "finwise-home-faq").content.items).toHaveLength(4);
    expect(modules.every((module) => module.settings.starterBlueprint === "finwise-original")).toBe(true);
    modules.forEach((module, index) => expect(module.order).toBe(index));
  });

  it("provides Still Bloom's complete editable studio rhythm", () => {
    const modules = createStillBloomOriginalHomeModules();
    expect(modules.map((module) => module.type)).toEqual([
      "hero", "richText", "services", "hoursLocation", "featureStory", "team",
      "pricing", "reviews", "faq", "contactIntro", "contactDetails", "map",
      "contactForm", "bookingCta",
    ]);
    expect(new Set(modules.map((module) => module.id)).size).toBe(modules.length);
    expect(modules.find((module) => module.id === "bloom-home-hero").content.secondaryImages).toHaveLength(2);
    expect(modules.find((module) => module.id === "bloom-home-schedule").content.items).toHaveLength(5);
    expect(modules.find((module) => module.id === "bloom-home-movement-story").content.items).toHaveLength(3);
    expect(modules.every((module) => module.settings.starterBlueprint === "still-bloom-original")).toBe(true);
  });

  it("provides Harbor Line's complete editable property rhythm", () => {
    const modules = createHarborLineOriginalHomeModules();
    expect(modules.map((module) => module.type)).toEqual([
      "hero", "portfolio", "stats", "featureStory", "team", "featureStory",
      "serviceAreas", "reviews", "faq", "contactIntro", "contactDetails",
      "hoursLocation", "map", "contactForm", "bookingCta",
    ]);
    expect(new Set(modules.map((module) => module.id)).size).toBe(modules.length);
    expect(modules.find((module) => module.id === "harbor-home-listings").content.items).toHaveLength(3);
    expect(modules.find((module) => module.id === "harbor-home-property-story").content.items).toHaveLength(3);
    expect(modules.find((module) => module.id === "harbor-home-reviews").content.source).toBe("operational");
    expect(modules.every((module) => module.settings.starterBlueprint === "harbor-line-original")).toBe(true);
    modules.forEach((module, index) => expect(module.order).toBe(index));
  });

  it("keeps legacy JSON stored but out of a complete Next starter blueprint", () => {
    const modules = createIronEmberOriginalHomeModules();
    const normalized = normalizeSemanticModules({
      slug: "home",
      is_homepage: true,
      content: {
        modules,
        sections: [
          { id: "legacy-pricing", type: "pricingTable", props: { heading: "Event packages" } },
          { id: "legacy-team", type: "teamGrid", props: { heading: "Event team" } },
        ],
      },
    });

    expect(normalized).toHaveLength(17);
    expect(normalized.some((module) => module.id === "legacy-pricing")).toBe(false);
    expect(normalized.some((module) => module.id === "legacy-team")).toBe(false);
  });

  it("gives Iron Ember Products and Jobs editable intro slots", () => {
    const productSlots = getCompatibleSlots("iron-ember", "products");
    const jobSlots = getCompatibleSlots("iron-ember", "jobs");
    expect(productSlots["products.intro"].allowedModuleTypes).toContain("richText");
    expect(jobSlots["jobs.intro"].allowedModuleTypes).toContain("richText");
    expect(createSemanticModule("richText", { slug: "products" }).slot).toBe("products.intro");
    expect(createSemanticModule("richText", { slug: "jobs" }).slot).toBe("jobs.intro");
  });

  it("declares a dedicated editable upper-section slot across Iron Ember listing pages", () => {
    for (const [pageKind, slot] of [
      ["about", "about.intro"],
      ["services", "services.intro"],
      ["products", "products.intro"],
      ["projects", "projects.intro"],
      ["reviews", "reviews.intro"],
      ["contact", "contact.intro"],
      ["jobs", "jobs.intro"],
      ["blog", "blog.intro"],
      ["service-areas", "service-areas.intro"],
      ["faq", "faq.intro"],
      ["legal", "legal.intro"],
      ["generic", "generic.intro"],
    ]) {
      const slots = getCompatibleSlots("iron-ember", pageKind);
      expect(slots[slot]?.allowedModuleTypes).toEqual(expect.arrayContaining(["hero"]));
    }
  });

  it("distinguishes different Iron Ember sections that share a contact placement", () => {
    const choices = getCompatibleModuleChoices("iron-ember", "contact");
    const labels = slot => choices.filter(x => x.slot === slot).map(x => x.label);
    expect(labels("contact.intro").sort()).toEqual(["CTA", "Contact Intro", "Hero", "Text"]);
    expect(labels("contact.booking").sort()).toEqual(["Contact CTA", "FAQ"]);
  });

  it("uses Iron Ember Contact page labels without changing its shared semantic slots", () => {
    expect(getThemeModuleDisplayLabel("iron-ember", "contactDetails", "contact.details")).toBe("Studio Details");
    expect(getThemeModuleDisplayLabel("iron-ember", "hoursLocation", "contact.hours")).toBe("Studio Hours");
    expect(getThemeModuleDisplayLabel("iron-ember", "map", "contact.map")).toBe("Studio Map");
    expect(getThemeModuleDisplayLabel("iron-ember", "contactForm", "contact.form")).toBe("Contact Form");
    expect(getThemeModuleDisplayLabel("modern-gradient", "map", "contact.map")).toBe("Map");
  });

  it("preserves richer semantic media fields when normalizing legacy blocks", () => {
    const [hero, team, gallery, story] = normalizeSemanticModules({
      slug: "home",
      is_homepage: true,
      content: {
        sections: [
          {
            id: "hero-1",
            type: "heroSplit",
            props: {
              heading: "Welcome",
              image: "https://cdn.example.com/hero.jpg",
              imageAlt: "Clinic reception",
              secondaryImages: ["https://cdn.example.com/secondary.jpg"],
            },
          },
          {
            id: "team-1",
            type: "team",
            props: {
              items: [{ name: "Dr. Lee", role: "Founder", image: "https://cdn.example.com/team.jpg", imageAlt: "Dr. Lee portrait" }],
            },
          },
          {
            id: "gallery-1",
            type: "gallery",
            props: {
              images: [{ image: "https://cdn.example.com/gallery.jpg", alt: "Waiting room", caption: "Waiting room" }],
            },
          },
          {
            id: "story-1",
            type: "featureZigzag",
            props: {
              title: "Story",
              image: "https://cdn.example.com/story.jpg",
              secondaryImage: "https://cdn.example.com/story-2.jpg",
            },
          },
        ],
      },
    });

    expect(hero.content.image).toBe("https://cdn.example.com/hero.jpg");
    expect(hero.content.imageAlt).toBe("Clinic reception");
    expect(hero.content.secondaryImages).toEqual(["https://cdn.example.com/secondary.jpg"]);
    expect(team.content.items[0].image).toBe("https://cdn.example.com/team.jpg");
    expect(team.content.items[0].imageAlt).toBe("Dr. Lee portrait");
    expect(gallery.content.items[0].image).toBe("https://cdn.example.com/gallery.jpg");
    expect(gallery.content.items[0].imageAlt).toBe("Waiting room");
    expect(story.content.secondaryImage).toBe("https://cdn.example.com/story-2.jpg");
  });

  it("normalizes legacy collection and video story content into existing semantic schemas", () => {
    const modules = normalizeSemanticModules({
      slug: "home",
      is_homepage: true,
      content: {
        sections: [
          { id: "collection", type: "collectionShowcase", props: { title: "Work", items: [{ title: "Project", image: "https://cdn.example.com/project.jpg" }] } },
          { id: "video", type: "videoStorySplit", props: { title: "Watch", videoUrl: "https://video.example/embed", poster: "https://cdn.example.com/poster.jpg" } },
        ],
      },
    });
    const portfolio = modules.find((module) => module.type === "portfolio");
    const video = modules.find((module) => module.type === "video");
    expect(portfolio.content.items[0].image).toBe("https://cdn.example.com/project.jpg");
    expect(video.content.videoUrl).toBe("https://video.example/embed");
    expect(video.content.posterUrl).toBe("https://cdn.example.com/poster.jpg");
  });

  it("preserves legacy editorial-review entries as page-owned testimonial content", () => {
    const modules = normalizeSemanticModules({
      slug: "reviews",
      content: {
        sections: [{
          id: "reviews-grid",
          type: "reviewEditorialGrid",
          props: {
            title: "What clients are saying",
            subtitle: "Recent client feedback",
            reviewCountLabel: "Rated 5 stars by recent clients",
            platformLabel: "Client reviews",
            buttonText: "Read more reviews",
            buttonLink: "/reviews",
            entries: [{
              name: "Alyssa M.",
              badge: "Verified client",
              text: "A thoughtful and well managed experience.",
              image: "https://cdn.example.com/review.jpg",
              imageAlt: "Review image",
            }],
          },
        }],
      },
    });
    const reviews = modules.find((module) => module.type === "reviews");
    expect(reviews.content.items).toHaveLength(1);
    expect(reviews.content.items[0]).toMatchObject({
      title: "Alyssa M.",
      body: "A thoughtful and well managed experience.",
      badge: "Verified client",
      image: "https://cdn.example.com/review.jpg",
    });
    expect(reviews.content).toMatchObject({
      reviewCountLabel: "Rated 5 stars by recent clients",
      platformLabel: "Client reviews",
      primaryCta: { label: "Read more reviews", href: "/reviews" },
    });
  });

  it("normalizes canonical and aliased semantic field paths for builder focus", () => {
    expect(normalizeSemanticFieldPath("content.heading")).toBe("heading");
    expect(normalizeSemanticFieldPath("content.items.0.question")).toBe("items.0.question");
    expect(normalizeSemanticFieldPath("content.items.0.answer")).toBe("items.0.answer");
    expect(normalizeSemanticFieldPath("content.people.0.name")).toBe("items.0.name");
    expect(normalizeSemanticFieldPath("content.people.0.bio")).toBe("items.0.bio");
    expect(normalizeSemanticFieldPath("content.people.0.image")).toBe("items.0.image");
    expect(normalizeSemanticFieldPath("content.primaryCta.label")).toBe("primaryCta.label");
    expect(normalizeSemanticFieldPath("content.image")).toBe("image");
  });

  it("builds candidate field paths for exact and aliased builder controls", () => {
    expect(candidateSemanticFieldPaths("content.heading")).toEqual([
      "heading",
      "content.heading",
    ]);
    expect(candidateSemanticFieldPaths("content.items.0.question")).toEqual(
      expect.arrayContaining([
        "items.0.question",
        "content.items.0.question",
        "content.items.0.title",
        "content.items.0.question",
        "content.items.0.name",
        "content.people.0.name",
      ]),
    );
    expect(candidateSemanticFieldPaths("content.items.0.answer")).toEqual(
      expect.arrayContaining([
        "items.0.answer",
        "content.items.0.answer",
        "content.items.0.body",
        "content.items.0.answer",
        "content.items.0.bio",
        "content.people.0.bio",
      ]),
    );
    expect(candidateSemanticFieldPaths("content.people.0.image")).toEqual(
      expect.arrayContaining([
        "items.0.image",
        "content.items.0.image",
        "content.people.0.image",
      ]),
    );
    expect(candidateSemanticFieldPaths("content.primaryCta.label")).toEqual([
      "primaryCta.label",
      "content.primaryCta.label",
    ]);
  });

  it("stores WebsiteMedia file URLs as portable canonical references without changing external URLs", () => {
    const modules = normalizeSemanticModuleMediaReferences([
      {
        type: "hero",
        content: {
          image: "http://127.0.0.1:5000/api/website/media/file/8/hero.webp?variant=1200",
          secondaryImage: "https://images.example.com/story.jpg",
          items: [{ image: "https://api.example.test/api/website/media/file/8/team.webp" }],
        },
      },
    ]);

    expect(modules[0].content.image).toBe("/api/website/media/file/8/hero.webp?variant=1200");
    expect(modules[0].content.secondaryImage).toBe("https://images.example.com/story.jpg");
    expect(modules[0].content.items[0].image).toBe("/api/website/media/file/8/team.webp");
  });

  it("recognizes only the existing MP4/WebM WebsiteMedia video contract", () => {
    expect(isWebsiteVideoReference("/api/website/media/file/7/hero.mp4?cache=1")).toBe(true);
    expect(isWebsiteVideoReference({ url: "/api/website/media/file/7/rail.webm", file_type: "file" })).toBe(true);
    expect(isWebsiteVideoReference({ url: "/opaque/media", file_type: "video/mp4" })).toBe(true);
    expect(isWebsiteVideoReference("/api/website/media/file/7/hero.webp")).toBe(false);
    expect(isWebsiteVideoReference("/api/website/media/file/7/unsupported.mov")).toBe(false);
  });

  it("repairs malformed WebsiteMedia URLs that still include company/website-media path segments", () => {
    const modules = normalizeSemanticModuleMediaReferences([
      {
        type: "hero",
        content: {
          image: "http://127.0.0.1:5000/api/website/media/file/7/company/7/website-media/1786832726_download.png",
          secondaryImages: [
            "/api/website/media/file/7/company/7/website-media/1786853226_download.png",
          ],
        },
      },
    ]);

    expect(modules[0].content.image).toBe("/api/website/media/file/7/1786832726_download.png");
    expect(modules[0].content.secondaryImages).toEqual([
      "/api/website/media/file/7/1786853226_download.png",
    ]);
  });
});
