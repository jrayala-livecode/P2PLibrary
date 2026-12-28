const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  pickFolder: () => ipcRenderer.invoke("pick-folder"),
  prefill: () => ipcRenderer.invoke("prefill"),
  connect: (input) => ipcRenderer.invoke("connect", input),
  getSettings: () => ipcRenderer.invoke("get-settings"),
  saveSettings: (input) => ipcRenderer.invoke("save-settings", input),
  action: (name) => ipcRenderer.invoke("action", name),
  onStage: (cb) => ipcRenderer.on("stage", (_e, payload) => cb(payload)),
});
