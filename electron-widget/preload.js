const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getOrders: () => ipcRenderer.invoke('orders:getAll'),
  addOrder: (order) => ipcRenderer.invoke('orders:add', order),
  updateOrder: (id, patch) => ipcRenderer.invoke('orders:update', id, patch),
  deleteOrder: (id) => ipcRenderer.invoke('orders:delete', id),
  hideWidget: () => ipcRenderer.invoke('widget:hide'),
  gmailGetStatus: () => ipcRenderer.invoke('gmail:getStatus'),
  gmailConnect: (email, appPassword) => ipcRenderer.invoke('gmail:connect', { email, appPassword }),
  gmailDisconnect: () => ipcRenderer.invoke('gmail:disconnect'),
  gmailSyncNow: () => ipcRenderer.invoke('gmail:syncNow'),
  onGmailSynced: (callback) => ipcRenderer.on('gmail:synced', (_e, data) => callback(data)),
});
