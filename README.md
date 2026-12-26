# Pickxel

Color picker and eyedropper extension for Chrome and Firefox. Pick any color from a web page and copy it as HEX, RGB, HSL or Tailwind.

![Pickxel showing a picked color with its shades and contrast](store/screenshot-2.png)

[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/aheaokabkcpbfefkghlbgdgbomjhhiai)

## Features

- Pick any pixel on a page (`Alt+Shift+P` opens Pickxel)
- Copy HEX, RGB, HSL, a Tailwind class, or 11 shades as a Tailwind theme
- See the contrast of white and black text on every color
- Recent picks and saved colors
- Two-color CSS gradient generator

## Run it locally

There is no build step.

- **Chrome, Edge, Brave:** open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and select this folder.
- **Firefox 140+:** open `about:debugging#/runtime/this-firefox`, choose "Load Temporary Add-on" and select `manifest.json`.

## Package for the stores

```sh
zip -r pickxel.zip manifest.json background.js popup.* content-fallback.js tailwind.js fonts icons/*.png icons/icon.svg
```

Store images are in `store/`.

The Archivo font is bundled under the [SIL Open Font License](fonts/OFL.txt).
