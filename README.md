# Hoverboard 1.12.0, source code

A reference board and journal for films, music, YouTube and books. It is an Electron app in plain JavaScript, HTML and CSS: there is no framework and no compile step. Change a file in `app/`, start again, and you see it.

## Start it

You need Node.js 22 or newer.

    npm install
    npm start

Boards are saved in the folder `Hoverboard` in your home folder, the same one the installed app uses. To try things without touching your own boards, give it another folder.

Linux: `HOVERBOARD_HOME=/tmp/try npm start`
Windows PowerShell: `$env:HOVERBOARD_HOME="C:\try"; npm start`

If the installed Hoverboard is open on the same boards, close it first: only one can run at a time.

## Folders

| Folder | What is in it |
| --- | --- |
| `app/` | The whole app. This is what the installers contain. |
| `scripts/` | Make the Windows installer, the `.deb` and the AppImage. |
| `tests/` | Automatic tests that open the app and click through it, with sample files. |
| `art/` | The scripts that drew the stickers, papers, junk journal pages and desk photo. |

## Files in `app/`

| File | What it does |
| --- | --- |
| `main.js` | The part with access to the computer: windows, files, boards on disk, looking up cards, drawing hidden pages |
| `preload.js` | The short list of things the screen may ask from `main.js` |
| `index.html`, `style.css` | The screen and all its looks |
| `board.js` | The board: cards, moving, zoom, hover playback, saving, undo |
| `parse.js` | Reads links and pages from Letterboxd, YouTube, Spotify, Deezer and Hardcover |
| `extras.js` | Backgrounds, journal pages, lettering, stickers |
| `templates.js` | The 12 page templates |
| `arrange.js`, `group.js` | Arranging by type, favorites and date; groups |
| `list.js` | Cards from a text list |
| `song.js`, `tags.js` | Music files; `tags.js` is the bundled library `music-metadata` |
| `keep.js` | Saved miniatures, for when a website is gone |
| `photo.js` | Photo mode |
| `ui.js` | Icons |
| `player.html`, `player.js`, `tiles.js` | Players and helpers for the side panel |
| `shot.html`, `shot.js` | The hidden sheet that pages and miniatures are drawn on |

The files are loaded as plain scripts, in the order written in `index.html`, and share one global space. So two files cannot use the same top-level name.

To add a template, copy one in `templates.js`. Its small picture comes from `node tests/thumbs.js name`.

## Make the installers

Both scripts run on Linux and put the result in `dist/`.

    npm run build:linux      # needs librsvg2-bin squashfs-tools dpkg curl
    npm run build:windows    # needs nsis unzip curl

For a new version number, change `app/package.json`, `scripts/windows-setup.nsi` and `scripts/windows-icon.mjs`.

`app/tags.js` is made with `npx esbuild scripts/tags-in.mjs --bundle --platform=node --format=cjs --minify --outfile=app/tags.js`, after `npm install music-metadata`.

## Tests

    npm test                 # all, about 5 minutes
    tests/run.sh 17 19       # only these

They run on Linux and use stand-in pages, not the real websites. Two of them drag with the real mouse pointer and need Python with `python-xlib`.

## `art/`

You do not need this to build the app: the finished pictures are in `app/`. The scripts are kept as they were used and expect some fonts from `@fontsource`, Python with OpenCV, and folders of their own, so they need small changes to run elsewhere. Careful: `art/stickers/cut.py` empties `app/stickers` before it writes.

## Made by others

These parts have their own licenses, included next to them:

- Fonts in `app/fonts`: SIL Open Font License
- Stickers that start with `e-`: Fluent Emoji by Microsoft, MIT License (`app/stickers/LICENSE.txt`)
- `app/tags.js`: `music-metadata` and its parts (`app/tags-LICENSES.txt`)
- Electron: MIT License, downloaded by `npm install`

## Known problem in 1.12.0

In Photo mode, `fingers()` in `photo.js` looks for a hand by its skin color. A brown table around the notebook can be taken for a hand, and then the whole page counts as covered. Until it is fixed, use Erase in the marks. `tests/samples/notebook.png` has a blue table for this reason.
