export function getView(pathname = "/") {
  return /^\/packing\/?$/.test(pathname) ? "packing" : /^\/shopping\/?$/.test(pathname) ? "shopping" : "trips";
}
