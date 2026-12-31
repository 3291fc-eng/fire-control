; Fire Control V10.2 Windows installer
; Cross-compile on Linux with: makensis installer/firecontrol.nsi
; Native Windows build: see installer/README.md

Unicode true
SetCompressor /SOLID lzma
RequestExecutionLevel admin
ManifestDPIAware true

!define PRODUCT_NAME "Fire Control"
!define PRODUCT_VERSION "10.2.0"
!define PRODUCT_PUBLISHER "Fire Control"
!define PRODUCT_UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\FireControl"
!define PRODUCT_DIR_REGKEY "Software\Fire Control"
!define STAGING_DIR "staging"

Name "${PRODUCT_NAME}"
Caption "Fire Control Setup"
OutFile "out/FireControl-10.2.0-Setup.exe"
InstallDir "$PROGRAMFILES64\Fire Control"
InstallDirRegKey HKLM "${PRODUCT_DIR_REGKEY}" "InstallDir"
BrandingText "Fire Control V10.2"

!define MUI_ICON "../public/firecontrol.ico"
!define MUI_UNICON "../public/firecontrol.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Fire Control Setup"
!define MUI_WELCOMEPAGE_TEXT "This wizard will install Fire Control V10.2 on your computer.$\r$\n$\r$\nClose Fire Control before continuing if it is already running.$\r$\n$\r$\nClick Next to continue."
!define MUI_DIRECTORYPAGE_TEXT_TOP "Setup will install Fire Control in the following folder. To install in a different folder, click Browse and select another folder."
!define MUI_FINISHPAGE_TITLE "Fire Control has been installed"
!define MUI_FINISHPAGE_TEXT "Fire Control V10.2 is ready to use.$\r$\n$\r$\nShortcuts have been placed on the desktop and in the Start Menu."
!define MUI_FINISHPAGE_RUN "$INSTDIR\FireControl.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Launch Fire Control"
!define MUI_FINISHPAGE_RUN_CHECKED

!include "MUI2.nsh"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"

VIProductVersion "10.2.0.0"
VIAddVersionKey /LANG=${LANG_ENGLISH} "ProductName" "Fire Control"
VIAddVersionKey /LANG=${LANG_ENGLISH} "ProductVersion" "10.2.0"
VIAddVersionKey /LANG=${LANG_ENGLISH} "FileDescription" "Fire Control Setup"
VIAddVersionKey /LANG=${LANG_ENGLISH} "FileVersion" "10.2.0"
VIAddVersionKey /LANG=${LANG_ENGLISH} "CompanyName" "Fire Control"
VIAddVersionKey /LANG=${LANG_ENGLISH} "LegalCopyright" "Fire Control"
VIAddVersionKey /LANG=${LANG_ENGLISH} "OriginalFilename" "FireControl-10.2.0-Setup.exe"

Function .onInit
  SetRegView 64
FunctionEnd

Function un.onInit
  SetRegView 64
FunctionEnd

Section "Fire Control" SecMain
  SectionIn RO

  ; Stop a running station so files can be replaced.
  nsExec::ExecToLog 'taskkill /IM FireControl.exe /F'
  nsExec::ExecToLog 'taskkill /IM FireControl-Desktop.exe /F'
  Pop $0

  SetOutPath "$INSTDIR"
  SetOverwrite on
  File /r "${STAGING_DIR}/*.*"

  WriteUninstaller "$INSTDIR\Uninstall.exe"

  CreateDirectory "$SMPROGRAMS\Fire Control"
  CreateShortCut "$SMPROGRAMS\Fire Control\Fire Control.lnk" "$INSTDIR\FireControl.exe" "" "$INSTDIR\firecontrol.ico" 0
  CreateShortCut "$SMPROGRAMS\Fire Control\Uninstall Fire Control.lnk" "$INSTDIR\Uninstall.exe" "" "$INSTDIR\Uninstall.exe" 0
  CreateShortCut "$DESKTOP\Fire Control.lnk" "$INSTDIR\FireControl.exe" "" "$INSTDIR\firecontrol.ico" 0

  WriteRegStr HKLM "${PRODUCT_DIR_REGKEY}" "InstallDir" "$INSTDIR"
  WriteRegStr HKLM "${PRODUCT_UNINST_KEY}" "DisplayName" "Fire Control"
  WriteRegStr HKLM "${PRODUCT_UNINST_KEY}" "DisplayVersion" "${PRODUCT_VERSION}"
  WriteRegStr HKLM "${PRODUCT_UNINST_KEY}" "Publisher" "${PRODUCT_PUBLISHER}"
  WriteRegStr HKLM "${PRODUCT_UNINST_KEY}" "DisplayIcon" "$INSTDIR\firecontrol.ico"
  WriteRegStr HKLM "${PRODUCT_UNINST_KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKLM "${PRODUCT_UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegDWORD HKLM "${PRODUCT_UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKLM "${PRODUCT_UNINST_KEY}" "NoRepair" 1
  WriteRegDWORD HKLM "${PRODUCT_UNINST_KEY}" "EstimatedSize" 4096
SectionEnd

Section "Uninstall"
  nsExec::ExecToLog 'taskkill /IM FireControl.exe /F'
  nsExec::ExecToLog 'taskkill /IM FireControl-Desktop.exe /F'
  Pop $0

  Delete "$DESKTOP\Fire Control.lnk"
  Delete "$SMPROGRAMS\Fire Control\Fire Control.lnk"
  Delete "$SMPROGRAMS\Fire Control\Uninstall Fire Control.lnk"
  RMDir "$SMPROGRAMS\Fire Control"

  RMDir /r "$INSTDIR"

  DeleteRegKey HKLM "${PRODUCT_UNINST_KEY}"
  DeleteRegKey HKLM "${PRODUCT_DIR_REGKEY}"
SectionEnd
