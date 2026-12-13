
import { app, BrowserWindow, ipcMain, globalShortcut, shell, safeStorage } from "electron";
import path from "node:path";
import fs from "node:fs/promises";
import net from "node:net";
import { spawn, ChildProcess } from "node:child_process";
import { RemoteControl, RemoteMacro } from "./remote-control";

type MacroAction = { key: string; delayMs: number };
type MacroPayload = { actions: MacroAction[]; loop: boolean; loopDelayMs: number };
let macroProcess: ChildProcess | null = null;
let openRgbProcess: ChildProcess | null = null;
let hotkeyProcess: ChildProcess | null = null;
let runningMacroId: number | null = null;
let mainWindow: BrowserWindow | null = null;
const AUTH_API_BASE = process.env.DONTIK_API_URL || "https://SET-RAILWAY-DOMAIN";
const AUTH_FILE = () => path.join(app.getPath("userData"), "account-session.bin");
let pendingAuthCode: string | null = null;
let sessionToken: string | null = null;
type AccountUser = { discordId:string; username:string; globalName:string|null; avatarUrl:string|null; role:"admin"|"tester"|"user"|"premium"; createdAt:string; lastLoginAt:string|null; lastSeenAt:string|null };
async function loadAuthSession() { try { if (safeStorage.isEncryptionAvailable()) sessionToken=safeStorage.decryptString(await fs.readFile(AUTH_FILE())); } catch { sessionToken=null; } }
async function saveAuthSession(token:string|null) { sessionToken=token; if (!token) { await fs.rm(AUTH_FILE(),{force:true}); return; } if (!safeStorage.isEncryptionAvailable()) throw new Error("Windows secure storage is unavailable."); await fs.writeFile(AUTH_FILE(),safeStorage.encryptString(token)); }
function receiveAuthDeepLink(raw:string) { try { const url=new URL(raw); if(url.protocol!=="dontik-macros:" || url.hostname!=="auth") return; const code=url.searchParams.get("code"); if(code && /^[A-Za-z0-9_-]{32,128}$/.test(code)){pendingAuthCode=code;mainWindow?.webContents.send("auth:callback");} } catch {} }
if(process.platform==="win32") app.setAsDefaultProtocolClient("dontik-macros");

const RELEASES_API = "https://api.github.com/repos/DontikDev/dontik-macros/releases/latest";
const RELEASES_PAGE = "https://github.com/DontikDev/dontik-macros/releases";

function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/i, "").split(".").map(Number);
  const pb = b.replace(/^v/i, "").split(".").map(Number);
  if (pa.length !== 3 || pb.length !== 3 || [...pa, ...pb].some(n => !Number.isInteger(n) || n < 0)) {
    throw new Error("Invalid release version.");
  }
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

async function getLatestRelease(): Promise<{ version: string; url: string } | null> {
  const response = await fetch(RELEASES_API, {
    headers: { "Accept": "application/vnd.github+json", "User-Agent": "Dontik-Macros" },
    signal: AbortSignal.timeout(10000)
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}`);
  const release = await response.json() as { tag_name?: string; html_url?: string };
  const version = String(release.tag_name || "").replace(/^v/i, "");
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error("Invalid latest release tag.");
  const url = typeof release.html_url === "string" && release.html_url.startsWith(RELEASES_PAGE + "/")
    ? release.html_url : RELEASES_PAGE;
  return { version, url };
}

function showUpdateRequiredWindow(latestVersion: string | null, releaseUrl: string | null) {
  const win = new BrowserWindow({
    width: 560, height: 430, minWidth: 560, maxWidth: 560, minHeight: 430, maxHeight: 430,
    title: "Dontik Macros — Update required", backgroundColor: "#080b0a",
    autoHideMenuBar: true, frame: true, resizable: false, minimizable: true,
    maximizable: false, closable: true, alwaysOnTop: true,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  mainWindow = win;
  win.webContents.on("will-navigate", event => event.preventDefault());
  const outdated = !!latestVersion;
  const title = outdated ? "Обязательное обновление" : "Требуется подключение к интернету";
  const message = outdated
    ? `Установлена устаревшая версия Dontik Macros (${app.getVersion()}). Для продолжения необходимо установить последнюю версию ${latestVersion}.`
    : "Не удалось проверить версию приложения. Подключитесь к интернету и повторите проверку, чтобы продолжить.";
  const button = outdated
    ? `<button id="update">Скачать обновление ${latestVersion}</button>`
    : `<button id="retry">Повторить проверку</button>`;
  const script = outdated
    ? `document.getElementById("update").addEventListener("click",()=>window.dontik.openRelease(${JSON.stringify(releaseUrl || RELEASES_PAGE)}));`
    : `document.getElementById("retry").addEventListener("click",async()=>{const b=document.getElementById("retry");b.disabled=true;b.textContent="Проверяем…";const r=await window.dontik.retryVersionCheck();if(!r.ok){b.disabled=false;b.textContent="Повторить проверку";document.getElementById("message").textContent=r.outdated?"Доступна новая версия "+r.latestVersion+". Установите обновление.":"Не удалось проверить версию. Проверьте подключение к интернету и попробуйте снова.";}});`;
  const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
  <style>*{box-sizing:border-box}body{margin:0;height:100vh;background:#080b0a;color:#f3f5f3;font:15px Segoe UI,Arial,sans-serif;display:grid;place-items:center}.card{width:100%;padding:42px;text-align:center}.mark{font-size:42px;color:#83ff65;font-weight:800;letter-spacing:-4px}.tag{margin:22px 0 10px;color:#83ff65;font-size:11px;letter-spacing:3px;font-weight:700}h1{font-size:26px;margin:0 0 14px}p{color:#a6ada8;line-height:1.65;margin:0 auto 28px;max-width:440px}button{border:0;border-radius:10px;background:#83ff65;color:#071006;font-weight:800;font-size:14px;padding:14px 22px;cursor:pointer}button:hover{filter:brightness(1.08)}.foot{margin-top:22px;color:#68716b;font-size:11px}</style>
  <body><main class="card"><div class="mark">𝓓𝓜</div><div class="tag">DONTIK MACROS</div><h1>${title}</h1><p id="message">${message}</p>${button}<div class="foot">Вы можете закрыть приложение и установить обновление позже.</div></main><script>${script}</script></body></html>`;
  void win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html));
  return win;
}

