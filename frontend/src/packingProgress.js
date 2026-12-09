export const PACKING_PROGRESS_PREFIX = "notion-travel-packing-progress-v1:";

export function readPackingProgress(storage = globalThis.localStorage) {
  const states = new Map();
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (!key?.startsWith(PACKING_PROGRESS_PREFIX) || key.length === PACKING_PROGRESS_PREFIX.length) continue;
    const state = storage.getItem(key);
    if (state === "packed" || state === "skipped") states.set(key.slice(PACKING_PROGRESS_PREFIX.length), state);
  }
  return states;
}

export function savePackingState(id, state, storage = globalThis.localStorage) {
  if (typeof id !== "string" || !id) throw new Error("缺少物品識別碼");
  if (!["packed", "skipped", null].includes(state)) throw new Error("行李狀態不正確");
  const key = `${PACKING_PROGRESS_PREFIX}${id}`;
  if (state === null) storage.removeItem(key);
  else storage.setItem(key, state);
}

export function resetPacked(storage = globalThis.localStorage) {
  for (const [id, state] of readPackingProgress(storage)) {
    if (state === "packed") savePackingState(id, null, storage);
  }
}
