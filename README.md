# Dontik Macros — Windows desktop app

## What is implemented in this build

### Macro engine
- Windows key injection using the built-in Windows `keybd_event` API via a short PowerShell host.
- Ordered key-tap actions with per-action millisecond delays.
- One-shot and repeat-until-stopped modes.
- Stop button and stop-on-app-exit behavior.
- Global trigger shortcuts use one selected key without modifier combinations.
- Up to 500 actions per macro; supported keys are validated before execution.

- Static color, breathing, rainbow cycle and rainbow-wave software effects.
- Brightness and animation speed controls.

### Profiles
- Macro and lighting settings are saved as JSON in the app's per-user data folder.

## Build one offline installer

On Windows 10/11 x64, install Node.js 20 LTS on the build computer and double-click `BUILD-EXE.bat`. The script downloads the bundled runtimes before packaging.


The installer will run the VC++ redistributable if it is missing, then install Dontik Macros. It creates Start Menu and desktop shortcuts.

## Important hardware and security limits


Macro key injection may be blocked by some games, anti-cheat systems, secure desktops, or elevated applications. The macro engine is for ordinary desktop/gameplay automation and does not bypass those protections.



## Remote bot control and single-key triggers
See [REMOTE-CONTROL.md](REMOTE-CONTROL.md) for Telegram and Discord setup, account pairing, and bot menus. Macro hotkeys now use one selected key without Ctrl+Alt.


### Single-key trigger fix (0.4.3)
Windows global triggers are registered as standalone keys without Ctrl/Alt modifiers using the native RegisterHotKey API. Keep the Dontik Macros desktop app running (it may be minimized) for triggers to work.


### Toggle a macro with one key
Set the macro's Start key and Stop key to the same key. First press starts it; the next press stops it. If the macro is a one-shot sequence, the next press after it finishes starts it again.
