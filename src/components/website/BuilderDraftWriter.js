// A Save clicked during autosave waits for that write. Only a successful
// write from this editor can advance the expected revision for a queued edit.
export function createDraftWriter() {
  const writes = new Map();
  const lastSaved = new Map();

  function write(companyId, payload, send) {
    const key = companyId + ":" + payload.id;
    const previous = writes.get(key) || lastSaved.get(key);
    const sameRevision = (a, b) => a.updated_at === b.updated_at &&
      a.assistant_draft_revision === b.assistant_draft_revision;
    const record = { payload };
    const persist = async () => {
      if (!previous) return send(payload);
      const saved = await previous.promise;
      if (!sameRevision(payload, previous.payload) && !sameRevision(payload, previous.sent)) {
        return send(payload);
      }
      record.sent = {
        ...payload,
        updated_at: saved.updated_at,
        ...(saved.assistant_draft_revision ? { assistant_draft_revision: saved.assistant_draft_revision } : {}),
      };
      return send(record.sent);
    };
    record.sent = payload;
    const promise = persist().then(saved => {
      lastSaved.set(key, { payload, sent: record.sent, promise: Promise.resolve(saved) });
      return saved;
    }).finally(() => {
      if (writes.get(key)?.promise === promise) writes.delete(key);
    });
    record.promise = promise;
    writes.set(key, record);
    return promise;
  }

  return { write, pending: (companyId, id) => writes.get(companyId + ":" + id)?.promise };
}
