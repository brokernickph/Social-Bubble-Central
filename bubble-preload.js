'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bubbleApi', {
  resize: (mode) => ipcRenderer.send('bubble:resize', mode),   // 'expanded' | 'collapsed'
  close: () => ipcRenderer.send('bubble:close'),
  reveal: () => ipcRenderer.send('bubble:reveal'),
  drag: (phase, x, y) => ipcRenderer.send('bubble:drag', { phase, x, y }),   // move the head's window
  onLayout: (cb) => ipcRenderer.on('bubble:layout', (e, l) => cb(l)),       // { mode, right, bottom }
  focus: () => ipcRenderer.send('bubble:focus'),
  openExternal: (url) => ipcRenderer.send('open-external', url),
  reportUnread: (payload) => ipcRenderer.send('bubble:unread', payload),  // { id, count, increased }
  setZoom: (id, zoom) => ipcRenderer.invoke('service:set-zoom', { id, zoom }),
  onZoomKey: (cb) => ipcRenderer.on('bubbly:zoom-key', (e, key) => cb(key)),
  onNavigate: (cb) => ipcRenderer.on('bubble:navigate', (e, url) => cb(url)),
  getAppearance: () => ipcRenderer.invoke('appearance:get'),               // { theme, accent }
  onAppearance: (cb) => ipcRenderer.on('bubbly:appearance', (e, a) => cb(a))
});
