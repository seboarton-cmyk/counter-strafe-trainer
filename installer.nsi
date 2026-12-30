Unicode true
!define N "Counter Strafe Trainer"
!define K "Software\Microsoft\Windows\CurrentVersion\Uninstall\CounterStrafeTrainer"
Name "${N}"
OutFile "download\Counter-Strafe-Trainer-Setup.exe"
Icon "icon.ico"
UninstallIcon "icon.ico"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Counter Strafe Trainer"
SetCompressor /SOLID lzma
SetCompressorDictSize 64
!include x64.nsh
!include LogicLib.nsh
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK "This app needs 64-bit Windows."
    Abort
  ${EndIf}
FunctionEnd
Section
  SetOutPath "$INSTDIR"
  ClearErrors
  ; dxcompiler.dll is only for WebGPU, which this app does not use
  File /r /x dxcompiler.dll "dist\win\win-unpacked\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\${N}.lnk" "$INSTDIR\${N}.exe"
  CreateShortcut "$SMPROGRAMS\${N}.lnk" "$INSTDIR\${N}.exe"
  WriteRegStr HKCU "${K}" "DisplayName" "${N}"
  WriteRegStr HKCU "${K}" "DisplayVersion" "1.1.0"
  WriteRegStr HKCU "${K}" "DisplayIcon" "$INSTDIR\${N}.exe"
  WriteRegStr HKCU "${K}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${K}" "NoModify" 1
  WriteRegDWORD HKCU "${K}" "NoRepair" 1
SectionEnd
Function .onInstSuccess
  IfSilent +2
  Exec '"$INSTDIR\${N}.exe"'
FunctionEnd
Section "Uninstall"
  Delete "$DESKTOP\${N}.lnk"
  Delete "$SMPROGRAMS\${N}.lnk"
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\*.pak"
  Delete "$INSTDIR\*.bin"
  Delete "$INSTDIR\*.dat"
  Delete "$INSTDIR\*.json"
  Delete "$INSTDIR\*.txt"
  Delete "$INSTDIR\*.html"
  Delete "$INSTDIR\version"
  Delete "$INSTDIR\${N}.exe"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${K}"
SectionEnd
