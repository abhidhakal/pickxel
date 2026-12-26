# Pickxel

Color picker and eyedropper extension for Chrome and Firefox. Pick any color from a web page, copy it as HEX, RGB or HSL, and build CSS gradients.

[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/aheaokabkcpbfefkghlbgdgbomjhhiai)

## Features

- Pick any pixel on a page
- Copy HEX, RGB and HSL with one click
- History of your last 20 picks, plus saved colors
- Similar colors for every pick
- Two-color CSS gradient generator
- Light and dark mode

## Run it locally

There is no build step.

- **Chrome, Edge, Brave:** open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and select this folder.
- **Firefox 140+:** open `about:debugging#/runtime/this-firefox`, choose "Load Temporary Add-on" and select `manifest.json`.

## Package for the stores

```sh
zip -r pickxel.zip manifest.json popup.* content-fallback.js icons/*.png
```