// Allow only one running instance. A second launch activates the existing window.
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => {
    const deepLink=argv.find(value=>value.startsWith("dontik-macros://")); if(deepLink) receiveAuthDeepLink(deepLink);
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });
}

const allowedKeys = new Set([
  ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".split(""),
  "SPACE","ENTER","TAB","ESC","BACKSPACE","DELETE","INSERT","HOME","END","PAGEUP","PAGEDOWN",
  "UP","DOWN","LEFT","RIGHT","SHIFT","CTRL","ALT","CAPSLOCK","WIN","MENU","PRINTSCREEN","SCROLLLOCK","PAUSE","F1","F2","F3","F4","F5","F6",
  "F7","F8","F9","F10","F11","F12","F13","F14","F15","F16","F17","F18","F19","F20","F21","F22","F23","F24",
  "NUMPAD0","NUMPAD1","NUMPAD2","NUMPAD3","NUMPAD4","NUMPAD5","NUMPAD6","NUMPAD7","NUMPAD8","NUMPAD9","NUMPAD_ADD","NUMPAD_SUBTRACT","NUMPAD_MULTIPLY","NUMPAD_DIVIDE","NUMPAD_DECIMAL","NUMPAD_ENTER","NUMPAD_SEPARATOR","VOLUME_MUTE","VOLUME_DOWN","VOLUME_UP","MEDIA_NEXT","MEDIA_PREVIOUS","MEDIA_STOP","MEDIA_PLAY_PAUSE","BROWSER_BACK","BROWSER_FORWARD","BROWSER_REFRESH","BROWSER_STOP","BROWSER_SEARCH","BROWSER_FAVORITES","BROWSER_HOME","LAUNCH_MAIL","LAUNCH_MEDIA","LAUNCH_APP1","LAUNCH_APP2",
  "-","=","[","]",";","'","`",",",".","/","\\","ISO_EXTRA","ABNT_C1","ABNT_C2"
]);
const vk: Record<string, number> = {
  SPACE:0x20,ENTER:0x0D,TAB:0x09,ESC:0x1B,BACKSPACE:0x08,DELETE:0x2E,INSERT:0x2D,
  HOME:0x24,END:0x23,PAGEUP:0x21,PAGEDOWN:0x22,UP:0x26,DOWN:0x28,LEFT:0x25,RIGHT:0x27,
  SHIFT:0x10,CTRL:0x11,ALT:0x12,CAPSLOCK:0x14,WIN:0x5B,MENU:0x5D,PRINTSCREEN:0x2C,SCROLLLOCK:0x91,PAUSE:0x13,
  NUMPAD_ADD:0x6B,NUMPAD_SUBTRACT:0x6D,NUMPAD_MULTIPLY:0x6A,NUMPAD_DIVIDE:0x6F,NUMPAD_DECIMAL:0x6E,NUMPAD_ENTER:0x0D,NUMPAD_SEPARATOR:0x6C,ISO_EXTRA:0xE2,ABNT_C1:0xC1,ABNT_C2:0xC2,VOLUME_MUTE:0xAD,VOLUME_DOWN:0xAE,VOLUME_UP:0xAF,MEDIA_NEXT:0xB0,MEDIA_PREVIOUS:0xB1,MEDIA_STOP:0xB2,MEDIA_PLAY_PAUSE:0xB3,BROWSER_BACK:0xA6,BROWSER_FORWARD:0xA7,BROWSER_REFRESH:0xA8,BROWSER_STOP:0xA9,BROWSER_SEARCH:0xAA,BROWSER_FAVORITES:0xAB,BROWSER_HOME:0xAC,LAUNCH_MAIL:0xB4,LAUNCH_MEDIA:0xB5,LAUNCH_APP1:0xB6,LAUNCH_APP2:0xB7,
  "-":0xBD,"=":0xBB,"[":0xDB,"]":0xDD,";":0xBA,"'":0xDE,"`":0xC0,",":0xBC,".":0xBE,"/":0xBF,"\\":0xDC
};
for (let i=1;i<=24;i++) vk[`F${i}`]=0x70+i-1;
for (let i=0;i<=9;i++) vk[`NUMPAD${i}`]=0x60+i;
for (let i=0;i<=9;i++) vk[String(i)]=0x30+i;
for (let i=0;i<26;i++) vk[String.fromCharCode(65+i)]=0x41+i;

function stopMacro() {
  if (macroProcess && !macroProcess.killed) {
    try { macroProcess.kill(); } catch {}
  }
  macroProcess = null;
  runningMacroId = null;
  return { ok: true };
}

