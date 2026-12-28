# BrainMelter

Ordered by Master Midas.

A browser studio for animated spirals, hearts and stars. Edit colours, shape, timing and words, lay up to eight patterns over each other with see-through bands, then export a looping MP4.

The first spiral has one set of colours for every type. A second overlapping spiral is a separate section with its own colours. Each picture can be flat, soft or solid.

On phones the tabs sit at the bottom and each one shows its settings in short groups. Drag the preview to bend the pattern, pinch to zoom and turn it, and drag the handle to resize the settings.

All settings can be exported to a file, imported again and reset: the File tab on wide screens, Pattern and then All settings on phones.

The page can be installed as an app from an https address: on phones the Pattern tab has an Install app section. `sw.js` keeps a copy of all files, so the app also opens without internet and updates itself when online.

No build step: open `index.html`, or serve the folder with any static host such as GitHub Pages.

**Photosensitivity warning:** fast, high-contrast patterns can trigger seizures in some people.

## Export password

Export code is published only in encrypted form, in `export.locked.js`. The password decrypts it in the browser.

- `node lock-export.mjs` sets or changes the password. It needs the readable source, `private/export.js`, which is not in this repository.
- `node lock-export.mjs --restore` rebuilds that source from `export.locked.js` and the password.
