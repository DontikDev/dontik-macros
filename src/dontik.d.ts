
export {};
declare global {
  interface Window {
    dontik?: {
      authBegin():Promise<{ok:boolean}>;
      authTakeCallback():Promise<string|null>;
      authExchange(code:string):Promise<{discordId:string;username:string;globalName:string|null;avatarUrl:string|null;role:"admin"|"tester"|"user"|"premium"}>;
      authMe():Promise<{discordId:string;username:string;globalName:string|null;avatarUrl:string|null;role:"admin"|"tester"|"user"|"premium";isBlocked:boolean;createdAt:string;lastLoginAt:string|null;lastSeenAt:string|null}|null>;
      authLogout():Promise<{ok:boolean}>;
      authAdminUsers(q:string,role:string):Promise<{discordId:string;username:string;globalName:string|null;avatarUrl:string|null;role:"admin"|"tester"|"user"|"premium";isBlocked:boolean;createdAt:string;lastLoginAt:string|null;lastSeenAt:string|null}[]>;
      authAdminRole(discordId:string,role:string):Promise<{ok:boolean}>;
      authAdminBlock(discordId:string,blocked:boolean):Promise<{ok:boolean}>;
      onAuthCallback(callback:()=>void):()=>void;
      checkUpdates():Promise<{currentVersion:string;updateAvailable:boolean;latestVersion:string|null;releaseUrl:string|null;notes:string;error:string|null}>;
      openRelease(url:string):Promise<{ok:boolean}>;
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
