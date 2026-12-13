
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Activity, AudioWaveform, Command, Keyboard, Layers3, Plus, Search, Settings2, Sparkles, Zap, Play, Repeat2, CircleStop, Save, Trash2, ChevronDown, Monitor, CheckCircle2, Download, Upload, AlarmClock, Clock, } from "lucide-react";
import Keyboard2D from "./Keyboard2D";

type Action = { key: string; delayMs: number };
type Macro = { id: number; name: string; mode: "Once" | "Loop"; actions: Action[]; loopDelayMs: number; triggerKey: string; enabled: boolean };
const initialMacros: Macro[] = [
  { id: 1, name: "Quick combo", mode: "Once", actions: [{key:"W",delayMs:80},{key:"W",delayMs:80},{key:"A",delayMs:80},{key:"D",delayMs:80},{key:"SPACE",delayMs:120}], loopDelayMs:300, triggerKey:"E", enabled: false },
  { id: 2, name: "Movement loop", mode: "Loop", actions: [{key:"W",delayMs:120},{key:"A",delayMs:120},{key:"D",delayMs:120},{key:"S",delayMs:120}], loopDelayMs:250, triggerKey:"F7", enabled: false },
  { id: 3, name: "Rapid sequence", mode: "Once", actions: [{key:"E",delayMs:45},{key:"E",delayMs:45},{key:"R",delayMs:45}], loopDelayMs:200, triggerKey:"F8", enabled: false }
];
const keyOptions = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "SPACE", "ENTER", "TAB", "ESC", "BACKSPACE", "SHIFT", "CTRL", "ALT", "WIN", "MENU", "CAPSLOCK", "PRINTSCREEN", "SCROLLLOCK", "PAUSE", "INSERT", "DELETE", "HOME", "END", "PAGEUP", "PAGEDOWN", "UP", "DOWN", "LEFT", "RIGHT", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "F13", "F14", "F15", "F16", "F17", "F18", "F19", "F20", "F21", "F22", "F23", "F24", "NUMPAD0", "NUMPAD1", "NUMPAD2", "NUMPAD3", "NUMPAD4", "NUMPAD5", "NUMPAD6", "NUMPAD7", "NUMPAD8", "NUMPAD9", "NUMPAD_ADD", "NUMPAD_SUBTRACT", "NUMPAD_MULTIPLY", "NUMPAD_DIVIDE", "NUMPAD_DECIMAL", "NUMPAD_ENTER", "NUMPAD_SEPARATOR", "NUMLOCK", "PRINTSCREEN", "SCROLLLOCK", "PAUSE", "VOLUME_MUTE", "VOLUME_DOWN", "VOLUME_UP", "MEDIA_NEXT", "MEDIA_PREVIOUS", "MEDIA_STOP", "MEDIA_PLAY_PAUSE", "BROWSER_BACK", "BROWSER_FORWARD", "BROWSER_REFRESH", "BROWSER_STOP", "BROWSER_SEARCH", "BROWSER_FAVORITES", "BROWSER_HOME", "LAUNCH_MAIL", "LAUNCH_MEDIA", "LAUNCH_APP1", "LAUNCH_APP2", "~", "-", "=", "[", "]", "\\\\", ";", "'", ",", ".", "/", "[", "]", ";", "'", "`", ",", ".", "/", "\\", "ISO_EXTRA", "ABNT_C1", "ABNT_C2"];

type ScheduleEntry = { id: number; macroId: number; time: string; days: number[]; enabled: boolean };
type SavedWorkspace = {
  macros: Macro[];
  activeMacro: number;
  keyBindings: Record<string, number>;
  profileName: string;
  schedules?: ScheduleEntry[];
};
const WORKSPACE_STORAGE_KEY = "dontik.workspace.v1";
const PREFERENCES_STORAGE_KEY = "dontik.preferences.v1";
const SCHEDULE_FIRED_STORAGE_KEY = "dontik.schedule-fired.v1";
const CUSTOM_BG_DB = "dontik-custom-background";
const CUSTOM_BG_STORE = "assets";
function openCustomBgDb(): Promise<IDBDatabase> {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open(CUSTOM_BG_DB,1);
    request.onupgradeneeded = () => {
      const db=request.result;
      if(!db.objectStoreNames.contains(CUSTOM_BG_STORE)) db.createObjectStore(CUSTOM_BG_STORE);
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
async function saveCustomBgImage(value:string):Promise<void>{
  const db=await openCustomBgDb();
  await new Promise<void>((resolve,reject)=>{
    const tx=db.transaction(CUSTOM_BG_STORE,"readwrite");
    tx.objectStore(CUSTOM_BG_STORE).put(value,"floating-png");
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error);
    tx.onabort=()=>reject(tx.error);
  });
  db.close();
}
async function loadCustomBgImage():Promise<string>{
  const db=await openCustomBgDb();
  const value=await new Promise<string>((resolve,reject)=>{
    const tx=db.transaction(CUSTOM_BG_STORE,"readonly");
    const request=tx.objectStore(CUSTOM_BG_STORE).get("floating-png");
    request.onsuccess=()=>resolve(typeof request.result==="string"?request.result:"");
    request.onerror=()=>reject(request.error);
  });
  db.close();
  return value;
}
async function deleteCustomBgImage():Promise<void>{
  const db=await openCustomBgDb();
  await new Promise<void>((resolve,reject)=>{
    const tx=db.transaction(CUSTOM_BG_STORE,"readwrite");
    tx.objectStore(CUSTOM_BG_STORE).delete("floating-png");
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error);
  });
  db.close();
}

function readWorkspace(): Partial<SavedWorkspace> | null {
  try {
    const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
    return raw ? JSON.parse(raw) as Partial<SavedWorkspace> : null;
  } catch { return null; }
}



function rgbToHsv(hex:string){
  const n=parseInt(hex.replace("#",""),16),r=((n>>16)&255)/255,g=((n>>8)&255)/255,b=(n&255)/255;
  const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
  let h=0;
  if(d){if(max===r)h=60*(((g-b)/d)%6);else if(max===g)h=60*((b-r)/d+2);else h=60*((r-g)/d+4);}
  return {h:(h+360)%360,s:max===0?0:d/max,v:max};
}
function hsvToRgbHex(h:number,s:number,v:number){
  const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c;
  let r=0,g=0,b=0;
  if(h<60){r=c;g=x;}else if(h<120){r=x;g=c;}else if(h<180){g=c;b=x;}else if(h<240){g=x;b=c;}else if(h<300){r=x;b=c;}else{r=c;b=x;}
  return "#"+[r,g,b].map(n=>Math.round((n+m)*255).toString(16).padStart(2,"0")).join("").toUpperCase();
}

