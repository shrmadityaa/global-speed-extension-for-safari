# Global Speed for Safari

A dependency-free Manifest V3 Safari Web Extension scaffold that controls HTML5 video and audio playback speed with configurable shortcuts.

## File Structure

```text
.
├── manifest.json
├── src/
│   ├── content.js
│   ├── keybindings.js
│   └── settings.js
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── options/
│   ├── options.html
│   ├── options.css
│   └── options.js
└── icons/
    ├── icon-16.svg
    ├── icon-32.svg
    ├── icon-48.svg
    └── icon-128.svg
```

## Settings Model

Settings are stored in `browser.storage.local` under `globalSpeedSettings`. Safari supports `storage.sync` inconsistently across versions and account states, so local storage is the conservative default.

```js
{
  enabled: true,
  speed: 1,
  step: 0.1,
  min: 0.1,
  max: 16,
  scope: "global", // or "site"
  siteSpeeds: { "example.com": 1.5 },
  actions: {
    speedDown: { label: "Speed down", binding: { key, code, modifiers } },
    speedUp: { label: "Speed up", binding: { key, code, modifiers } },
    reset: { label: "Reset speed", binding: { key, code, modifiers } }
  },
  presets: [
    { id: "preset-10", label: "1x", speed: 1, binding: { key, code, modifiers } }
  ]
}
```

Keybindings are normalized from `KeyboardEvent` into serializable objects. The options page serializes each binding into a stable conflict key, so shortcuts like `Cmd+D` and `Ctrl+D` are distinct while exact duplicates are rejected.

## Behavior

- Detects existing and newly inserted `<video>` and `<audio>` elements.
- Uses a `MutationObserver` for SPA navigation and dynamically loaded players.
- Applies the stored speed when media is registered, played, or metadata loads.
- Shows a brief fixed-position speed indicator after shortcut changes.
- Guards content script setup with `window.__globalSpeedContentAttached`.
- Defaults to global speed persistence, with a per-site persistence option in Options.

## Test in Safari

1. Open Safari.
2. Enable Safari extension development:
   - Safari 17 and later: `Safari > Settings > Advanced > Show features for web developers`.
   - Then open `Develop > Allow Unsigned Extensions`.
3. Convert this folder into an Xcode Safari Web Extension wrapper:

```sh
xcrun safari-web-extension-converter /Users/adi/Desktop/global-speed-extension-for-safari --project-location /Users/adi/Desktop
```

4. Open the generated Xcode project.
5. Select the macOS app target and run it.
6. In Safari, open `Safari > Settings > Extensions` and enable the extension.

Safari does not load arbitrary unpacked web extension folders the same way Chrome does; the converter-created Xcode wrapper is the normal local testing path.

## Chrome/Edge Smoke Test

You can also smoke-test the web extension folder in Chromium browsers:

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Choose `Load unpacked`.
4. Select `/Users/adi/Desktop/global-speed-extension-for-safari`.

## Convert for Distribution

Run:

```sh
xcrun safari-web-extension-converter /Users/adi/Desktop/global-speed-extension-for-safari --project-location /Users/adi/Desktop
```

Then configure signing, bundle identifiers, app metadata, and App Store distribution settings in Xcode.

## Notes

- No background service worker is included because the content script and settings pages can operate directly with extension storage.
- Placeholder SVG icons are included. Replace them with production PNG or PDF assets in Xcode if you want App Store-ready artwork.
- Default shortcuts are `Option+Comma` for slower, `Option+Period` for faster, `Option+Slash` for reset to `1.0x`, plus `Option+5`, `Option+1`, `Option+2`, and `Option+3` for speed presets.
