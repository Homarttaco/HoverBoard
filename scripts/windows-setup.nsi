Unicode true
!include MUI2.nsh
Name "Hoverboard"
OutFile "../dist/Hoverboard Setup 1.12.0.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Hoverboard"
SetCompressor /SOLID lzma
SetCompressorDictSize 64
VIProductVersion 1.12.0.0
VIAddVersionKey ProductName "Hoverboard"
VIAddVersionKey FileDescription "Hoverboard setup"
VIAddVersionKey FileVersion "1.12.0"
VIAddVersionKey LegalCopyright ""
!define MUI_ICON ../icon.ico
!define MUI_UNICON ../icon.ico
!define MUI_FINISHPAGE_RUN "$INSTDIR\Hoverboard.exe"
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\Hoverboard"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE English
Function .onInit
  loop:
  IfFileExists "$INSTDIR\Hoverboard.exe" 0 done
  ClearErrors
  FileOpen $0 "$INSTDIR\Hoverboard.exe" a
  IfErrors busy
  FileClose $0
  Goto done
  busy:
  MessageBox MB_RETRYCANCEL "Close Hoverboard, then choose Retry." IDRETRY loop
  Abort
  done:
FunctionEnd
Section
  SetOutPath "$INSTDIR"
  RMDir /r "$INSTDIR\resources"
  File /r "../build/windows/*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Hoverboard.lnk" "$INSTDIR\Hoverboard.exe"
  CreateShortcut "$DESKTOP\Hoverboard.lnk" "$INSTDIR\Hoverboard.exe"
  WriteRegStr HKCU "${UN}" "DisplayName" "Hoverboard"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "1.12.0"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\Hoverboard.exe"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
SectionEnd
Section Uninstall
  Delete "$SMPROGRAMS\Hoverboard.lnk"
  Delete "$DESKTOP\Hoverboard.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\Hoverboard"
  DeleteRegKey HKCU "${UN}"
SectionEnd