function startMacro(payload: MacroPayload) {
  if (process.platform !== "win32") throw new Error("Macro execution is currently supported on Windows only.");
  stopMacro();
  if (!payload || !Array.isArray(payload.actions) || payload.actions.length === 0) throw new Error("Add at least one key action.");
  if (payload.actions.length > 500) throw new Error("A macro can contain at most 500 actions.");
  const clean = payload.actions.map(a => {
    const key = String(a.key || "").toUpperCase();
    if (!allowedKeys.has(key)) throw new Error(`Unsupported key: ${key}`);
    const delayMs = Math.max(0, Math.min(10000, Math.round(Number(a.delayMs) || 0)));
    return { key, delayMs };
  });
  const loopDelayMs = payload.loop ? Math.max(1, Math.min(60000, Math.round(Number(payload.loopDelayMs) || 1))) : 0;
  const data = JSON.stringify({ actions: clean, loop: !!payload.loop, loopDelayMs });
  const script = `
$ErrorActionPreference = 'Stop'
$payload = '${data.replace(/'/g, "''")}' | ConvertFrom-Json
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class DontikKeySender {
  [DllImport("user32.dll", SetLastError=true)]
  public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
  public static void Tap(byte key, bool extended) {
    uint ext = extended ? 1u : 0u;
    keybd_event(key, 0, ext, UIntPtr.Zero);
    keybd_event(key, 0, 2u | ext, UIntPtr.Zero);
  }
}
"@
$map = @{
  SPACE=32; ENTER=13; TAB=9; ESC=27; BACKSPACE=8; DELETE=46; INSERT=45; HOME=36; END=35;
  PAGEUP=33; PAGEDOWN=34; UP=38; DOWN=40; LEFT=37; RIGHT=39; SHIFT=16; CTRL=17; ALT=18;
  CAPSLOCK=20; WIN=91; MENU=93; PRINTSCREEN=44; SCROLLLOCK=145; PAUSE=19; NUMPAD_ADD=107; NUMPAD_SUBTRACT=109; NUMPAD_MULTIPLY=106; NUMPAD_DIVIDE=111; NUMPAD_DECIMAL=110; NUMPAD_ENTER=13; NUMPAD_SEPARATOR=108; ISO_EXTRA=226; ABNT_C1=193; ABNT_C2=194; VOLUME_MUTE=173; VOLUME_DOWN=174; VOLUME_UP=175; MEDIA_NEXT=176; MEDIA_PREVIOUS=177; MEDIA_STOP=178; MEDIA_PLAY_PAUSE=179; BROWSER_BACK=166; BROWSER_FORWARD=167; BROWSER_REFRESH=168; BROWSER_STOP=169; BROWSER_SEARCH=170; BROWSER_FAVORITES=171; BROWSER_HOME=172; LAUNCH_MAIL=180; LAUNCH_MEDIA=181; LAUNCH_APP1=182; LAUNCH_APP2=183; '-'=189; '='=187; '['=219; ']'=221; ';'=186; "'"=222; '\`'=192; ','=188; '.'=190; '/'=191; '\\'=220
}
for ($i=1; $i -le 24; $i++) { $map["F$i"] = 0x70 + $i - 1 }
for ($i=0; $i -le 9; $i++) { $map["NUMPAD$i"] = 0x60 + $i }
for ($i=65; $i -le 90; $i++) { $map[[string][char]$i] = $i }
for ($i=48; $i -le 57; $i++) { $map[[string][char]$i] = $i }
do {
  foreach ($action in $payload.actions) {
    $code = $map[[string]$action.key]
    if ($null -eq $code) { throw "Unsupported key" }
    $extended = @('UP','DOWN','LEFT','RIGHT','INSERT','DELETE','HOME','END','PAGEUP','PAGEDOWN','WIN','MENU','NUMPAD_ENTER') -contains [string]$action.key
    [DontikKeySender]::Tap([byte]$code,[bool]$extended)
    if ($action.delayMs -gt 0) { Start-Sleep -Milliseconds $action.delayMs }
  }
  if ($payload.loop -and $payload.loopDelayMs -gt 0) { Start-Sleep -Milliseconds $payload.loopDelayMs }
} while ($payload.loop)
`;
  const encoded = Buffer.from(script, "utf16le").toString("base64");
  macroProcess = spawn("powershell.exe", ["-NoLogo","-NoProfile","-NonInteractive","-ExecutionPolicy","Bypass","-EncodedCommand",encoded], {
    windowsHide: true, stdio: "ignore"
  });
  const startedProcess = macroProcess;
  startedProcess.on("exit", () => {
    if (macroProcess === startedProcess) { macroProcess = null; runningMacroId = null; mainWindow?.webContents.send("macro:stopped"); }
  });
  startedProcess.on("error", () => {
    if (macroProcess === startedProcess) { macroProcess = null; runningMacroId = null; mainWindow?.webContents.send("macro:stopped"); }
  });
  return { ok: true };
}


