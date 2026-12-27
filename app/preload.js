const { contextBridge, ipcRenderer, webUtils } = require('electron');
const call = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);

contextBridge.exposeInMainWorld('hb', {
  pathFor: (file) => webUtils.getPathForFile(file),
  boards: {
    list: call('boards:list'), create: call('boards:create'), open: call('boards:open'), save: call('boards:save'),
    saveSync: (name, text) => ipcRenderer.sendSync('boards:saveSync', name, text),
    rename: call('boards:rename'), remove: call('boards:remove'), folder: call('boards:folder'),
  },
  settings: { get: call('settings:get'), set: call('settings:set') },
  media: { pick: call('media:pick'), locate: call('media:locate'), exists: call('media:exists'), copy: call('media:copy'), bytes: call('media:bytes'), sticker: call('media:sticker'), song: call('media:song'), ink: call('media:ink'), render: call('media:render'), url: call('media:url') },
  page: { read: call('page:read'), shot: call('page:shot'), capture: call('page:capture'), json: call('page:json'), external: call('page:external'), app: call('page:app'), apps: call('page:apps') },
  photo: { list: call('photo:list'), pick: call('photo:pick'), file: call('photo:file'), create: call('photo:create'), read: call('photo:read'), save: call('photo:save'), remove: call('photo:remove'), pages: call('photo:pages'), out: call('photo:out'), show: call('photo:show') },
  mini: { make: call('mini:make') }, find: { json: call('find:json'), links: call('find:links') },
  pin: call('win:pin'),
  onWebAdd: (fn) => ipcRenderer.on('web:add', (_e, ...a) => fn(...a)),
});
