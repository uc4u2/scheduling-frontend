import { createDraftWriter } from "./BuilderDraftWriter";

test("a rapid save follows the autosave revision and preserves newer text", async () => {
  const writer = createDraftWriter();
  const page = { id: 4, updated_at: "base", assistant_draft_revision: "first" };
  let complete;
  const send = jest.fn().mockImplementationOnce(() => new Promise(resolve => { complete = resolve; }))
    .mockResolvedValueOnce({ ...page, assistant_draft_revision: "third" });
  const first = writer.write(1, page, send);
  const next = writer.write(1, { ...page, title: "Edited" }, send);
  expect(send).toHaveBeenCalledTimes(1);
  complete({ ...page, assistant_draft_revision: "second" });
  await Promise.all([first, next]);
  expect(send).toHaveBeenLastCalledWith({ ...page, title: "Edited", assistant_draft_revision: "second" });
});

test("a stale save is not retried and cannot affect a different tenant", async () => {
  const writer = createDraftWriter();
  const page = { id: 1, updated_at: "base" };
  const send = jest.fn().mockRejectedValueOnce(new Error("stale")).mockResolvedValueOnce(page);
  const stale = writer.write(1, page, send);
  const queued = writer.write(1, page, send);
  await expect(writer.write(2, page, send)).resolves.toEqual(page);
  await expect(stale).rejects.toThrow("stale");
  await expect(queued).rejects.toThrow("stale");
  expect(send).toHaveBeenCalledTimes(2);
});

test("an edit from the intermediate autosave revision follows the last acknowledged revision", async () => {
  const writer = createDraftWriter();
  const page = { id: 4, updated_at: "a" };
  const send = jest.fn().mockResolvedValueOnce({ ...page, updated_at: "b" })
    .mockResolvedValueOnce({ ...page, updated_at: "c" })
    .mockResolvedValueOnce({ ...page, updated_at: "d" });
  await writer.write(1, page, send);
  await writer.write(1, { ...page, title: "Second" }, send);
  await writer.write(1, { ...page, updated_at: "b", title: "Third" }, send);
  expect(send).toHaveBeenLastCalledWith({ ...page, updated_at: "c", title: "Third" });
});
