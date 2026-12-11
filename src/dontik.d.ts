
export {};
declare global {
  interface Window {
    dontik?: {\n      checkUpdates():Promise<{currentVersion:string;updateAvailable:boolean;latestVersion:string|null;releaseUrl:string|null;notes:string;error:string|null}>;\n      openRelease(url:string):Promise<{ok:boolean}>;
      startMacro(payload:{actions:{key:string;delayMs:number}[];loop:boolean;loopDelayMs:number}):Promise<{ok:boolean}>;
      stopMacro():Promise<{ok:boolean}>;
      onMacroStopped(callback:()=>void):()=>void;
      onRemoteMacrosUpdated(callback:(macros:any[])=>void):()=>void;
      onMacroStarted(callback:(name:string)=>void):()=>void;
      remoteStatus():Promise<{telegram:boolean;discord:boolean;telegramUsers:string[];discordUsers:string[]}>;
      remoteMaskedConfig():Promise<{telegramToken:string;discordToken:string;discordAppId:string}>;
      remotePairCode():Promise<{code:string;expiresInSeconds:number}>;
      remoteConfigure(args:{telegramToken:string;discordToken:string;discordAppId:string}):Promise<{telegram:boolean;discord:boolean;telegramUsers:string[];discordUsers:string[]}>;
      remoteRevoke(args:{platform:"telegram"|"discord";id:string}):Promise<{telegram:boolean;discord:boolean;telegramUsers:string[];discordUsers:string[]}>;
      bindMacros(macros:{id?:number;name:string;triggerKey:string;enabled:boolean;actions:{key:string;delayMs:number}[];mode:"Once"|"Loop";loopDelayMs:number}[]):Promise<{registered:number;conflicts:string[]}>;
      saveProfile(data:{name:string;profile:unknown}):Promise<{ok:boolean;name:string}>;
      listProfiles():Promise<{name:string;profile:unknown}[]>;
      loadProfile(name:string):Promise<{macros?:unknown;activeMacro?:number;keyBindings?:Record<string,number>}>;
    };
  }
}
