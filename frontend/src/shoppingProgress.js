export const SHOPPING_PROGRESS_PREFIX = "notion-travel-shopping-purchased-v1:";

function progressKeys(storage) {
  return Array.from({ length: storage.length }, (_, index) => storage.key(index))
    .filter(key => key?.startsWith(SHOPPING_PROGRESS_PREFIX));
}

export function readPurchasedIds(storage = globalThis.localStorage) {
  return new Set(progressKeys(storage)
    .filter(key => key.length > SHOPPING_PROGRESS_PREFIX.length && storage.getItem(key) === "1")
    .map(key => key.slice(SHOPPING_PROGRESS_PREFIX.length)));
}

export function savePurchased(id, purchased, storage = globalThis.localStorage) {
  if (typeof id !== "string" || !id) throw new Error("缺少商品識別碼");
  const key = `${SHOPPING_PROGRESS_PREFIX}${id}`;
  if (purchased) storage.setItem(key, "1");
  else storage.removeItem(key);
}

export function resetPurchased(storage = globalThis.localStorage) {
  for (const key of progressKeys(storage)) storage.removeItem(key);
}
