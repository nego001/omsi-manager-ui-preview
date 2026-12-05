const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('autoLab',{
 step:action=>ipcRenderer.invoke('auto-lab:step',action),
 onState:callback=>ipcRenderer.on('auto-lab:state',(_event,state)=>callback(state))
});
