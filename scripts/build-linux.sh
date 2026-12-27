#!/bin/bash
# Makes the .deb and the AppImage from app/ and the Linux Electron.
# Needs: node, rsvg-convert, mksquashfs, dpkg-deb, curl
set -e; cd "$(dirname "$0")/.."; V=$(node -p "require('./app/package.json').version"); B=build/linux; rm -rf $B; mkdir -p $B/deb/opt/Hoverboard dist
RUNTIME="${RUNTIME:-build/appimage-runtime}"; [ -s "$RUNTIME" ] || curl -fL -o "$RUNTIME" https://github.com/AppImage/type2-runtime/releases/download/continuous/runtime-x86_64
[ -x node_modules/electron/dist/electron ] || node node_modules/electron/install.js # Electron downloads itself on first use
P=$B/deb/opt/Hoverboard; cp -r node_modules/electron/dist/. $P/; rm -f $P/resources/default_app.asar $P/version; mv $P/electron $P/hoverboard; cp -r app $P/resources/app
find $P -type d -exec chmod 755 {} +; find $P -type f -exec chmod 644 {} +; chmod 755 $P/hoverboard $P/chrome_crashpad_handler $P/*.so* ; chmod 755 $P/chrome-sandbox
desk() { cat <<D
[Desktop Entry]
Type=Application
Name=Hoverboard
Comment=Reference board and journal for films, music and books
Exec=$1
Icon=hoverboard
Terminal=false
Categories=Graphics;Utility;
StartupWMClass=hoverboard
D
}
# --- AppImage
A=$B/AppDir; mkdir -p $A; cp -r $P $A/app; desk "hoverboard" > $A/hoverboard.desktop; echo "X-AppImage-Version=$V" >> $A/hoverboard.desktop
rsvg-convert -w 256 -h 256 icon.svg -o $A/hoverboard.png; cp $A/hoverboard.png $A/.DirIcon
cat > $A/AppRun <<'R'
#!/bin/sh
here="$(dirname "$(readlink -f "$0")")"
# Web pages run in a sandbox that needs user namespaces. Without them the app does not start, rather than run unprotected.
if [ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null)" = 1 ] || ! unshare -Ur true 2>/dev/null; then
  m="This system blocks the sandbox that the AppImage needs. On Ubuntu, Mint or Debian, install the .deb file of Hoverboard instead."
  echo "$m" >&2
  if command -v zenity >/dev/null; then zenity --error --no-wrap --title=Hoverboard --text="$m"; elif command -v kdialog >/dev/null; then kdialog --title Hoverboard --error "$m"; elif command -v notify-send >/dev/null; then notify-send Hoverboard "$m"; fi
  exit 1
fi
exec "$here/app/hoverboard" "$@"
R
chmod 755 $A/AppRun; O="dist/Hoverboard-$V-x86_64.AppImage"; rm -f "$O"
mksquashfs $A $B/fs -root-owned -noappend -comp zstd -Xcompression-level 19 -b 256K -quiet -no-progress
cat "$RUNTIME" $B/fs > "$O"; chmod 755 "$O"
# --- deb
D=$B/deb; chmod 4755 $P/chrome-sandbox; mkdir -p $D/DEBIAN $D/usr/bin $D/usr/share/applications $D/usr/share/icons/hicolor/scalable/apps
ln -s /opt/Hoverboard/hoverboard $D/usr/bin/hoverboard; desk "/opt/Hoverboard/hoverboard" > $D/usr/share/applications/hoverboard.desktop; cp icon.svg $D/usr/share/icons/hicolor/scalable/apps/hoverboard.svg
for s in 48 128 256; do mkdir -p $D/usr/share/icons/hicolor/${s}x$s/apps; rsvg-convert -w $s -h $s icon.svg -o $D/usr/share/icons/hicolor/${s}x$s/apps/hoverboard.png; done
cat > $D/DEBIAN/control <<C
Package: hoverboard
Version: $V
Architecture: amd64
Maintainer: Hoverboard <hoverboard@localhost>
Installed-Size: $(du -sk $D/opt | cut -f1)
Section: graphics
Priority: optional
Depends: libgtk-3-0t64 | libgtk-3-0, libnss3, libasound2t64 | libasound2, libgbm1, libatspi2.0-0t64 | libatspi2.0-0, libxkbcommon0, libdrm2, xdg-utils
Description: Reference board and journal for films, music and books
C
chmod -R u+rwX,go+rX,go-w $D/usr $D/DEBIAN; dpkg-deb --root-owner-group -Zxz -z6 --build $D "dist/hoverboard_${V}_amd64.deb"
ls -la dist | grep $V
