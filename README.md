# BrainMelter

Ordered by Master Midas.

A browser studio for animated spirals, hearts and stars. Edit colours, shape, timing and words, lay up to eight patterns, pictures and videos over each other, add sound, then export a looping MP4, WebM or GIF.

The first spiral has one set of colours for every type. A second overlapping spiral is a separate section with its own colours. Each picture can be flat, soft or solid.

- **Your own files:** pictures (PNG, JPG, WebP, SVG), GIFs, videos and sounds become layers. Choose them, drop them on the page or paste them. Each one can be moved, resized, tiled, sent through an endless zoom or along a spiral, cut to a shape, recoloured, freed from a green screen, blended, animated, timed to the words, and put behind the pattern or in front of the words. Which formats work depends on the browser. Files stay in the browser and are never uploaded.
- **Background:** a colour, see-through or green screen, and the pattern can be cut out as a circle, heart or star. GIF and WebM keep a see-through background. MP4 cannot, so it uses the background colour.
- **Afterimage:** moving parts leave a trail that can fade, grow, turn and change colour.
- **Sound:** music from a file, your own voice, up to twelve more sounds, the sound of your videos, a binaural, pulsing or steady tone with noise, and a beat sound. It plays with the preview and goes into the video.
- **Beat:** set, tap or find the tempo in the music. The picture, the words and every animated value can follow it.
- **Share link:** the whole design is packed into the link after the `#`, which browsers do not send to the server. Your own files are not in it.
- **Nothing gets lost:** Undo and Redo go through every change. A design that a shared link or another open tab takes the place of is kept, and the File tab brings it back.

On phones the tabs sit at the bottom and each one shows its settings in short groups. Drag the preview to bend the pattern, pinch to zoom and turn it, and drag the handle to resize the settings.

All settings can be exported to a file, imported again and reset: the File tab on wide screens, Pattern and then All settings on phones. When your own files are used, the export is a ZIP with the files inside, so the whole project opens on another device.

The page can be installed as an app from an https address: on phones the Pattern tab has an Install app section. `sw.js` keeps a copy of all files, so the app also opens without internet and updates itself when online.

No build step: open `index.html`, or serve the folder with any static host such as GitHub Pages.

**Photosensitivity warning:** fast, high-contrast patterns can trigger seizures in some people.

## Export password

Export code is published only in encrypted form, in `export.code.js`. Its key is in `export.locked.js`, and the password decrypts that key in the browser.

- `node lock-export.mjs` sets or changes the password. It needs the readable source, `private/export.js`, which is not in this repository.
- `node lock-export.mjs --code` encrypts a changed `private/export.js` again. It uses `private/export.key`, so the password stays the same and is not needed.
- `node lock-export.mjs --restore` rebuilds both private files from the published ones and the password.
