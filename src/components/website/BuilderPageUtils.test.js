import { normalizePage } from "./BuilderPageUtils";

describe("BuilderPageUtils", () => {
  it("preserves server timestamps used by article save-state labels", () => {
    const page = normalizePage({
      id: 42,
      title: "Community update",
      slug: "blog/community-update",
      created_at: "2026-09-27T10:00:00Z",
      updated_at: "2026-09-27T10:05:00Z",
      deleted_at: null,
    });

    expect(page.created_at).toBe("2026-09-27T10:00:00Z");
    expect(page.updated_at).toBe("2026-09-27T10:05:00Z");
    expect(page.deleted_at).toBeNull();
  });
});

test("AI builder links resolve only an existing page within the selected company", () => {
  const { previewPageFromQuery } = require("./BuilderPageUtils");
  const pages = [{ id: 2, published: false }, { id: 4, deleted_at: "2026-01-01" }];
  const link = "?previewCompany=36&previewPage=2";
  expect(previewPageFromQuery(pages, 36, link)).toBe(pages[0]);
  expect(previewPageFromQuery(pages, 35, link)).toBeNull();
  expect(previewPageFromQuery(pages, 36, link.replace("=2", "=4"))).toBeNull();
  expect(previewPageFromQuery(pages, 36, "?previewPage=2")).toBeNull();
  expect(previewPageFromQuery(pages, 36, "?previewCompany=36&previewPage=2x")).toBeNull();
});
