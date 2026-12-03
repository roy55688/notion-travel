export const SHOPPING_OWNER_KEY = "notion-travel-shopping-owner-v1";

export function readOwnerPreference() {
  try { return localStorage.getItem(SHOPPING_OWNER_KEY) || ""; }
  catch { return ""; }
}

export function getShoppingOwners(items) {
  return [...new Set(items.map(item => item.owner).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "zh-Hant"));
}

export function getActiveOwner(owners, selectedOwner) {
  return owners.length > 1 && owners.includes(selectedOwner) ? selectedOwner : "";
}
