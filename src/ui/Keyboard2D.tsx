import React from "react";

type Props = { onKeyClick: (key: string) => void; assignedMacros?: Record<string,string>; language?: "en" | "ru" };
type KeyDef = [string, string?, string?];
const rows: KeyDef[][] = [
  [["ESC","Esc"],["F1"],["F2"],["F3"],["F4"],["F5"],["F6"],["F7"],["F8"],["F9"],["F10"],["F11"],["F12"],["PRINTSCREEN","PrtSc"],["SCROLLLOCK","ScrLk"],["PAUSE","Pause"]],
  [["`","`"],["1"],["2"],["3"],["4"],["5"],["6"],["7"],["8"],["9"],["0"],["-"],["="],["BACKSPACE","Backspace","wide"],["INSERT","Ins"],["HOME"],["PAGEUP","PgUp"],["NUMLOCK","Num"],["NUMPAD_DIVIDE","/"],["NUMPAD_MULTIPLY","*"],["NUMPAD_SUBTRACT","-"]],
  [["TAB","Tab","wide"],["Q"],["W"],["E"],["R"],["T"],["Y"],["U"],["I"],["O"],["P"],["["],["]"],["\\","\\"],["DELETE","Del"],["END"],["PAGEDOWN","PgDn"],["NUMPAD7","7"],["NUMPAD8","8"],["NUMPAD9","9"],["NUMPAD_ADD","+","tall"]],
  [["CAPSLOCK","Caps","wide"],["A"],["S"],["D"],["F"],["G"],["H"],["J"],["K"],["L"],[";"],["'"],["ENTER","Enter","wide"],["NUMPAD4","4"],["NUMPAD5","5"],["NUMPAD6","6"]],
  [["SHIFT","Shift","xwide"],["Z"],["X"],["C"],["V"],["B"],["N"],["M"],[","],["."],["/"],["SHIFT","Shift","xwide"],["UP","↑"],["NUMPAD1","1"],["NUMPAD2","2"],["NUMPAD3","3"],["NUMPAD_ENTER","Enter","tall"]],
  [["CTRL","Ctrl"],["WIN","Win"],["ALT","Alt"],["SPACE","Space","space"],["ALT","Alt"],["MENU","Menu"],["CTRL","Ctrl"],["LEFT","←"],["DOWN","↓"],["RIGHT","→"],["NUMPAD0","0","double"],["NUMPAD_DECIMAL","."]]
];
export default function Keyboard2D({onKeyClick,assignedMacros={},language="en"}: Props) {
  return <div className="keyboard2d">
    {rows.map((row,i)=><div className={`keyboard2d-row row-${i}`} key={i}>
      {row.map(([key,label,size],j)=>{const assigned=assignedMacros[key];return <button type="button" key={`${i}-${j}-${key}`} className={`keycap2d ${size||""} ${assigned?"has-macro":""}`} title={assigned?`${key} — ${assigned}`:language==="ru"?`Добавить ${key}`:`Add ${key}`} onClick={()=>onKeyClick(key)}><span className="keycap-label">{label||key}</span>{assigned&&<small className="keycap-macro-name">{assigned}</small>}</button>;})}
    </div>)}
  </div>;
}
