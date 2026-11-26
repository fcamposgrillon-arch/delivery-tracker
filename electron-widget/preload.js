const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getOrders: () => ipcRenderer.invoke('orders:getAll'),
  addOrder: (order) => ipcRenderer.invoke('orders:add', order),
  updateOrder: (id, patch) => ipcRenderer.invoke('orders:update', id, patch),
  deleteOrder: (id) => ipcRenderer.invoke('orders:delete', id),
  hideWidget: () => ipcRenderer.invoke('widget:hide'),
});