export default function App() {
  const importFileRef = useRef<HTMLInputElement>(null);
  const [section, setSection] = useState("Macros");
  const [selectedKey, setSelectedKey] = useState("E");
  const [capturingKey, setCapturingKey] = useState<null | {kind:"action";index:number} | {kind:"trigger"}>(null);
  const [keyBindings, setKeyBindings] = useState<Record<string,number>>({E:1});
  const [macros, setMacros] = useState<Macro[]>(initialMacros);
  const [schedules, setSchedules] = useState<ScheduleEntry[]>([]);
  const scheduleLastFired = useRef<Record<string,string>>({});
  const [activeMacro, setActiveMacro] = useState(1);
  const [running, setRunning] = useState(false);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("Ready");
  const [profileName, setProfileName] = useState("Default setup");
  const [profiles, setProfiles] = useState<string[]>([]);
  const [autoSave, setAutoSave] = useState(true);
  const [keyboardSoundEnabled, setKeyboardSoundEnabled] = useState(true);
  const [soundVolume, setSoundVolume] = useState(65);
  const keyboardSoundRef = useRef<HTMLAudioElement | null>(null);
  const [language, setLanguage] = useState<"en" | "ru">("en");
  const [accentColor,setAccentColor]=useState("#83ff65");
  const [hexDraft,setHexDraft]=useState("#83ff65");
  const [accentEnd,setAccentEnd]=useState("#8B5CFF");
  const [gradientEnabled,setGradientEnabled]=useState(false);
  const [backgroundEffect,setBackgroundEffect]=useState("none");
  const [customBgImage,setCustomBgImage]=useState("");
  const [customBgCount,setCustomBgCount]=useState(16);
  const [customBgSize,setCustomBgSize]=useState(64);
  const [customBgSpeed,setCustomBgSpeed]=useState(18);
  const [savedBotMasks,setSavedBotMasks]=useState({telegramToken:"",discordToken:"",discordAppId:""});
  const [secondHexDraft,setSecondHexDraft]=useState("#8B5CFF");
  const [paletteOpen,setPaletteOpen]=useState(false);
  const [paletteHue,setPaletteHue]=useState(0);
  const paletteRef=useRef<HTMLDivElement|null>(null);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [telegramToken,setTelegramToken]=useState("");
  const [discordToken,setDiscordToken]=useState("");
  const [discordAppId,setDiscordAppId]=useState("");
  const [remoteStatus,setRemoteStatus]=useState({telegram:false,discord:false,telegramUsers:[] as string[],discordUsers:[] as string[]});
  const [pairCode,setPairCode]=useState("");
  const [lastSaved, setLastSaved] = useState("");
  const [updateInfo,setUpdateInfo]=useState<{currentVersion:string;updateAvailable:boolean;latestVersion:string|null;releaseUrl:string|null;notes:string;error:string|null}|null>(null);
  const [checkingUpdates,setCheckingUpdates]=useState(false);
  const [showUpdateReminder,setShowUpdateReminder]=useState(false);
  const current = macros.find(m => m.id === activeMacro) ?? macros[0];
  const checkForUpdates = async () => {
    if (!window.dontik?.checkUpdates) return;
    setCheckingUpdates(true);
    try {
      const result = await window.dontik.checkUpdates();
      setUpdateInfo(result);
      if (result.updateAvailable && result.latestVersion) {
        const ignoredVersion = window.localStorage.getItem("dontik-update-never-remind-version");
        if (ignoredVersion !== result.latestVersion) setShowUpdateReminder(true);
      }
    }
    catch (error) { setUpdateInfo({currentVersion:"1.1.9",updateAvailable:false,latestVersion:null,releaseUrl:null,notes:"",error:error instanceof Error?error.message:t("Could not check for updates","Не удалось проверить обновления")}); }
    finally { setCheckingUpdates(false); }
  };
  useEffect(() => { void checkForUpdates(); }, []);
  useEffect(() => {
    if (!capturingKey) return;
    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (["Shift","Control","Alt","Meta"].includes(event.key)) return;
      if (event.key === "Escape") { setCapturingKey(null); setNotice(t("Key assignment cancelled","Назначение клавиши отменено")); return; }
      const map: Record<string,string> = {
        " ":"SPACE","Enter":"ENTER","Tab":"TAB","Escape":"ESC","Backspace":"BACKSPACE",
        "CapsLock":"CAPSLOCK","PrintScreen":"PRINTSCREEN","ScrollLock":"SCROLLLOCK","Pause":"PAUSE",
        "Insert":"INSERT","Delete":"DELETE","Home":"HOME","End":"END","PageUp":"PAGEUP","PageDown":"PAGEDOWN",
        "ArrowUp":"UP","ArrowDown":"DOWN","ArrowLeft":"LEFT","ArrowRight":"RIGHT",
        "Meta":"WIN","ContextMenu":"MENU"
      };
      let key = map[event.key] ?? (event.key.length===1 ? event.key.toUpperCase() : event.key.toUpperCase());
      if (event.code.startsWith("Numpad") && /^Numpad[0-9]$/.test(event.code)) key = "NUMPAD"+event.code.slice(-1);
      if (event.code.startsWith("F") && /^F([1-9]|1[0-9]|2[0-4])$/.test(event.code)) key = event.code;
      if (!keyOptions.includes(key)) { setNotice(t(`Key ${key} is not supported`,`Клавиша ${key} не поддерживается`)); return; }
      if (capturingKey.kind === "trigger" && !["SHIFT","CTRL","ALT","WIN","MENU"].includes(key)) {
        updateMacro(current.id,{triggerKey:key}); setNotice(t(`Start key assigned: ${key}`,`Клавиша запуска установлена: ${key}`));
      } else if (capturingKey.kind === "action") {
        updateAction(capturingKey.index,{key}); setSelectedKey(key); setNotice(t(`Action key assigned: ${key}`,`Клавиша действия установлена: ${key}`));
      }
      setCapturingKey(null);
    };
    window.addEventListener("keydown",onKeyDown,true);
    return () => window.removeEventListener("keydown",onKeyDown,true);
  }, [capturingKey,current,language]);
  const selectedBindingId = keyBindings[selectedKey] ?? activeMacro;
  const selectedBinding = macros.find(m=>m.id===selectedBindingId) ?? current;
  const selectedKeyMacroEnabled = !!selectedBinding?.enabled && selectedBinding.triggerKey === (canonicalKey(selectedKey) ?? "");
  const filtered = useMemo(() => macros.filter(m => m.name.toLowerCase().includes(query.toLowerCase())), [macros, query]);
  const t = (en: string, ru: string) => language === "ru" ? ru : en;
  function playMacroSound(kind: "activate" | "deactivate") {
    if (!keyboardSoundEnabled || soundVolume <= 0) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const context = new AudioContextClass();
      const now = context.currentTime;
      const master = context.createGain();
      master.gain.setValueAtTime(Math.max(0, Math.min(1, soundVolume / 100)) * 0.22, now);
      master.connect(context.destination);
      const tone = (frequency: number, start: number, duration: number, type: OscillatorType, peak: number) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, now + start);
        gain.gain.setValueAtTime(0.0001, now + start);
        gain.gain.exponentialRampToValueAtTime(peak, now + start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
        oscillator.connect(gain); gain.connect(master);
        oscillator.start(now + start); oscillator.stop(now + start + duration + 0.02);
      };
      if (kind === "activate") {
        tone(1046.5, 0, 0.42, "sine", 0.9);
        tone(1568, 0.08, 0.5, "sine", 0.42);
        tone(2093, 0.16, 0.58, "sine", 0.2);
      } else {
        tone(740, 0, 0.16, "triangle", 0.6);
        tone(493.9, 0.11, 0.22, "triangle", 0.48);
        tone(329.6, 0.25, 0.32, "sine", 0.32);
      }
      window.setTimeout(() => { void context.close().catch(() => {}); }, 1000);
    } catch {}
  }
  function playKeyboardSound() {
    if (!keyboardSoundEnabled) return;
    try {
      const audio = keyboardSoundRef.current ?? new Audio("data:audio/mpeg;base64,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");
      keyboardSoundRef.current = audio;
      audio.volume = Math.max(0, Math.min(1, soundVolume / 100));
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {}
  }
  useEffect(() => {
    const onControlClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const control = target.closest('button, [role="button"], a[href], summary, select, input[type="button"], input[type="submit"], label.subtle-button, label.custom-image-upload, .nav-item, [data-clickable="true"]');
      if (!control) return;
      if (control.closest('[data-keyboard-key="true"]')) return;
      playKeyboardSound();
    };
    document.addEventListener("click", onControlClick, true);
    return () => document.removeEventListener("click", onControlClick, true);
  }, [keyboardSoundEnabled, soundVolume]);

  useEffect(() => { document.documentElement.lang = language; setNotice(language === "ru" ? "Готово" : "Ready"); }, [language]);
  const nav = [{ label: "Macros", title: t("Macros", "Макросы"), icon: Command }, { label: "Profiles", title: t("Profiles", "Профили"), icon: Layers3 }, { label: "Bots", title: t("Bots", "Боты"), icon: Activity }, { label: "Schedule", title: t("Schedule", "Расписание"), icon: AlarmClock }, ];
  useEffect(() => {
    const saved = readWorkspace();
    if (saved) {
      if (Array.isArray(saved.macros) && saved.macros.length) setMacros(saved.macros);
      if (typeof saved.activeMacro === "number") setActiveMacro(saved.activeMacro);
      if (saved.keyBindings) setKeyBindings(saved.keyBindings);
      if (typeof saved.profileName === "string") setProfileName(saved.profileName);
      if (Array.isArray(saved.schedules)) setSchedules(saved.schedules.filter((x:any)=>x && Number.isFinite(Number(x.id)) && Number.isFinite(Number(x.macroId)) && /^([01]\d|2[0-3]):[0-5]\d$/.test(String(x.time)) && Array.isArray(x.days)).map((x:any)=>({id:Number(x.id),macroId:Number(x.macroId),time:String(x.time),days:x.days.filter((d:any)=>Number.isInteger(d)&&d>=0&&d<=6),enabled:x.enabled!==false})));
    }
    try {
      const prefs = JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY) || "{}");
      if (typeof prefs.autoSave === "boolean") setAutoSave(prefs.autoSave);
      if (typeof prefs.keyboardSoundEnabled === "boolean") setKeyboardSoundEnabled(prefs.keyboardSoundEnabled);
      if (typeof prefs.soundVolume === "number") setSoundVolume(Math.max(0, Math.min(100, prefs.soundVolume)));
      if (prefs.language === "ru" || prefs.language === "en") setLanguage(prefs.language);
      if (typeof prefs.accentColor==="string" && /^#[0-9a-fA-F]{6}$/.test(prefs.accentColor)) {setAccentColor(prefs.accentColor);setHexDraft(prefs.accentColor.toUpperCase());}
      if (typeof prefs.accentEnd==="string" && /^#[0-9a-fA-F]{6}$/.test(prefs.accentEnd)) {setAccentEnd(prefs.accentEnd);setSecondHexDraft(prefs.accentEnd.toUpperCase());}
      if (typeof prefs.gradientEnabled==="boolean") setGradientEnabled(prefs.gradientEnabled);
      if (typeof prefs.backgroundEffect==="string") setBackgroundEffect(prefs.backgroundEffect);
      if (typeof prefs.customBgImage==="string" && prefs.customBgImage) {
        setCustomBgImage(prefs.customBgImage);
        void saveCustomBgImage(prefs.customBgImage).catch(()=>{});
      } else {
        void loadCustomBgImage().then(setCustomBgImage).catch(()=>{});
      }
      if (typeof prefs.customBgCount==="number") setCustomBgCount(Math.min(40,Math.max(1,prefs.customBgCount)));
      if (typeof prefs.customBgSize==="number") setCustomBgSize(Math.min(180,Math.max(24,prefs.customBgSize)));
      if (typeof prefs.customBgSpeed==="number") setCustomBgSpeed(Math.min(60,Math.max(5,prefs.customBgSpeed)));
      setPaletteHue(rgbToHsv(prefs.accentColor && /^#[0-9a-fA-F]{6}$/.test(prefs.accentColor)?prefs.accentColor:"#83ff65").h);
    } catch {}
    setSettingsLoaded(true);
    refreshProfiles();
    window.dontik?.remoteStatus().then(setRemoteStatus).catch(()=>{});
    window.dontik?.remoteMaskedConfig().then(setSavedBotMasks).catch(()=>{});
  }, []);
  useEffect(() => {
    if (!settingsLoaded) return;
    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({autoSave, keyboardSoundEnabled, soundVolume, language, accentColor, accentEnd, gradientEnabled, backgroundEffect, customBgCount, customBgSize, customBgSpeed}));
    if (!autoSave) return;
    const snapshot: SavedWorkspace = {macros,activeMacro,keyBindings,profileName,schedules};
    localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(snapshot));
    setLastSaved(new Date().toLocaleTimeString());
  }, [settingsLoaded,autoSave,keyboardSoundEnabled,soundVolume,language,accentColor,accentEnd,gradientEnabled,backgroundEffect,customBgImage,customBgCount,customBgSize,customBgSpeed,macros,activeMacro,keyBindings,profileName,schedules]);
  useEffect(() => window.dontik?.onRemoteMacrosUpdated((remoteMacros:any[]) => {
    if (!Array.isArray(remoteMacros)) return;
    setMacros(remoteMacros.map(m=>({...m,actions:Array.isArray(m.actions)?m.actions:[]})));
    setNotice(t("Macros updated through Telegram / Discord","Макросы обновлены через Telegram / Discord"));
  }), [language]);
  useEffect(() => window.dontik?.onMacroStopped(() => {setRunning(false);playMacroSound("deactivate");}), [soundVolume, keyboardSoundEnabled]);
  useEffect(() => window.dontik?.onMacroStarted((name) => {setRunning(true);setNotice(`${name} is running`);playMacroSound("activate");}), [soundVolume, keyboardSoundEnabled]);
  useEffect(() => {
    if (!settingsLoaded) return;
    const checkSchedules = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
      const dateKey = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
      for (const entry of schedules) {
        if (!entry.enabled || entry.time !== hhmm || (entry.days.length > 0 && !entry.days.includes(now.getDay()))) continue;
        // Include the configured time in the key: changing a schedule's time
        // must allow it to fire again on the same day without restarting the app.
        const firedKey = `${entry.id}:${entry.time}`;
        if (scheduleLastFired.current[firedKey] === dateKey) continue;
        scheduleLastFired.current[firedKey] = dateKey;
        try { localStorage.setItem(SCHEDULE_FIRED_STORAGE_KEY, JSON.stringify(scheduleLastFired.current)); } catch {}
        const scheduledMacro = macros.find(m=>m.id===entry.macroId);
        if (scheduledMacro) void runMacro(scheduledMacro);
      }
    };
    checkSchedules();
    const timer = window.setInterval(checkSchedules, 1000);
    return () => window.clearInterval(timer);
  }, [settingsLoaded, schedules, macros]);
  useEffect(() => {
    window.dontik?.bindMacros(macros.map(m=>({id:m.id,name:m.name,triggerKey:m.triggerKey,enabled:m.enabled,actions:m.actions,mode:m.mode,loopDelayMs:m.loopDelayMs})))
      .then(result=>{if(result?.conflicts?.length)setNotice(`Hotkey already in use: ${result.conflicts.join(", ")}`);})
      .catch(error=>setNotice(error instanceof Error?error.message:"Could not register macro shortcuts"));
  }, [macros]);
  async function refreshProfiles() {
    try { const p = await window.dontik?.listProfiles(); if (p) setProfiles(p.map(x => x.name)); } catch {}
  }
  function updateMacro(id:number, patch:Partial<Macro>) {
    setMacros(prev => prev.map(m => m.id===id ? {...m,...patch} : m));
  }
  function deleteMacro(id:number) {
    const remaining=macros.filter(m=>m.id!==id);
    setMacros(remaining);
    setKeyBindings(Object.fromEntries(Object.entries(keyBindings).filter(([,macroId])=>macroId!==id)));
    if(activeMacro===id) setActiveMacro(remaining[0]?.id??0);
    setNotice("Macro deleted");
  }
  function addMacro() {
    const id = Math.max(0,...macros.map(m=>m.id))+1;
    const key=canonicalKey(selectedKey)??"E";
    setMacros([...macros,{id,name:`${t("New macro","Новый макрос")} ${id}`,mode:"Once",actions:[{key,delayMs:100}],loopDelayMs:250,triggerKey:"F9",enabled:false}]);
    setActiveMacro(id); setSection("Macros");
  }
  function canonicalKey(label:string):string|null {
    const aliases:Record<string,string>={"⌫":"BACKSPACE","↵":"ENTER","CAPS":"CAPSLOCK","WIN":"WIN","Menu":"MENU"};
    const key=aliases[label]??label;
    if(key==="FN" || key==="§" || key==="~") return null;
    return key;
  }
  function addAction() {
    if (!current) return;
    const key=canonicalKey(selectedKey);
    if(!key){setNotice(`The ${selectedKey} key is firmware-specific and cannot be sent by Windows.`);return;}
    updateMacro(current.id,{actions:[...current.actions,{key,delayMs:100}]});
  }
  function addActionWithKey(key: string) {
    if (!current) return;
    updateMacro(current.id,{actions:[...current.actions,{key,delayMs:100}]});
    setNotice(`${key} added to ${current.name}`);
  }
  function updateAction(index:number,patch:Partial<Action>) {
    if (!current) return;
    updateMacro(current.id,{actions:current.actions.map((a,i)=>i===index?{...a,...patch}:a)});
  }
  function removeAction(index:number) {
    if (!current) return;
    updateMacro(current.id,{actions:current.actions.filter((_,i)=>i!==index)});
  }
  async function runMacro(m:Macro) {
    if (!window.dontik) { setNotice("Open the desktop app to execute macros."); return; }
    try {
      await window.dontik.startMacro({actions:m.actions,loop:m.mode==="Loop",loopDelayMs:m.loopDelayMs});
      setActiveMacro(m.id); setRunning(true); setNotice(`${m.name} is running`);
    } catch(e) { setNotice(e instanceof Error?e.message:"Could not start macro"); }
  }
  async function stopMacro() {
    try { await window.dontik?.stopMacro(); } catch {}
    setRunning(false); setNotice("Macro stopped");
    playMacroSound("deactivate");
  }
  function addSchedule() {
    const id = Math.max(0, ...schedules.map(item=>item.id)) + 1;
    const target = current ?? macros[0];
    if (!target) { setNotice(t("Create a macro first","Сначала создайте макрос")); return; }
    setSchedules(prev=>[...prev,{id,macroId:target.id,time:"12:00",days:[],enabled:true}]);
    setSection("Schedule");
  }
  function updateSchedule(id:number, patch:Partial<ScheduleEntry>) {
    setSchedules(prev=>prev.map(item=>item.id===id?{...item,...patch}:item));
  }
  function deleteSchedule(id:number) {
    setSchedules(prev=>prev.filter(item=>item.id!==id));
  }
  async function saveRemoteBots(){
    try{const r=await window.dontik?.remoteConfigure({telegramToken,discordToken,discordAppId});if(r)setRemoteStatus(r);setTelegramToken("");setDiscordToken("");const masks=await window.dontik?.remoteMaskedConfig();if(masks)setSavedBotMasks(masks);setNotice(t("Bot settings saved. Connecting…","Настройки ботов сохранены. Подключение выполняется."));}
    catch(e){setNotice(e instanceof Error?e.message:t("Could not save bot settings","Не удалось сохранить настройки ботов"));}
  }
  async function createPairCode(){
    try{const r=await window.dontik?.remotePairCode();if(r)setPairCode(r.code);}
    catch(e){setNotice(e instanceof Error?e.message:t("Could not create pairing code","Не удалось создать код привязки"));}
  }
  async function revokeRemote(platform:"telegram"|"discord",id:string){
    const r=await window.dontik?.remoteRevoke({platform,id});if(r)setRemoteStatus(r);
  }
  function exportMacros() {
    const payload = {
      app: "Dontik Macros",
      formatVersion: 1,
      exportedAt: new Date().toISOString(),
      macros,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `dontik-macros-${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNotice(t(`${macros.length} macro(s) exported`,`${macros.length} макрос(ов) экспортировано`));
  }
  async function importMacros(file?: File) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const incoming = Array.isArray(parsed) ? parsed : parsed?.macros;
      if (!Array.isArray(incoming) || incoming.length === 0) throw new Error(t("No macro list found in the file.","В файле не найден список макросов."));
      const valid = incoming.map((item: any, index: number) => {
        if (!item || typeof item !== "object" || typeof item.name !== "string" ||
            !Array.isArray(item.actions) || !["Once", "Loop"].includes(item.mode)) {
          throw new Error(t(`Macro #${index + 1} has an invalid format.`,`Макрос №${index + 1} имеет неверный формат.`));
        }
        const actions = item.actions.map((action: any) => {
          if (!action || typeof action.key !== "string" || !keyOptions.includes(action.key) ||
              !Number.isFinite(Number(action.delayMs)) || Number(action.delayMs) < 0) {
            throw new Error(t(`Invalid action found in macro "${item.name}".`,`В макросе «${item.name}» обнаружено некорректное действие.`));
          }
          return { key: action.key, delayMs: Math.min(10000, Math.round(Number(action.delayMs))) };
        });
        return {
          id: index + 1,
          name: item.name.trim().slice(0, 80) || `${t("Imported macro","Импортированный макрос")} ${index + 1}`,
          mode: item.mode as "Once" | "Loop",
          actions,
          loopDelayMs: Math.max(0, Math.min(60000, Number(item.loopDelayMs) || 250)),
          triggerKey: keyOptions.includes(item.triggerKey) ? item.triggerKey : "F9",
          enabled: false,
        } satisfies Macro;
      });
      setMacros(valid);
      setActiveMacro(valid[0].id);
      setKeyBindings({});
      setQuery("");
      setSection("Macros");
      setNotice(t(`${valid.length} macros imported`,`Импортировано макросов: ${valid.length}`));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("Could not import the file.","Не удалось импортировать файл."));
    } finally {
      if (importFileRef.current) importFileRef.current.value = "";
    }
  }

  function saveLocalSettings() {
    const snapshot: SavedWorkspace = {macros,activeMacro,keyBindings,profileName,schedules};
    localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(snapshot));
    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({autoSave, language, accentColor, accentEnd, gradientEnabled, backgroundEffect, customBgCount, customBgSize, customBgSpeed}));
    setLastSaved(new Date().toLocaleTimeString());
    setNotice("Settings saved on this computer");
  }
  async function saveProfile() {
    try {
      await window.dontik?.saveProfile({name:profileName,profile:{macros,activeMacro,keyBindings}});
      await refreshProfiles(); setNotice(`Profile "${profileName}" saved`);
    } catch(e){setNotice(e instanceof Error?e.message:"Could not save profile");}
  }
  async function loadProfile(name:string) {
    try {
      const data=await window.dontik?.loadProfile(name);
      if(!data) return;
      if(Array.isArray(data.macros)) setMacros(data.macros as Macro[]);
      if(typeof data.activeMacro==="number") setActiveMacro(data.activeMacro);
      if(data.keyBindings) setKeyBindings(data.keyBindings);
      setProfileName(name); setNotice(`Profile "${name}" loaded`);
    } catch(e){setNotice(e instanceof Error?e.message:"Could not load profile");}
  }

  function updatePalettePoint(e:PointerEvent<HTMLDivElement>){
    const rect=e.currentTarget.getBoundingClientRect();
    const sat=Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width));
    const val=1-Math.max(0,Math.min(1,(e.clientY-rect.top)/rect.height));
    const color=hsvToRgbHex(paletteHue,sat,val);
    setAccentColor(color);setHexDraft(color);
  }
  function changeHue(value:number){
    setPaletteHue(value);
    const hsv=rgbToHsv(accentColor),color=hsvToRgbHex(value,hsv.s,hsv.v);
    setAccentColor(color);setHexDraft(color);
  }


  return <div className="app-shell" style={{"--accent":accentColor,"--accent-end":accentEnd,"--accent-fill":gradientEnabled?`linear-gradient(110deg, ${accentColor}, ${accentEnd})`:accentColor,"--accent-rgb":`${parseInt(accentColor.slice(1,3),16)}, ${parseInt(accentColor.slice(3,5),16)}, ${parseInt(accentColor.slice(5,7),16)}`} as CSSProperties}>
    {customBgImage&&<div className="custom-floating-images" aria-hidden="true">{Array.from({length:customBgCount},(_,i)=><img key={i} src={customBgImage} style={{"--i":i,"--x":`${(i*37+7)%100}%`,"--delay":`${-(i*1.37)%customBgSpeed}s`,"--duration":`${customBgSpeed+(i%6)*3}s`,"--size":`${customBgSize*(0.65+((i*7)%7)/10)}px`} as CSSProperties}/>)}</div>}
    {backgroundEffect!=="none"&&<div className={`background-effects effect-${backgroundEffect}`} aria-hidden="true">{Array.from({length:84},(_,i)=><span key={i} style={{"--i":i,"--x":`${(i*37)%100}%`,"--y":`${(i*17+8)%100}%`,"--delay":`${-(i*0.73)%18}s`,"--size":`${(8+(i*13)%24)*3}px`,"--duration":`${9+(i%7)*2}s`} as CSSProperties}/>)}</div>}
    <aside className="sidebar glass">
      <div className="brand"><div className="brand-mark">𝓓𝓜</div><div><div className="brand-name">DONTIK<span> MACROS</span></div><div className="brand-sub">{t("KEYBOARD CONTROL CENTER","ЦЕНТР УПРАВЛЕНИЯ КЛАВИАТУРОЙ")}</div></div></div>
      <div className="device-card glass-inner"><div className="device-icon"><Keyboard size={20}/></div><div><strong>{t("Keyboard control","Управление клавиатурой")}</strong><small>{t("Macro engine · Windows","Движок макросов · Windows")}</small></div><span className="online-dot"/></div>
      <div className="nav-label">{t("WORKSPACE","РАБОЧАЯ ОБЛАСТЬ")}</div>
      <nav>{nav.map(({label,title,icon:Icon})=><button key={label} className={`nav-item ${section===label?"selected":""}`} onClick={()=>setSection(label)}><Icon size={17}/><span>{title}</span>{label==="Macros"&&<em>{macros.length}</em>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="status-card"><span className="pulse-dot"/> {running?t("MACRO RUNNING","МАКРОС ВЫПОЛНЯЕТСЯ"):t("SYSTEM READY","СИСТЕМА ГОТОВА")} </div><button className="nav-item" onClick={()=>setSection("Settings")}><Settings2 size={17}/>{t("Settings", "Настройки")}</button></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="breadcrumb">{t("Workspace", "Рабочая область")} <span>/</span> <b>{section==="Macros"?t("Macros","Макросы"):section==="Profiles"?t("Profiles","Профили"):section==="Bots"?t("Bots","Боты"):section==="Schedule"?t("Schedule","Расписание"):t("Settings","Настройки")}</b></div><div className="top-actions"><span className="device-status"><i/> {running?t("Macro active","Макрос активен"):t("Desktop engine ready","Приложение готово")}</span>{running&&<button className="danger-button top-stop-button" onClick={stopMacro}><CircleStop size={14}/> {t("Stop","Остановить")}</button>}<button className="avatar" aria-label={t("Dontik Macros","Dontik Macros")}>𝓓𝓜</button></div></header>
      <div className="content">
        <div className="page-heading"><div><div className="eyebrow"><Sparkles size={13}/> {t("PERSONAL CONTROL HUB","ЦЕНТР УПРАВЛЕНИЯ")}</div><h1>{section==="Macros"?t("Macro library","Библиотека макросов"):section==="Profiles"?t("Profiles","Профили"):section==="Bots"?t("Remote control","Удалённое управление"):section==="Schedule"?t("Scheduled actions","Запланированные действия"):t("Settings","Настройки")}</h1><p>{t("Build, tune and manage your keyboard actions.","Создавайте, настраивайте и управляйте действиями клавиатуры.")}</p></div><button className="primary-button" onClick={section==="Schedule"?addSchedule:addMacro}><Plus size={16}/> {section==="Schedule"?t("Add schedule","Добавить расписание"):t("Create macro","Создать макрос")}</button></div>
        {section==="Macros"&&<section className="panel editor-panel">
          <div className="macro-editor-head"><div className="searchbox"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("Search macros…","Поиск макросов…")}/></div><div className="editor-actions"><button className="subtle-button" onClick={exportMacros}><Download size={14}/> {t("Export","Экспорт")}</button><button className="subtle-button" onClick={()=>importFileRef.current?.click()}><Upload size={14}/> {t("Import","Импорт")}</button><input ref={importFileRef} type="file" accept=".json,application/json" style={{display:"none"}} onChange={e=>importMacros(e.target.files?.[0])}/><button className="subtle-button" onClick={addMacro}><Plus size={14}/> {t("New macro","Новый макрос")}</button>{running?<button className="danger-button" onClick={stopMacro}><CircleStop size={15}/> {t("Stop macro","Остановить макрос")}</button>:<button className="primary-button" disabled={!current?.actions.length} onClick={()=>current&&runMacro(current)}><Play size={14}/> {t("Run macro","Запустить макрос")}</button>}</div></div>
          <div className="macro-editor-layout">
            <div className="macro-list-side">{filtered.map(m=><button key={m.id} className={`macro-choice ${activeMacro===m.id?"chosen":""}`} onClick={()=>setActiveMacro(m.id)}><span className="macro-symbol"><Zap size={15}/></span><span><b>{m.name}</b><small>{m.actions.length} {t("steps","шагов")} · {m.mode==="Once"?t("Once","Один раз"):t("Loop","Цикл")}</small></span><ChevronDown size={13}/></button>)}</div>
            {current&&<div className="macro-workspace">
              <div className="macro-title-row"><input className="macro-name-input" value={current.name} onChange={e=>updateMacro(current.id,{name:e.target.value})}/><span className="mode-pill">{current.actions.length} {t("steps","шагов")}</span><button className="delete-macro-button" onClick={()=>deleteMacro(current.id)}><Trash2 size={13}/> {t("Delete macro","Удалить макрос")}</button></div>
              <label className="field-label">{t("EXECUTION MODE","РЕЖИМ ВЫПОЛНЕНИЯ")}</label><div className="mode-selector"><button className={current.mode==="Once"?"active":""} onClick={()=>updateMacro(current.id,{mode:"Once"})}><Play size={15}/> {t("Once","Один раз")}</button><button className={current.mode==="Loop"?"active":""} onClick={()=>updateMacro(current.id,{mode:"Loop"})}><Repeat2 size={15}/> {t("Repeat until stopped","Повторять до остановки")}</button></div>
              <div className="trigger-config"><div><label className="field-label">{t("TOGGLE HOTKEY","КЛАВИША ПЕРЕКЛЮЧЕНИЯ")}</label><small>{t("Press this key once to start the macro, then press it again to stop it.","Нажмите эту клавишу для запуска макроса, повторное нажатие остановит его.")}</small></div><div className="hotkey-pair single-hotkey"><label>{t("Toggle key","Клавиша запуска / остановки")}<button type="button" className={`key-capture-button ${capturingKey?.kind==="trigger"?"listening":""}`} onClick={()=>setCapturingKey({kind:"trigger"})}>{capturingKey?.kind==="trigger"?t("Press a key…","Нажмите клавишу…"):current.triggerKey}</button></label></div><label className="active-hotkey"><input type="checkbox" checked={current.enabled} onChange={e=>updateMacro(current.id,{enabled:e.target.checked})}/> {t("Enable toggle key","Включить клавишу-переключатель")}</label></div>
              <div className="steps-heading"><div><span className="section-kicker">{t("SEQUENCE EDITOR","РЕДАКТОР ПОСЛЕДОВАТЕЛЬНОСТИ")}</span><h2>{t("Keyboard actions","Действия с клавишами")}</h2></div><button className="subtle-button" onClick={addAction}><Plus size={14}/> {t("Add selected key","Добавить выбранную клавишу")}</button></div>
              {capturingKey&&<div className="key-capture-hint">{t("Press a key on your keyboard. Esc to cancel.","Нажмите нужную клавишу на физической клавиатуре. Esc — отмена.")} <button type="button" onClick={()=>setCapturingKey(null)}>{t("Cancel","Отмена")}</button></div>}
              <div className="keyboard2d-panel">
                <div className="keyboard2d-caption">{t("2D KEYBOARD 100%","2D-КЛАВИАТУРА 100%")} <span>{t("Click a key to add it to the macro","Нажмите клавишу, чтобы добавить её в макрос")}</span></div>
                <Keyboard2D language={language} onKeyClick={key=>{playKeyboardSound();setSelectedKey(key);addActionWithKey(key);}}/>
              </div>
              <div className="action-table-head"><span>#</span><span>{t("KEY","КЛАВИША")}</span><span>{t("DELAY AFTER ACTION","ЗАДЕРЖКА ПОСЛЕ ДЕЙСТВИЯ")}</span><span></span></div>
              <div className="action-list">{current.actions.map((a,i)=><div className="action-row" key={`${current.id}-${i}`}><span className="action-index">{String(i+1).padStart(2,"0")}</span><button type="button" className={`key-capture-button action-key-capture ${capturingKey?.kind==="action"&&capturingKey.index===i?"listening":""}`} onClick={()=>setCapturingKey({kind:"action",index:i})}>{capturingKey?.kind==="action"&&capturingKey.index===i?t("Press a key…","Нажмите клавишу…"):a.key}</button><div className="delay-input"><input type="number" min="0" max="10000" value={a.delayMs} onChange={e=>updateAction(i,{delayMs:Number(e.target.value)})}/><span>ms</span></div><button className="remove-action" onClick={()=>removeAction(i)} title={t("Remove action","Удалить действие")}><Trash2 size={14}/></button></div>)}</div>
              {current.mode==="Loop"&&<div className="loop-delay"><label className="field-label">{t("DELAY BETWEEN CYCLES","ЗАДЕРЖКА МЕЖДУ ЦИКЛАМИ")}</label><div className="delay-input"><input type="number" min="0" max="60000" value={current.loopDelayMs} onChange={e=>updateMacro(current.id,{loopDelayMs:Number(e.target.value)})}/><span>ms</span></div></div>}
              <div className="macro-footer-actions"><span className="muted-hint">{t("Actions are sent to Windows as key taps.","Действия отправляются в Windows как нажатия клавиш.")}</span>{running?<button className="danger-button" onClick={stopMacro}><CircleStop size={15}/> {t("Stop","Остановить")}</button>:<button className="primary-button" disabled={!current.actions.length} onClick={()=>runMacro(current)}><Play size={14}/> {t("Run this macro","Запустить этот макрос")}</button>}</div>
            </div>}
          </div>
        </section>}
        {section==="Schedule"&&<section className="panel settings-panel">
          <div className="panel-head"><div><span className="section-kicker">{t("LOCAL TIME AUTOMATION","АВТОМАТИЗАЦИЯ ПО МЕСТНОМУ ВРЕМЕНИ")}</span><h2>{t("Scheduled key actions","Запланированные нажатия")}</h2><p className="helper-text">{t("Schedules use your computer's local time zone. Dontik Macros must be running when the time arrives.","Расписание использует часовой пояс компьютера. В момент запуска Dontik Macros должен быть открыт.")}</p></div><button className="subtle-button" onClick={addSchedule}><Plus size={14}/>{t("Add time","Добавить время")}</button></div>
          {schedules.length===0?<p className="helper-text">{t("No scheduled actions yet. Add a time to start.","Пока нет запланированных действий. Добавьте время.")}</p>:<div style={{display:"grid",gap:12}}>
            {schedules.map(entry=><div key={entry.id} className="settings-option" style={{display:"grid",gridTemplateColumns:"minmax(120px,1fr) minmax(150px,1.4fr) minmax(170px,1.4fr) auto auto",gap:12,alignItems:"center",padding:"14px 0",borderBottom:"1px solid var(--line,rgba(255,255,255,.08))"}}>
              <label style={{display:"grid",gap:6}}><b>{t("Time","Время")}</b><input type="time" value={entry.time} onChange={e=>updateSchedule(entry.id,{time:e.target.value})}/></label>
              <label style={{display:"grid",gap:6}}><b>{t("Macro","Макрос")}</b><select value={entry.macroId} onChange={e=>updateSchedule(entry.id,{macroId:Number(e.target.value)})}>{macros.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
              <div style={{display:"grid",gap:6}}><b>{t("Days","Дни")}</b><div style={{display:"flex",gap:5,flexWrap:"wrap"}}>{[["Su","Вс"],["Mo","Пн"],["Tu","Вт"],["We","Ср"],["Th","Чт"],["Fr","Пт"],["Sa","Сб"]].map(([en,ru],day)=><button type="button" key={day} onClick={()=>updateSchedule(entry.id,{days:entry.days.includes(day)?entry.days.filter(d=>d!==day):[...entry.days,day].sort()})} style={{padding:"5px 7px",borderRadius:7,border:"1px solid var(--line,rgba(255,255,255,.15))",background:entry.days.includes(day)?"var(--accent, #83ff65)":"transparent",color:entry.days.includes(day)?"#071006":"inherit",fontSize:12}}>{t(en,ru)}</button>)}</div><small className="helper-text">{entry.days.length===0?t("Every day","Каждый день"):t("Selected weekdays","Выбранные дни")}</small></div>
              <label style={{display:"flex",gap:7,alignItems:"center",whiteSpace:"nowrap"}}><input type="checkbox" checked={entry.enabled} onChange={e=>updateSchedule(entry.id,{enabled:e.target.checked})}/>{t("Enabled","Вкл.")}</label>
              <button className="remove-action" onClick={()=>deleteSchedule(entry.id)} aria-label={t("Delete schedule","Удалить расписание")}><Trash2 size={16}/></button>
            </div>)}
          </div>}
          <div className="helper-text" style={{marginTop:16}}>{t("The selected macro will run at each matching time. If the computer is off or the app is closed, that occurrence is skipped.","В указанное время запускается выбранный макрос. Если компьютер выключен или приложение закрыто, этот запуск будет пропущен.")}</div>
        </section>}
        {section==="Profiles"&&<section className="panel profile-panel"><div className="panel-head"><div><span className="section-kicker">{t("CONFIGURATION STORAGE","ХРАНЕНИЕ КОНФИГУРАЦИЙ")}</span><h2>{t("Profiles","Профили")}</h2></div><Layers3 size={19} className="muted-icon"/></div><div className="profile-save-row"><input className="profile-name-input" value={profileName} onChange={e=>setProfileName(e.target.value)} placeholder={t("Profile name","Название профиля")}/><button className="primary-button" onClick={saveProfile}><Save size={14}/> {t("Save current setup","Сохранить текущую конфигурацию")}</button></div><div className="saved-profiles">{profiles.length?profiles.map(p=><button className="saved-profile" key={p} onClick={()=>loadProfile(p)}><span className="macro-symbol"><Layers3 size={15}/></span><b>{p}</b><span className="saved-tag"><CheckCircle2 size={12}/> {t("Load profile","Загрузить профиль")}</span></button>):<p className="helper-text">{t("No saved profiles yet. Save your macros and settings above.","Сохранённых профилей пока нет. Сохраните макросы и настройки выше.")}</p>}</div></section>}
        {section==="Bots"&&<section className="panel settings-panel">
          <div className="panel-head"><div><span className="section-kicker">{t("REMOTE CONTROL","УДАЛЁННОЕ УПРАВЛЕНИЕ")}</span><h2>Telegram & Discord</h2></div><Activity size={19} className="muted-icon"/></div>
          <p className="helper-text">{t("Configure bots and control macros through Telegram and Discord. Changes made by a bot sync with the app. Saved credentials are partially hidden; leave a field empty to keep its current value.","Настройка ботов и управление макросами из Telegram и Discord. Изменения, сделанные в боте, сразу синхронизируются с приложением. Сохранённые данные показаны частично скрытыми; оставь поле пустым, чтобы не менять их.")}</p>
          <div className="settings-option"><div><b>{t("Telegram bot token","Токен Telegram-бота")}</b><small>{t("Create a bot with @BotFather.","Создайте бота через @BotFather.")}</small></div><input className="profile-name-input" style={{maxWidth:420}} type="text" value={telegramToken} onChange={e=>setTelegramToken(e.target.value)} placeholder={savedBotMasks.telegramToken||"Bot token"} autoComplete="off"/></div>
          <div className="settings-option"><div><b>{t("Discord bot token","Токен Discord-бота")}</b><small>{t("Bot token from the Discord Developer Portal.","Токен приложения Discord Developer Portal.")}</small></div><input className="profile-name-input" style={{maxWidth:420}} type="text" value={discordToken} onChange={e=>setDiscordToken(e.target.value)} placeholder={savedBotMasks.discordToken||"Bot token"} autoComplete="off"/></div>
          <div className="settings-option"><div><b>{t("Discord application ID","ID приложения Discord")}</b><small>{t("Application ID of your Discord bot.","Application ID вашего Discord-бота.")}</small></div><input className="profile-name-input" style={{maxWidth:420}} value={discordAppId} onChange={e=>setDiscordAppId(e.target.value)} placeholder={savedBotMasks.discordAppId||"Application ID"} autoComplete="off"/></div>
          <button className="primary-button" onClick={saveRemoteBots}><Save size={14}/> {t("Save and connect bots","Сохранить и подключить ботов")}</button>
          <div style={{display:"flex",gap:18,flexWrap:"wrap",marginTop:14}}><span>{remoteStatus.telegram?"🟢":"⚪"} Telegram {remoteStatus.telegram?t("connected","подключён"):t("not connected","не подключён")}</span><span>{remoteStatus.discord?"🟢":"⚪"} Discord {remoteStatus.discord?t("connected","подключён"):t("not connected","не подключён")}</span></div>
          <div style={{marginTop:16}}><b>{t("Account linking","Привязка аккаунта")}</b><p className="helper-text">{t("Create a code valid for 5 minutes. In Telegram: /pair CODE. In Discord: /pair.","Создайте код на 5 минут. В Telegram: /pair КОД. В Discord: /pair.")}</p><button className="subtle-button" onClick={createPairCode}>{t("Create pairing code","Создать код привязки")}</button>{pairCode&&<div style={{fontSize:24,fontWeight:700,letterSpacing:5,marginTop:8}}>{pairCode}</div>}</div>
          <div style={{marginTop:14}}><b>{t("Linked Telegram IDs","Привязанные Telegram ID")}</b>{remoteStatus.telegramUsers.map(id=><div key={id} style={{display:"flex",justifyContent:"space-between",padding:5}}>{id}<button className="remove-action" onClick={()=>revokeRemote("telegram",id)}>{t("Unlink","Отвязать")}</button></div>)}</div>
          <div style={{marginTop:10}}><b>{t("Linked Discord IDs","Привязанные Discord ID")}</b>{remoteStatus.discordUsers.map(id=><div key={id} style={{display:"flex",justifyContent:"space-between",padding:5}}>{id}<button className="remove-action" onClick={()=>revokeRemote("discord",id)}>{t("Unlink","Отвязать")}</button></div>)}</div>
          <div className="settings-option" style={{marginTop:18}}><div><b>{t("Macros sync automatically","Макросы синхронизируются автоматически")}</b><small>{t("Creating, renaming, deleting and editing actions in a bot is reflected in the app macro list immediately.","Создание, переименование, удаление и редактирование действий в боте сразу отражаются в списке макросов приложения.")}</small></div></div>
          <div className="helper-text">{t("Telegram: /macros, /new, /rename ID name, /mode ID once|loop. Use the macro menu to add or edit keys and delete macros. Discord: /macros, /new_macro, /rename_macro, /delete_macro, /add_key, /edit_key.","Telegram: /macros, /new, /rename ID название, /mode ID once|loop. В меню макроса можно добавлять/менять клавиши и удалять макросы. Discord: /macros, /new_macro, /rename_macro, /delete_macro, /add_key, /edit_key.")}</div>
        </section>}
        {section==="Settings"&&<section className="panel settings-panel">
          <div className="panel-head"><div><span className="section-kicker">{t("PREFERENCES","ПАРАМЕТРЫ")}</span><h2>{t("Application settings","Настройки приложения")}</h2></div></div>
          <div className="update-check-panel"><div className="update-check-copy"><b>{t("Application updates","Обновления приложения")}</b><small>{updateInfo?.updateAvailable?t(`Version ${updateInfo.latestVersion} is available. You have ${updateInfo.currentVersion}.`,`Доступна версия ${updateInfo.latestVersion}. Установлена версия ${updateInfo.currentVersion}.`):updateInfo?.error?t("Could not check for updates. Check your internet connection and try again.","Не удалось проверить обновления. Проверь подключение к интернету и попробуй снова."):updateInfo?t(`You are using the latest version (${updateInfo.currentVersion}).`,`Установлена последняя версия (${updateInfo.currentVersion}).`):t("Checking the latest version…","Проверяем последнюю версию…")}</small>{updateInfo?.updateAvailable&&<small>{t("The release page contains the installer and update notes.","На странице релиза находятся установщик и описание изменений.")}</small>}</div><div className="update-check-actions">{updateInfo?.updateAvailable&&updateInfo.releaseUrl&&<button className="primary-button" onClick={()=>void window.dontik?.openRelease(updateInfo.releaseUrl!)}>{t("Download update","Скачать обновление")}</button>}<button className="subtle-button" disabled={checkingUpdates} onClick={()=>void checkForUpdates()}>{checkingUpdates?t("Checking…","Проверяем…"):t("Check for updates","Проверить обновления")}</button></div></div>
          <div className="settings-option"><div><b>{t("Keyboard and interface sounds","Звуки клавиатуры и интерфейса")}</b><small>{t("Play mechanical clicks when interacting with controls.","Воспроизводить механические щелчки при взаимодействии с элементами интерфейса.")}</small></div><button className={`switch ${keyboardSoundEnabled?"on":""}`} onClick={()=>setKeyboardSoundEnabled(v=>!v)} aria-label={t("Toggle interface sounds","Включить или выключить звуки интерфейса")}><span/></button></div>
          <div className="settings-option sound-volume-setting"><div><b>{t("Sound volume","Громкость звуков")}</b><small>{t("Controls interface clicks and macro activation / deactivation sounds.","Регулирует громкость щелчков интерфейса и звуков активации / деактивации макроса.")}</small></div><div className="sound-volume-control"><strong>{soundVolume}%</strong><input type="range" min="0" max="100" step="1" value={soundVolume} onChange={e=>setSoundVolume(Number(e.target.value))} aria-label={t("Sound volume","Громкость звуков")}/></div></div>
          <div className="settings-option language-setting"><div><b>{t("Application language", "Язык приложения")}</b><small>{t("Choose the language used across Dontik Macros.", "Выберите язык интерфейса Dontik Macros.")}</small></div><select className="select-control language-select" value={language} onChange={e=>setLanguage(e.target.value as "en" | "ru")}><option value="en">English</option><option value="ru">Русский</option></select></div>
          <div className="theme-editor">
            <div className="theme-editor-heading"><div><b>{t("Interface color","Цвет интерфейса")}</b><small>{t("Choose an accent color for buttons, highlights and keyboard selection.","Выберите акцентный цвет кнопок, подсветки и выбранных клавиш.")}</small></div><span className="theme-color-chip" style={{background:gradientEnabled?`linear-gradient(110deg,${accentColor},${accentEnd})`:accentColor}}/></div>
            <div className="background-settings">
              <label className="field-label">{t("BACKGROUND & ANIMATIONS","ФОН И АНИМАЦИИ")}</label>
              <select className="select-control" value={backgroundEffect} onChange={e=>setBackgroundEffect(e.target.value)}>
                <option value="none">{t("No effects","Без эффектов")}</option><option value="balls">{t("Balls","Шарики")}</option><option value="squares">{t("Squares","Квадратики")}</option><option value="circles">{t("Circles","Кружочки")}</option><option value="cubes">{t("3D cubes","3D-квадраты")}</option><option value="spheres">{t("3D spheres","3D-шарики")}</option><option value="cylinders">{t("Cylinders","Цилиндры")}</option><option value="bubbles">{t("Bubbles","Пузырики")}</option><option value="snow">{t("Snowflakes","Снежинки")}</option><option value="leaves">{t("Leaves","Листики")}</option><option value="falling-leaves">{t("Falling leaves","Падающие листики")}</option><option value="falling-snow">{t("Falling snowflakes","Падающие снежинки")}</option>
              </select>
              <small>{t("Choose decorative elements to display in the app background.","Выбери декоративные элементы, которые будут отображаться на фоне приложения.")}</small>
            </div>
            <div className="custom-background-panel">
              <label className="field-label">{t("CUSTOM BACKGROUND IMAGE","СВОЯ КАРТИНКА НА ФОНЕ")}</label>
              <p className="custom-background-help">{t("Upload a PNG up to 50 MB. It will float in the background and remain after restarting the app.","Загрузи PNG до 50 МБ. Картинка появится в движущемся слое на фоне и останется после перезапуска приложения.")}</p>
              <div className="custom-background-actions">
                <label className="subtle-button custom-image-upload">{t("Choose PNG","Выбрать PNG")}
                  <input type="file" accept="image/png" onChange={e=>{
                    const file=e.target.files?.[0];
                    if(!file)return;
                    if(file.size>50*1024*1024){setNotice(t("PNG is too large. Maximum size is 50 MB.","PNG слишком большой. Максимальный размер — 50 МБ."));e.currentTarget.value="";return;}
                    const reader=new FileReader();
                    reader.onload=()=>{if(typeof reader.result==="string"){
                      setCustomBgImage(reader.result);
                      void saveCustomBgImage(reader.result).then(()=>setNotice(t("PNG saved. It will appear in the background after restarting.","PNG сохранён. Он будет летать на фоне после перезапуска."))).catch(()=>setNotice(t("Could not save PNG to app storage.","Не удалось сохранить PNG в хранилище приложения")));
                    }};
                    reader.onerror=()=>setNotice(t("Could not read the image.","Не удалось прочитать картинку"));
                    reader.readAsDataURL(file);
                  }}/>
                </label>
                {customBgImage&&<button type="button" className="subtle-button" onClick={()=>{setCustomBgImage("");void deleteCustomBgImage().catch(()=>{});setNotice(t("Custom image removed.","Своя картинка удалена"));}}>{t("Remove image","Убрать картинку")}</button>}
              </div>
              {customBgImage&&<div className="custom-image-preview"><img src={customBgImage} alt={t("Background image preview","Предпросмотр фоновой картинки")}/><span>{t("Preview","Предпросмотр")}</span></div>}
              <div className="custom-background-sliders">
                <label>{t("Image count","Количество картинок")} <strong>{customBgCount}</strong><input type="range" min="1" max="40" value={customBgCount} onChange={e=>setCustomBgCount(Number(e.target.value))}/></label>
                <label>{t("Size","Размер")} <strong>{customBgSize}px</strong><input type="range" min="24" max="180" step="4" value={customBgSize} onChange={e=>setCustomBgSize(Number(e.target.value))}/></label>
                <label>{t("Animation speed","Скорость полёта")} <strong>{customBgSpeed}</strong><input type="range" min="5" max="60" value={customBgSpeed} onChange={e=>setCustomBgSpeed(Number(e.target.value))}/></label>
              </div>
            </div>
            <div className="theme-picker-row">
              <div className="custom-palette-wrap">
                <button type="button" className="custom-palette-trigger" aria-label={t("Open color palette","Открыть палитру")} onClick={()=>setPaletteOpen(v=>!v)}><span/></button>
                {paletteOpen&&<div className="custom-palette-popup">
                  <div className="custom-palette-square" ref={paletteRef} style={{backgroundColor:`hsl(${paletteHue},100%,50%)`}} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);updatePalettePoint(e);}} onPointerMove={e=>{if(e.buttons===1)updatePalettePoint(e);}}>
                    <span className="custom-palette-marker" style={{left:`${rgbToHsv(accentColor).s*100}%`,top:`${(1-rgbToHsv(accentColor).v)*100}%`}}/>
                  </div>
                  <input className="custom-hue-bar" aria-label={t("Hue","Оттенок")} type="range" min="0" max="359" value={paletteHue} onChange={e=>changeHue(Number(e.target.value))}/>
                  <div className="custom-palette-hex"><input value={hexDraft} onChange={e=>{const v=e.target.value.startsWith("#")?e.target.value:"#"+e.target.value;setHexDraft(v);if(/^#[0-9a-fA-F]{6}$/.test(v)){setAccentColor(v.toUpperCase());setPaletteHue(rgbToHsv(v).h);}}} maxLength={7}/><button type="button" onClick={()=>setPaletteOpen(false)}>{t("Done","Готово")}</button></div>
                </div>}
              </div>
              <div className="theme-hex-group"><label className="field-label">{t("HEX","HEX")}</label><div className="theme-hex-input"><input value={hexDraft} onChange={e=>{const v=e.target.value.startsWith("#")?e.target.value:"#"+e.target.value;setHexDraft(v);if(/^#[0-9a-fA-F]{6}$/.test(v)){setAccentColor(v.toUpperCase());setPaletteHue(rgbToHsv(v).h);}}} onBlur={()=>{if(!/^#[0-9a-fA-F]{6}$/.test(hexDraft))setHexDraft(accentColor);}} placeholder="#83FF65" maxLength={7}/><button className="subtle-button" onClick={()=>{if(/^#[0-9a-fA-F]{6}$/.test(hexDraft))setAccentColor(hexDraft.toUpperCase());}}>{t("Apply","Применить")}</button></div><small>{t("Enter a HEX code, for example #FFAA95","Введи HEX-код, например #FFAA95")}</small></div>
            </div>
            <div className="gradient-controls"><label><input type="checkbox" checked={gradientEnabled} onChange={e=>setGradientEnabled(e.target.checked)}/>{t("Use gradient","Использовать градиент")}</label>{gradientEnabled&&<div className="gradient-second-color"><span>{t("Second color","Второй цвет")}</span><input type="color" value={accentEnd} onChange={e=>{setAccentEnd(e.target.value.toUpperCase());setSecondHexDraft(e.target.value.toUpperCase());}}/><input value={secondHexDraft} maxLength={7} onChange={e=>{const v=e.target.value.startsWith("#")?e.target.value:"#"+e.target.value;setSecondHexDraft(v);if(/^#[0-9a-fA-F]{6}$/.test(v))setAccentEnd(v.toUpperCase());}}/><button className="subtle-button" onClick={()=>{if(/^#[0-9a-fA-F]{6}$/.test(secondHexDraft))setAccentEnd(secondHexDraft.toUpperCase());}}>{t("Apply","Применить")}</button></div>}</div>
            <div className="theme-presets"><span className="field-label">{t("QUICK COLORS","БЫСТРЫЕ ЦВЕТА")}</span>{["#83FF65","#FFAA95","#8B5CFF","#39C5FF","#FF4F87","#FFC857","#FFFFFF","#A0A0A0"].map(c=><button key={c} aria-label={c} title={c} onClick={()=>{setAccentColor(c);setHexDraft(c);setPaletteHue(rgbToHsv(c).h);}} className={`theme-preset ${accentColor===c?"active":""}`} style={{background:c}}/>)}</div>
            <div className="theme-preview"><span>{t("Preview","Предпросмотр")}</span><button className="primary-button">{t("Interface button","Кнопка интерфейса")}</button><span className="theme-preview-dot" style={{background:gradientEnabled?`linear-gradient(110deg,${accentColor},${accentEnd})`:accentColor}}/></div>
          </div>
          <div className="settings-option"><div><b>{t("Automatic settings save","Автоматическое сохранение настроек")}</b><small>{t("Save macros, key assignments on this computer whenever you make a change.","Автоматически сохранять макросы, назначения клавиш на этом компьютере после каждого изменения.")}</small></div><button className={`switch ${autoSave?"on":""}`} onClick={()=>setAutoSave(v=>!v)} aria-label={t("Toggle automatic save","Переключить автосохранение")}><span/></button></div>
          <div className="settings-save-row"><div><b>{autoSave?t("Automatic saving is enabled","Автосохранение включено"):t("Automatic saving is disabled","Автосохранение выключено")}</b><small>{lastSaved?`${t("Last saved:","Последнее сохранение:")} ${lastSaved}`:t("Settings are stored locally in this Windows user account.","Настройки хранятся локально в вашей учётной записи Windows.")}</small></div><button className="primary-button" onClick={saveLocalSettings}><Save size={14}/> {t("Save settings now","Сохранить настройки сейчас")}</button></div>
          <p className="helper-text">{t("Macros are saved on this computer and restored when the app starts. Writing to a keyboard’s onboard memory depends on the model and is not currently supported. Macro hotkeys use one selected key without Ctrl + Alt. Start and stop keys are configured separately.","Сохранённые настройки восстанавливаются при следующем запуске Dontik Macros. Профили отдельно доступны в разделе «Профили». Горячие клавиши используют одну выбранную клавишу без Ctrl + Alt. Клавиши запуска и остановки задаются отдельно.")}</p>
        </section>}
      </div>
      <footer className="footer"><span>© 2026 DONTIK MACROS · {t("By Dontik","Автор: Dontik")}</span><span>{notice.toUpperCase().slice(0,72)} <i>◆</i></span></footer>
    </main>
    {showUpdateReminder && updateInfo?.updateAvailable && updateInfo.latestVersion && <div role="dialog" aria-modal="true" aria-labelledby="update-reminder-title" style={{position:"fixed",inset:0,zIndex:10000,display:"grid",placeItems:"center",padding:24,background:"rgba(0,0,0,.58)",backdropFilter:"blur(7px)"}}>
      <section style={{width:"min(460px,100%)",padding:28,borderRadius:20,border:"1px solid rgba(131,255,101,.28)",background:"#111713",boxShadow:"0 24px 80px rgba(0,0,0,.55)",color:"#f3f5f3",position:"relative"}}>
        <button type="button" aria-label={t("Remind me later","Напомнить позже")} onClick={()=>setShowUpdateReminder(false)} style={{position:"absolute",right:14,top:12,border:0,background:"transparent",color:"#a6ada8",fontSize:24,cursor:"pointer"}}>×</button>
        <div style={{fontSize:34,color:"#83ff65",fontWeight:800,letterSpacing:-3}}>𝓓𝓜</div>
        <div style={{marginTop:14,fontSize:11,fontWeight:800,letterSpacing:2,color:"#83ff65"}}>DONTIK MACROS</div>
        <h2 id="update-reminder-title" style={{fontSize:23,margin:"9px 0 10px"}}>{t("An update is available","Доступно обновление")}</h2>
        <p style={{color:"#a6ada8",lineHeight:1.6,margin:"0 0 22px"}}>{t(`Version ${updateInfo.latestVersion} is available. You are using ${updateInfo.currentVersion}. You can continue using the app and update whenever you want.`,`Доступна версия ${updateInfo.latestVersion}. Установлена версия ${updateInfo.currentVersion}. Можно продолжить работу и обновиться позже.`)}</p>
        <div style={{display:"flex",gap:9,flexWrap:"wrap"}}>
          <button className="primary-button" onClick={()=>void window.dontik?.openRelease(updateInfo.releaseUrl || "https://github.com/DontikDev/dontik-macros/releases")}>{t("Download update","Скачать обновление")}</button>
          <button className="subtle-button" onClick={()=>setShowUpdateReminder(false)}>{t("Remind me later","Напомнить позже")}</button>
        </div>
        <button type="button" onClick={()=>{window.localStorage.setItem("dontik-update-never-remind-version",updateInfo.latestVersion!);setShowUpdateReminder(false);}} style={{marginTop:16,padding:0,border:0,background:"transparent",color:"#8c9790",fontSize:12,textDecoration:"underline",cursor:"pointer"}}>{t("Don't remind me again","Больше не напоминать")}</button>
      </section>
    </div>}
  </div>;
}
