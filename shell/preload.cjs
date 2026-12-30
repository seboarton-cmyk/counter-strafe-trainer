const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('trainer', {
  version: () => ipcRenderer.invoke('version'), check: () => ipcRenderer.invoke('check'),
  install: () => ipcRenderer.invoke('install'), openDownload: () => ipcRenderer.invoke('download'), ready: () => ipcRenderer.send('ready'),
});
