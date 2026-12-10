const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cimaElectron', {
    isElectron: true,
    setWindowIcon: (iconPath) => ipcRenderer.invoke('window:set-icon', iconPath),
});
