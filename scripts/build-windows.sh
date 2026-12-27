#!/bin/bash
# Makes the Windows installer on Linux from app/ and the Windows Electron.
# Needs: node, curl, unzip, makensis (package "nsis", version 3)
# New version number: change it in app/package.json, scripts/windows-setup.nsi and scripts/windows-icon.mjs
set -e; cd "$(dirname "$0")/.."; E=$(node -p "require('electron/package.json').version"); Z=build/electron-win-$E.zip; B=build/windows
mkdir -p build dist; [ -s $Z ] || curl -fL -o $Z https://github.com/electron/electron/releases/download/v$E/electron-v$E-win32-x64.zip
rm -rf $B; mkdir -p $B; unzip -q $Z -d $B; mv $B/electron.exe $B/Hoverboard.exe; rm -f $B/resources/default_app.asar $B/version
find $B/locales -type f ! -name en-US.pak -delete; cp -r app $B/resources/app
node scripts/windows-icon.mjs
"${MAKENSIS:-makensis}" -V2 scripts/windows-setup.nsi # about 5 minutes, it compresses hard
ls -la dist
