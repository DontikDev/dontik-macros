
import { contextBridge, ipcRenderer } from "electron";
contextBridge.exposeInMainWorld("dontik", {
  authBegin: () => ipcRenderer.invoke("auth:begin"),
  authTakeCallback: () => ipcRenderer.invoke("auth:take-callback"),
  authExchange: (code:string) => ipcRenderer.invoke("auth:exchange",code),
  authMe: () => ipcRenderer.invoke("auth:me"),
  authLogout: () => ipcRenderer.invoke("auth:logout"),
  authAdminUsers: (q:string,role:string) => ipcRenderer.invoke("auth:admin-users",q,role),
  authAdminRole: (discordId:string,role:string) => ipcRenderer.invoke("auth:admin-role",discordId,role),
  authAdminBlock: (discordId:string,blocked:boolean) => ipcRenderer.invoke("auth:admin-block",discordId,blocked),
  onAuthCallback: (callback:()=>void) => { const listener=()=>callback(); ipcRenderer.on("auth:callback",listener); return ()=>ipcRenderer.removeListener("auth:callback",listener); },
  checkUpdates: () => ipcRenderer.invoke("app:check-updates"),
  openRelease: (url: string) => ipcRenderer.invoke("app:open-release",url),
  retryVersionCheck: () => ipcRenderer.invoke("app:retry-version-check"),
  startMacro: (payload: {actions:{key:string;delayMs:number}[];loop:boolean;loopDelayMs:number}) => ipcRenderer.invoke("macro:start",payload),
  stopMacro: () => ipcRenderer.invoke("macro:stop"),
  bindMacros: (macros: unknown[]) => ipcRenderer.invoke("macro:bind",macros),
  remoteStatus: () => ipcRenderer.invoke("remote:status"),
  remoteMaskedConfig: () => ipcRenderer.invoke("remote:masked-config"),
  remotePairCode: () => ipcRenderer.invoke("remote:pair-code"),
  remoteConfigure: (args:{telegramToken:string;discordToken:string;discordAppId:string}) => ipcRenderer.invoke("remote:configure",args),
  remoteRevoke: (args:{platform:"telegram"|"discord";id:string}) => ipcRenderer.invoke("remote:revoke",args),
  onMacroStarted: (callback: (name:string)=>void) => {
    const listener = (_event: unknown, name:string) => callback(name);
    ipcRenderer.on("macro:started", listener);
    return () => ipcRenderer.removeListener("macro:started", listener);
  },
  onRemoteMacrosUpdated: (callback:(macros:any[])=>void) => {
    const listener = (_event:unknown, macros:any[]) => callback(macros);
    ipcRenderer.on("remote:macros-updated", listener);
    return () => ipcRenderer.removeListener("remote:macros-updated", listener);
  },
  onMacroStopped: (callback: () => void) => {
    const listener = () => callback();
    ipcRenderer.on("macro:stopped", listener);
    return () => ipcRenderer.removeListener("macro:stopped", listener);
  },
  saveProfile: (data:{name:string;profile:unknown}) => ipcRenderer.invoke("profile:save",data),
  listProfiles: () => ipcRenderer.invoke("profile:list"),
  loadProfile: (name:string) => ipcRenderer.invoke("profile:load",name)
});
