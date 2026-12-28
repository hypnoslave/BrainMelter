# MidasSpiral

A browser studio for animated spirals, hearts and stars. Edit colours, shape, timing and words, lay up to eight patterns over each other with see-through bands, then export a looping MP4.

On phones the tabs sit at the bottom and each one shows its settings in short groups. Drag the preview to bend the pattern, pinch to zoom and turn it, and drag the handle to resize the settings.

No build step: open `index.html`, or serve the folder with any static host such as GitHub Pages.

**Photosensitivity warning:** fast, high-contrast patterns can trigger seizures in some people.

## Export password

Export code is published only in encrypted form, in `export.locked.js`. The password decrypts it in the browser.

- `node lock-export.mjs` sets or changes the password. It needs the readable source, `private/export.js`, which is not in this repository.
- `node lock-export.mjs --restore` rebuilds that source from `export.locked.js` and the password.