type BoundMacro = {id?:number;name:string;triggerKey:string;enabled:boolean;actions:MacroAction[];mode:"Once"|"Loop";loopDelayMs:number};
function registerMacroHotkeys(macros:BoundMacro[]) {
  // Low-level hook observes key presses without blocking normal Windows typing.
  if (hotkeyProcess && !hotkeyProcess.killed) {
    try { hotkeyProcess.kill(); } catch {}
  }
  hotkeyProcess = null;
  const used = new Map<number,string>();
  const registrations: { id:number; vk:number; macroId:number; action:"start"|"stop"|"toggle" }[] = [];
  const conflicts:string[] = [];
  let nextId = 1;
  for (const macro of macros) {
    if (!macro.enabled || !Array.isArray(macro.actions) || !macro.actions.length) continue;
    const toggleKey=String(macro.triggerKey||"").toUpperCase();
    const assignments = [{key:toggleKey,action:"toggle" as const}];
    for (const assignment of assignments) {
      const code=vk[assignment.key];
      if (!code) { conflicts.push(`${assignment.key}: unsupported`); continue; }
      if (used.has(code)) { conflicts.push(`${assignment.key}: already assigned`); continue; }
      used.set(code,macro.name);
      registrations.push({id:nextId++,vk:code,macroId:Number(macro.id)||0,action:assignment.action});
    }
  }
  if (!registrations.length) return {registered:0,conflicts};
  const keyRows = registrations.map(x=>`  if ([DontikHotkeys]::AddKey(${x.id}, ${x.vk})) { } else { [Console]::WriteLine("ERROR:${x.id}") }`).join("\n");
  const script = `
$ErrorActionPreference='Stop'
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class DontikHotkeys {
 [StructLayout(LayoutKind.Sequential)] public struct KBDLLHOOKSTRUCT {
   public uint vkCode; public uint scanCode; public uint flags; public uint time; public UIntPtr dwExtraInfo;
 }
 public delegate IntPtr HookProc(int nCode, IntPtr wParam, IntPtr lParam);
 [DllImport("user32.dll", SetLastError=true)] public static extern IntPtr SetWindowsHookEx(int idHook, HookProc callback, IntPtr hMod, uint threadId);
 [DllImport("user32.dll", SetLastError=true)] public static extern bool UnhookWindowsHookEx(IntPtr hook);
 [DllImport("user32.dll")] public static extern IntPtr CallNextHookEx(IntPtr hook,int nCode,IntPtr wParam,IntPtr lParam);
 [DllImport("user32.dll")] public static extern int GetMessage(out MSG msg,IntPtr hWnd,uint min,uint max);
 [DllImport("user32.dll")] public static extern bool TranslateMessage(ref MSG msg);
 [DllImport("user32.dll")] public static extern IntPtr DispatchMessage(ref MSG msg);
 [StructLayout(LayoutKind.Sequential)] public struct POINT { public int x; public int y; }
 public struct MSG { public IntPtr hWnd; public UInt32 message; public UIntPtr wParam; public IntPtr lParam; public UInt32 time; public POINT pt; }
 static readonly Dictionary<uint,int> Keys = new Dictionary<uint,int>();
 static readonly HashSet<uint> Down = new HashSet<uint>();
 static HookProc Callback = HookCallback;
 static IntPtr Hook;
 public static bool AddKey(int id,uint key) { if(Keys.ContainsKey(key)) return false; Keys[key]=id; return true; }
 static IntPtr HookCallback(int code,IntPtr wParam,IntPtr lParam) {
   if(code>=0) {
     var data=(KBDLLHOOKSTRUCT)Marshal.PtrToStructure(lParam,typeof(KBDLLHOOKSTRUCT));
     bool up = wParam.ToInt32()==0x0101 || wParam.ToInt32()==0x0105;
     bool down = wParam.ToInt32()==0x0100 || wParam.ToInt32()==0x0104;
     if(up) Down.Remove(data.vkCode);
     if(down && !Down.Contains(data.vkCode)) {
       Down.Add(data.vkCode);
       int id;
       if(Keys.TryGetValue(data.vkCode,out id)) { Console.WriteLine("HOTKEY:"+id); Console.Out.Flush(); }
     }
   }
   // Critical: always pass the event on, so the physical key still types normally.
   return CallNextHookEx(Hook,code,wParam,lParam);
 }
 public static void Run() {
   Hook=SetWindowsHookEx(13,Callback,IntPtr.Zero,0);
   if(Hook==IntPtr.Zero) { Console.WriteLine("HOOK_ERROR"); Console.Out.Flush(); return; }
   Console.WriteLine("READY"); Console.Out.Flush();
   MSG msg;
   while(GetMessage(out msg,IntPtr.Zero,0,0)>0) { TranslateMessage(ref msg); DispatchMessage(ref msg); }
   UnhookWindowsHookEx(Hook);
 }
}
"@
${keyRows}
[DontikHotkeys]::Run()
`;
  const encoded = Buffer.from(script,"utf16le").toString("base64");
  const child = spawn("powershell.exe",["-NoLogo","-NoProfile","-NonInteractive","-ExecutionPolicy","Bypass","-EncodedCommand",encoded],{windowsHide:true,stdio:["ignore","pipe","ignore"]});
  hotkeyProcess=child;
  let output="";
  child.stdout?.on("data",(chunk:Buffer)=>{
    output += chunk.toString("utf8");
    const lines=output.split(/\r?\n/); output=lines.pop()||"";
    for(const line of lines){
      if(line.startsWith("HOTKEY:")){
        const id=Number(line.slice(7)), item=registrations.find(x=>x.id===id);
        if(!item)continue;
        const macro=macros.find(m=>Number(m.id)===item.macroId);
        if(!macro)continue;
        if(item.action==="toggle"){
          if(runningMacroId===item.macroId){
            stopMacro();mainWindow?.webContents.send("macro:stopped");
          }else{
            try{
              startMacro({actions:macro.actions,loop:macro.mode==="Loop",loopDelayMs:macro.loopDelayMs});
              runningMacroId=item.macroId;
              mainWindow?.webContents.send("macro:started",macro.name);
            }catch(error){mainWindow?.webContents.send("macro:error",error instanceof Error?error.message:String(error));}
          }
        }else if(item.action==="start"){
          try{
            startMacro({actions:macro.actions,loop:macro.mode==="Loop",loopDelayMs:macro.loopDelayMs});
            runningMacroId=item.macroId;
            mainWindow?.webContents.send("macro:started",macro.name);
          }catch(error){mainWindow?.webContents.send("macro:error",error instanceof Error?error.message:String(error));}
        }else{
          stopMacro();mainWindow?.webContents.send("macro:stopped");
        }
      }else if(line.startsWith("ERROR:")){
        const id=Number(line.slice(6)),item=registrations.find(x=>x.id===id);
        if(item)conflicts.push(`Toggle key for macro ${item.macroId} could not be registered`);
      }else if(line==="HOOK_ERROR"){
        conflicts.push("Could not install keyboard listener");
      }
    }
  });
  child.on("exit",()=>{if(hotkeyProcess===child)hotkeyProcess=null;});
  child.on("error",()=>{if(hotkeyProcess===child)hotkeyProcess=null;});
  return {registered:registrations.length,conflicts};
}

