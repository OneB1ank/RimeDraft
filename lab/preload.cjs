const {contextBridge, ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('ipc',{postMessage:msg=>ipcRenderer.send('trace',msg)})
