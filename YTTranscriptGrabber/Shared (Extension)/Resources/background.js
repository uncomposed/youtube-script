const extensionApi = typeof chrome !== "undefined" ? chrome : (typeof browser !== "undefined" ? browser : null);
if (extensionApi && extensionApi.runtime && extensionApi.runtime.onInstalled) {
  extensionApi.runtime.onInstalled.addListener(() => {});
}