function packet(device: number, id: number, data = Buffer.alloc(0)) {
  const header = Buffer.alloc(16);
  header.write("ORGB",0,"ascii"); header.writeUInt32LE(device,4); header.writeUInt32LE(id,8); header.writeUInt32LE(data.length,12);
  return Buffer.concat([header,data]);
}
const socketBuffers = new WeakMap<net.Socket, Buffer>();
function readExact(socket: net.Socket, size: number, timeout = 2500): Promise<Buffer> {
  return new Promise((resolve,reject) => {
    let buf=socketBuffers.get(socket) ?? Buffer.alloc(0);
    socketBuffers.delete(socket);
    const timer=setTimeout(()=>{cleanup();reject(new Error("OpenRGB SDK response timed out."));},timeout);
    const onData=(chunk:Buffer)=>{
      buf=Buffer.concat([buf,chunk]);
      if(buf.length>=size){
        const result=buf.subarray(0,size);
        const rest=buf.subarray(size);
        if(rest.length) socketBuffers.set(socket,rest);
        cleanup();resolve(result);
      }
    };
    const onErr=(e:Error)=>{cleanup();reject(e);};
    const cleanup=()=>{clearTimeout(timer);socket.off("data",onData);socket.off("error",onErr);};
    if(buf.length>=size){const result=buf.subarray(0,size);const rest=buf.subarray(size);if(rest.length)socketBuffers.set(socket,rest);cleanup();resolve(result);return;}
    socket.on("data",onData);socket.on("error",onErr);
  });
}
async function connectOpenRgb(): Promise<net.Socket> {
  return new Promise((resolve,reject)=>{
    const s=net.createConnection({host:"127.0.0.1",port:6742});
    const timer=setTimeout(()=>{s.destroy();reject(new Error("OpenRGB SDK is not reachable on 127.0.0.1:6742. Start OpenRGB and enable its SDK server."));},1200);
    s.once("connect",()=>{clearTimeout(timer);s.setTimeout(5000);resolve(s);});
    s.once("error",e=>{clearTimeout(timer);reject(new Error("Cannot connect to OpenRGB. Enable the SDK server in OpenRGB."));});
  });
}
async function request(socket: net.Socket, device: number, id: number, data = Buffer.alloc(0)) {
  socket.write(packet(device,id,data));
  for(let attempt=0;attempt<8;attempt++){
    const head=await readExact(socket,16);
    if(head.toString("ascii",0,4)!=="ORGB") throw new Error("Invalid OpenRGB SDK packet.");
    const dev=head.readUInt32LE(4), packetId=head.readUInt32LE(8), size=head.readUInt32LE(12);
    if(size>4*1024*1024) throw new Error("OpenRGB SDK packet is unexpectedly large.");
    const body=size?await readExact(socket,size):Buffer.alloc(0);
    if(packetId===id) return {device:dev,id:packetId,data:body};
    if(packetId===100 || packetId===101 || packetId===102 || packetId===103) continue;
    throw new Error(`Unexpected OpenRGB SDK response packet ${packetId} (expected ${id}).`);
  }
  throw new Error("OpenRGB SDK did not return the requested packet.");
}
function parseControllerNameAndLedCount(data: Buffer) {
  let p=4;
  const u16=()=>{const v=data.readUInt16LE(p);p+=2;return v;};
  const u32=()=>{const v=data.readUInt32LE(p);p+=4;return v;};
  const skipString=()=>{const n=u16();const value=data.toString("utf8",p,p+Math.max(0,n-1));p+=n;return value;};
  const skipMode=()=>{
    skipString(); p+=4; // mode value (protocol v0)
    p+=4*5; // flags, speed min/max, colors min/max
    p+=4*3; // speed, direction, color mode
    const colors=u16(); p+=colors*4;
  };
  const skipMatrix=(n:number)=>{if(n){const h=u32(),w=u32();p+=Math.min(n-8,Math.max(0,h*w*4));}};
  try {
    p+=4; const name=skipString();
    const desc=skipString(), version=skipString(), serial=skipString(), location=skipString();
    const modes=u16(); p+=4; for(let i=0;i<modes;i++) skipMode();
    const zones=u16();
    for(let i=0;i<zones;i++){
      skipString(); p+=16; const matrix=u16(); skipMatrix(matrix);
    }
    const leds=u16();
    for(let i=0;i<leds;i++){skipString();p+=4;}
    return {name,ledCount:leds};
  } catch {
    return {name:"OpenRGB controller",ledCount:0};
  }
}
function sendOnly(socket: net.Socket, device: number, id: number, data = Buffer.alloc(0)) {
  socket.write(packet(device,id,data));
}
function bundledOpenRgbPath() {
  return app.isPackaged
    ? path.join(process.resourcesPath,"openrgb","OpenRGB.exe")
    : path.join(__dirname,"../vendor/openrgb-runtime/OpenRGB.exe");
}
async function ensureOpenRgbServer() {
  try { const s=await connectOpenRgb(); s.destroy(); return; } catch {}
  let launched=false;
  if(!openRgbProcess || openRgbProcess.killed) {
    const exe=bundledOpenRgbPath();
    try { await fs.access(exe); }
    catch { throw new Error("Bundled OpenRGB runtime was not found. Rebuild the installer with BUILD-EXE.bat."); }
    openRgbProcess=spawn(exe,["--server"],{windowsHide:true,stdio:"ignore"});
    launched=true;
    openRgbProcess.on("exit",()=>{openRgbProcess=null;});
    openRgbProcess.on("error",()=>{openRgbProcess=null;});
  }
  let lastError:unknown;
  for(let i=0;i<12;i++){
    await new Promise(resolve=>setTimeout(resolve,350));
    try { const s=await connectOpenRgb(); s.destroy(); if(launched) await new Promise(resolve=>setTimeout(resolve,1500)); return; } catch(e) { lastError=e; }
  }
  throw lastError instanceof Error?lastError:new Error("Bundled OpenRGB server did not start.");
}
async function getRgbDevices() {
  await ensureOpenRgbServer();
  const s=await connectOpenRgb();
  try {
    const countResponse=await request(s,0,0);
    const count=countResponse.data.readUInt32LE(0);
    if(count>128) throw new Error("OpenRGB reported an invalid controller count.");
    const devices=[];
    for(let i=0;i<count;i++){
      const data=await request(s,i,1);
      const parsed=parseControllerNameAndLedCount(data.data);
      devices.push({id:i,name:parsed.name,ledCount:parsed.ledCount});
    }
    return {connected:true,devices};
  } finally { s.destroy(); }
}
async function setRgbColor(deviceId:number,color:string,brightness:number) {
  if(!/^#[0-9a-fA-F]{6}$/.test(color)) throw new Error("Invalid RGB color.");
  const {devices}=await getRgbDevices();
  const device=devices.find(d=>d.id===deviceId);
  if(!device) throw new Error("Selected RGB device was not found.");
  if(!device.ledCount) throw new Error("Could not read the LED count for this device.");
  const s=await connectOpenRgb();
  try {
    sendOnly(s,deviceId,1100);
    const raw=color.slice(1);
    const r=parseInt(raw.slice(0,2),16),g=parseInt(raw.slice(2,4),16),b=parseInt(raw.slice(4,6),16);
    const factor=Math.max(0,Math.min(100,brightness))/100;
    const rr=Math.round(r*factor),gg=Math.round(g*factor),bb=Math.round(b*factor);
    const data=Buffer.alloc(6+device.ledCount*4);
    data.writeUInt32LE(2+device.ledCount*4,0);
    data.writeUInt16LE(device.ledCount,4);
    const packed=((bb<<16) | (gg<<8) | rr)>>>0;
    for(let i=0;i<device.ledCount;i++) data.writeUInt32LE(packed,6+i*4);
    sendOnly(s,deviceId,1050,data);
    await new Promise(resolve=>setTimeout(resolve,150));
    return {ok:true,device};
  } finally { s.destroy(); }
}


let rgbEffectTimer: NodeJS.Timeout | null = null;
let rgbEffectSocket: net.Socket | null = null;
function stopRgbEffect() {
  if(rgbEffectTimer){clearInterval(rgbEffectTimer);rgbEffectTimer=null;}
  if(rgbEffectSocket){rgbEffectSocket.destroy();rgbEffectSocket=null;}
  return {ok:true};
}
async function startRgbEffect(args:{deviceId:number;color:string;brightness:number;effect:string;speed:number}) {
  const effects=["static","breathing","rainbow","wave","strobe","cycle","scan","comet","fire","pulse"];
  if(!/^#[0-9a-fA-F]{6}$/.test(args.color)) throw new Error("Invalid RGB color.");
  if(!effects.includes(args.effect)) throw new Error("Unsupported lighting effect.");
  stopRgbEffect();
  const {devices}=await getRgbDevices();
  const targets=args.deviceId===-1?devices:devices.filter(d=>d.id===args.deviceId);
  if(!targets.length || targets.some(d=>!d.ledCount)) throw new Error("Selected RGB device(s) were not found or do not expose addressable LEDs.");
  const socket=await connectOpenRgb();
  rgbEffectSocket=socket;
  const br=Math.max(0,Math.min(100,args.brightness))/100;
  const base=args.color.slice(1);
  const baseRgb=[parseInt(base.slice(0,2),16),parseInt(base.slice(2,4),16),parseInt(base.slice(4,6),16)];
  const speed=Math.max(1,Math.min(100,Math.round(args.speed||50)));
  let phase=0;
  const hsv=(h:number)=>{h=((h%1)+1)%1*6;const x=1-Math.abs(h%2-1);if(h<1)return [1,x,0];if(h<2)return [x,1,0];if(h<3)return [0,1,x];if(h<4)return [0,x,1];if(h<5)return [x,0,1];return [1,0,x];};
  const render=()=>{
    if(!rgbEffectSocket || rgbEffectSocket.destroyed) return;
    for(const device of targets){
      const data=Buffer.alloc(6+device.ledCount*4);
      data.writeUInt32LE(2+device.ledCount*4,0);data.writeUInt16LE(device.ledCount,4);
      for(let i=0;i<device.ledCount;i++){
        const pos=i/Math.max(1,device.ledCount-1);
        let [r,g,b]=baseRgb;
        if(args.effect==="rainbow"||args.effect==="cycle") [r,g,b]=hsv(args.effect==="cycle"?phase:pos+phase);
        else if(args.effect==="wave"||args.effect==="scan"||args.effect==="comet"){
          const wave=args.effect==="scan"?Math.max(0,1-Math.abs(pos-((phase*2)%2>1?2-phase*2:phase*2))*device.ledCount/4):
            args.effect==="comet"?Math.max(0,1-(((pos-phase+1)%1)*device.ledCount/5)):0.22+0.78*(0.5+0.5*Math.sin(pos*Math.PI*4-phase*6.28));
          if(args.effect==="wave")[r,g,b]=hsv(pos+phase);
          const k=args.effect==="wave"?wave:wave;
          r*=k;g*=k;b*=k;
        }else if(args.effect==="breathing"||args.effect==="pulse"){
          const pulse=args.effect==="pulse"?Math.pow(Math.max(0,Math.sin(phase*6.28)),3):0.12+0.88*(0.5+0.5*Math.sin(phase*6.28));
          r*=pulse;g*=pulse;b*=pulse;
        }else if(args.effect==="strobe"){
          const on=Math.sin(phase*6.28*2)>0?1:0.03;r*=on;g*=on;b*=on;
        }else if(args.effect==="fire"){
          const flicker=0.25+0.75*Math.max(0,Math.sin(phase*11+i*1.7)*0.55+Math.sin(phase*5+i*.43)*.45);
          r=255*flicker;g= Math.min(190,baseRgb[1]||90)*flicker;b=Math.min(35,baseRgb[2])*flicker;
        }
        r=Math.round(Math.max(0,Math.min(255,r))*br);g=Math.round(Math.max(0,Math.min(255,g))*br);b=Math.round(Math.max(0,Math.min(255,b))*br);
        data.writeUInt32LE(((b<<16)|(g<<8)|r)>>>0,6+i*4);
      }
      sendOnly(socket,device.id,1050,data);
    }
    phase=(phase+Math.max(0.004,speed/12000))%1;
  };
  render();
  if(args.effect!=="static")rgbEffectTimer=setInterval(render,100);
  socket.on("error",()=>stopRgbEffect());
  return {ok:true,device:targets[0],devices:targets,effect:args.effect};
}


const remoteControl = new RemoteControl(app.getPath("userData"));
let currentBoundMacros: BoundMacro[] = [];
function remoteStatusText(){return macroProcess && !macroProcess.killed ? "Макрос выполняется" : "Макросы остановлены";}


function createWindow() {
  const win = new BrowserWindow({
    width:1440,height:920,minWidth:1050,minHeight:720,backgroundColor:"#080b0a",
    title:"Dontik Macros",icon:path.join(__dirname,"../dist/dontik-dm.png"),autoHideMenuBar:true,
    webPreferences:{preload:path.join(__dirname,"preload.js"),contextIsolation:true,nodeIntegration:false,sandbox:true}
  });
  mainWindow = win;
  win.on("closed",()=>{mainWindow=null;});
  win.webContents.on("did-fail-load", (_event, code, description, validatedURL) => {
    console.error("[Dontik] Renderer failed to load:", code, description, validatedURL);
  });
  win.webContents.on("render-process-gone", (_event, details) => {
    console.error("[Dontik] Renderer process exited:", details.reason, details.exitCode);
  });
  if(!app.isPackaged) win.loadURL("http://127.0.0.1:5173");
  else win.loadFile(path.join(__dirname,"../dist/index.html"));
}
if (gotTheLock) { app.on("open-url",(event,url)=>{event.preventDefault();receiveAuthDeepLink(url);}); }
if (gotTheLock) app.whenReady().then(async()=>{
  await loadAuthSession();
  const startupLink=process.argv.find(value=>value.startsWith("dontik-macros://")); if(startupLink) receiveAuthDeepLink(startupLink);
  ipcMain.handle("auth:begin",async()=>{
    if(!/^https:\/\//.test(AUTH_API_BASE)||AUTH_API_BASE.includes("SET-RAILWAY-DOMAIN")) throw new Error("Сначала укажи домен API Railway в настройках сборки.");
    await shell.openExternal(AUTH_API_BASE+"/auth/discord/start"); return {ok:true};
  });
  ipcMain.handle("auth:take-callback",()=>{const code=pendingAuthCode;pendingAuthCode=null;return code;});
  ipcMain.handle("auth:exchange",async(_e,code:string)=>{
    const response=await fetch(AUTH_API_BASE+"/auth/exchange",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code}),signal:AbortSignal.timeout(15000)});
    const data=await response.json() as {token?:string;user?:AccountUser;error?:string}; if(!response.ok||!data.token) throw new Error(data.error||"Не удалось войти.");
    await saveAuthSession(data.token); return data.user;
  });
  ipcMain.handle("auth:me",async()=>{
    if(!sessionToken)return null;
    const response=await fetch(AUTH_API_BASE+"/api/me",{headers:{Authorization:"Bearer "+sessionToken},signal:AbortSignal.timeout(10000)});
    if(response.status===401||response.status===403){await saveAuthSession(null);return null;}
    if(!response.ok)throw new Error("Не удалось проверить аккаунт.");
    const data=await response.json() as {user:AccountUser}; return data.user;
  });
  ipcMain.handle("auth:logout",async()=>{
    if(sessionToken) await fetch(AUTH_API_BASE+"/api/logout",{method:"POST",headers:{Authorization:"Bearer "+sessionToken},signal:AbortSignal.timeout(8000)}).catch(()=>{});
    await saveAuthSession(null); return {ok:true};
  });
  ipcMain.handle("auth:admin-users",async(_e,q:string,role:string)=>{
    if(!sessionToken)throw new Error("Сначала войдите в аккаунт.");
    const params=new URLSearchParams(); if(q)params.set("q",q);if(role)params.set("role",role);
    const response=await fetch(AUTH_API_BASE+"/api/admin/users?"+params.toString(),{headers:{Authorization:"Bearer "+sessionToken},signal:AbortSignal.timeout(10000)});
    const data=await response.json() as {users?:AccountUser[];error?:string};if(!response.ok)throw new Error(data.error||"Нет доступа.");return data.users||[];
  });
  ipcMain.handle("auth:admin-role",async(_e,discordId:string,role:string)=>{
    if(!sessionToken)throw new Error("Сначала войдите в аккаунт.");
    const response=await fetch(AUTH_API_BASE+"/api/admin/users/"+encodeURIComponent(discordId)+"/role",{method:"PATCH",headers:{Authorization:"Bearer "+sessionToken,"Content-Type":"application/json"},body:JSON.stringify({role}),signal:AbortSignal.timeout(10000)});
    const data=await response.json() as {error?:string};if(!response.ok)throw new Error(data.error||"Не удалось изменить роль.");return {ok:true};
  });
  ipcMain.handle("auth:admin-block",async(_e,discordId:string,blocked:boolean)=>{
    if(!sessionToken)throw new Error("Сначала войдите в аккаунт.");
    const response=await fetch(AUTH_API_BASE+"/api/admin/users/"+encodeURIComponent(discordId)+"/block",{method:"PATCH",headers:{Authorization:"Bearer "+sessionToken,"Content-Type":"application/json"},body:JSON.stringify({blocked}),signal:AbortSignal.timeout(10000)});
    const data=await response.json() as {error?:string};if(!response.ok)throw new Error(data.error||"Не удалось изменить блокировку.");return {ok:true};
  });
  ipcMain.handle("app:check-updates", async () => {
    const currentVersion=app.getVersion();
    try {
      const response=await fetch("https://api.github.com/repos/DontikDev/dontik-macros/releases/latest",{headers:{"Accept":"application/vnd.github+json","User-Agent":"Dontik-Macros"},signal:AbortSignal.timeout(8000)});
      if(response.status===404)return {currentVersion,updateAvailable:false,latestVersion:null,releaseUrl:null,notes:"",error:null};
      if(!response.ok)throw new Error(`GitHub returned HTTP ${response.status}`);
      const release=await response.json() as {tag_name?:string;html_url?:string;body?:string};
      const latestVersion=String(release.tag_name||"").replace(/^v/i,"");
      const parse=(v:string)=>{const parts=v.split(".");if(parts.length!==3)return null;const nums=parts.map(x=>Number(x.split(/[-+]/)[0]));return nums.every(Number.isInteger)?nums:null;};
      const current=parse(currentVersion),latest=parse(latestVersion);
      if(!current||!latest)throw new Error("Unsupported release version format.");
      const updateAvailable=latest[0]>current[0]||(latest[0]===current[0]&&latest[1]>current[1])||(latest[0]===current[0]&&latest[1]===current[1]&&latest[2]>current[2]);
      const releaseUrl=typeof release.html_url==="string"&&release.html_url.startsWith("https://github.com/DontikDev/dontik-macros/releases/tag/")?release.html_url:"https://github.com/DontikDev/dontik-macros/releases";
      return {currentVersion,updateAvailable,latestVersion,releaseUrl,notes:String(release.body||"").slice(0,4000),error:null};
    }catch(error){return {currentVersion,updateAvailable:false,latestVersion:null,releaseUrl:null,notes:"",error:error instanceof Error?error.message:"Update check failed"};}
  });
  ipcMain.handle("app:open-release",async(_event,url:string)=>{
    if(typeof url!=="string"||!(url==="https://github.com/DontikDev/dontik-macros/releases"||url.startsWith("https://github.com/DontikDev/dontik-macros/releases/")))throw new Error("Invalid update link.");
    await shell.openExternal(url);return {ok:true};
  });
  ipcMain.handle("app:retry-version-check", async () => {
    try {
      const latest = await getLatestRelease();
      if (latest && compareVersions(app.getVersion(), latest.version) < 0) {
        return { ok: false, outdated: true, latestVersion: latest.version, releaseUrl: latest.url };
      }
      const lockedWindow = mainWindow;
      if (lockedWindow && !lockedWindow.isDestroyed()) lockedWindow.destroy();
      mainWindow = null;
      await remoteControl.load();
      await remoteControl.restart();
      createWindow();
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Version check failed" };
    }
  });
  ipcMain.handle("macro:start",(_e,payload)=>{const result=startMacro(payload);mainWindow?.webContents.send("macro:started","Manual run");return result;});
  ipcMain.handle("macro:stop",()=>stopMacro());
  ipcMain.handle("macro:bind",(_e,macros:BoundMacro[])=>{currentBoundMacros=Array.isArray(macros)?macros:[];return registerMacroHotkeys(currentBoundMacros);});
  remoteControl.setHandlers(
    ()=>currentBoundMacros.map(m=>({...m,id:Number((m as any).id)||0})).filter(m=>m.id>0) as RemoteMacro[],
    m=>{startMacro({actions:m.actions,loop:m.mode==="Loop",loopDelayMs:m.loopDelayMs});mainWindow?.webContents.send("macro:started",m.name);},
    ()=>{stopMacro();mainWindow?.webContents.send("macro:stopped");},
    remoteStatusText,
    (remoteMacros)=>{currentBoundMacros=remoteMacros.map(rm=>{const prev=currentBoundMacros.find(x=>x.id===rm.id);return {...prev,...rm,triggerKey:prev?.triggerKey||"F9",enabled:prev?.enabled||false};});mainWindow?.webContents.send("remote:macros-updated",currentBoundMacros);}
  );
  ipcMain.handle("remote:status",()=>remoteControl.getStatus());
  ipcMain.handle("remote:masked-config",()=>remoteControl.getMaskedConfig());
  ipcMain.handle("remote:pair-code",()=>remoteControl.generatePairCode());
  ipcMain.handle("remote:configure",(_e,args)=>remoteControl.configure(args));
  ipcMain.handle("remote:revoke",(_e,args)=>remoteControl.revoke(args.platform,args.id));
  ipcMain.handle("profile:save",async(_e,data)=>{
    const dir=path.join(app.getPath("userData"),"profiles"); await fs.mkdir(dir,{recursive:true});
    const safe=String(data.name||"Default").replace(/[^a-z0-9-_ ]/gi,"").slice(0,40)||"Default";
    await fs.writeFile(path.join(dir,`${safe}.json`),JSON.stringify(data.profile,null,2),"utf8");
    return {ok:true,name:safe};
  });
  ipcMain.handle("profile:list",async()=>{
    const dir=path.join(app.getPath("userData"),"profiles"); await fs.mkdir(dir,{recursive:true});
    const files=(await fs.readdir(dir)).filter(f=>f.endsWith(".json"));
    return Promise.all(files.map(async f=>({name:f.slice(0,-5),profile:JSON.parse(await fs.readFile(path.join(dir,f),"utf8"))})));
  });
  ipcMain.handle("profile:load",async(_e,name:string)=>{
    const dir=path.join(app.getPath("userData"),"profiles"); await fs.mkdir(dir,{recursive:true});
    const safe=String(name||"").replace(/[^a-z0-9-_ ]/gi,"").slice(0,40);
    if(!safe) throw new Error("Invalid profile name.");
    const file=path.join(dir,`${safe}.json`);
    return JSON.parse(await fs.readFile(file,"utf8"));
  });
  let latestRelease: { version: string; url: string } | null = null;
  let verificationError: string | null = null;
  try { latestRelease = await getLatestRelease(); }
  catch (error) { verificationError = error instanceof Error ? error.message : "Version check failed"; }

  if (latestRelease && compareVersions(app.getVersion(), latestRelease.version) < 0) {
    showUpdateRequiredWindow(latestRelease.version, latestRelease.url);
    app.on("activate", () => { const win = BrowserWindow.getAllWindows()[0]; if (win) { win.show(); win.focus(); } });
    return;
  }
  if (verificationError) {
    showUpdateRequiredWindow(null, null);
    app.on("activate", () => { const win = BrowserWindow.getAllWindows()[0]; if (win) { win.show(); win.focus(); } });
    return;
  }

  await remoteControl.load();
  await remoteControl.restart();
  createWindow();
  app.on("activate",()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});
});
app.on("before-quit",()=>{void remoteControl.stopAll();stopMacro();stopRgbEffect();globalShortcut.unregisterAll();if(hotkeyProcess&&!hotkeyProcess.killed)hotkeyProcess.kill();if(openRgbProcess&&!openRgbProcess.killed)openRgbProcess.kill();});
app.on("window-all-closed",()=>{if(process.platform!=="darwin")app.quit();});
