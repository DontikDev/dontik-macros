!macro customInstall
  ; Embed and install the Microsoft Visual C++ 2015-2022 x64 runtime if absent.
  SetRegView 64
  ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64" "Installed"
  ${If} $0 != 1
    DetailPrint "Installing Microsoft Visual C++ Runtime..."
    SetOutPath "$PLUGINSDIR"
    File "${PROJECT_DIR}\vendor\vc_redist.x64.exe"
    ExecWait '"$PLUGINSDIR\vc_redist.x64.exe" /install /quiet /norestart' $1
    Delete "$PLUGINSDIR\vc_redist.x64.exe"
    ${If} $1 != 0
    ${AndIf} $1 != 3010
      MessageBox MB_ICONEXCLAMATION|MB_OK "The Microsoft Visual C++ Runtime could not be installed (code $1). Dontik Macros setup will continue, but the application may not start until the runtime is installed."
    ${EndIf}
  ${EndIf}
!macroend
