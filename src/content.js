(function initGlobalSpeedContent(global) {
  "use strict";

  if (global.__globalSpeedContentAttached) {
    return;
  }
  global.__globalSpeedContentAttached = true;

  const settingsApi = global.GlobalSpeedSettings;
  const keybindings = global.GlobalSpeedKeybindings;
  const mediaElements = new Set();
  let settings = null;
  let observer = null;
  let indicator = null;
  let indicatorTimer = null;

  boot();

  async function boot() {
    settings = await settingsApi.getSettings();
    attachDocumentListeners();
    scanForMedia(document);
    applyStoredSpeed();
    if (document.documentElement) {
      watchForMedia();
    } else {
      document.addEventListener("DOMContentLoaded", watchForMedia, { once: true });
    }
    settingsApi.onSettingsChanged((nextSettings) => {
      settings = nextSettings;
      if (settings.enabled) {
        applyStoredSpeed();
      }
    });
  }

  function attachDocumentListeners() {
    document.addEventListener("keydown", handleKeydown, true);
    document.addEventListener("play", handleMediaPlay, true);
    document.addEventListener("loadedmetadata", handleMediaReady, true);
  }

  function watchForMedia() {
    if (observer || !document.documentElement) {
      return;
    }

    scanForMedia(document);
    observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          scanForMedia(node);
        }
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  function scanForMedia(root) {
    if (!root || typeof root.querySelectorAll !== "function") {
      if (isMediaElement(root)) {
        registerMedia(root);
      }
      return;
    }

    if (isMediaElement(root)) {
      registerMedia(root);
    }

    for (const element of root.querySelectorAll("video, audio")) {
      registerMedia(element);
    }
  }

  function registerMedia(element) {
    if (!isMediaElement(element) || mediaElements.has(element)) {
      return;
    }

    mediaElements.add(element);
    element.addEventListener("ratechange", handleNativeRateChange);
    if (settings && settings.enabled) {
      element.playbackRate = currentSpeed();
    }
  }

  function isMediaElement(element) {
    return element instanceof HTMLMediaElement;
  }

  function handleMediaPlay(event) {
    if (!settings || !settings.enabled || !isMediaElement(event.target)) {
      return;
    }
    registerMedia(event.target);
    event.target.playbackRate = currentSpeed();
  }

  function handleMediaReady(event) {
    if (!settings || !settings.enabled || !isMediaElement(event.target)) {
      return;
    }
    registerMedia(event.target);
    event.target.playbackRate = currentSpeed();
  }

  function handleNativeRateChange(event) {
    if (!settings || !settings.enabled || !isMediaElement(event.target)) {
      return;
    }
    const desired = currentSpeed();
    if (Math.abs(event.target.playbackRate - desired) > 0.001) {
      event.target.playbackRate = desired;
    }
  }

  function handleKeydown(event) {
    if (!settings || !settings.enabled || keybindings.isTypingTarget(event.target)) {
      return;
    }

    const matching = keybindings.actionEntries(settings).find((entry) => {
      return keybindings.bindingMatchesEvent(entry.binding, event);
    });

    if (!matching) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (matching.type === "preset") {
      setSpeed(matching.speed);
      return;
    }

    if (matching.id === "speedUp") {
      setSpeed(currentSpeed() + settings.step);
    } else if (matching.id === "speedDown") {
      setSpeed(currentSpeed() - settings.step);
    } else if (matching.id === "reset") {
      setSpeed(1);
    }
  }

  function currentSpeed() {
    if (!settings) {
      return 1;
    }
    if (settings.scope === "site") {
      const siteKey = settingsApi.siteKeyFromLocation(location);
      return settings.siteSpeeds[siteKey] || settings.speed || 1;
    }
    return settings.speed || 1;
  }

  async function setSpeed(rawSpeed) {
    const speed = settingsApi.roundSpeed(Math.min(Math.max(Number(rawSpeed), settings.min), settings.max));
    applySpeed(speed);
    showIndicator(speed);

    settings = await settingsApi.updateSettings((current) => {
      const next = { ...current };
      if (current.scope === "site") {
        const siteKey = settingsApi.siteKeyFromLocation(location);
        next.siteSpeeds = { ...(current.siteSpeeds || {}), [siteKey]: speed };
      } else {
        next.speed = speed;
      }
      return next;
    });
  }

  function applyStoredSpeed() {
    applySpeed(currentSpeed());
  }

  function applySpeed(speed) {
    for (const media of mediaElements) {
      if (document.contains(media)) {
        media.playbackRate = speed;
      } else {
        mediaElements.delete(media);
      }
    }
  }

  function showIndicator(speed) {
    if (!indicator) {
      indicator = document.createElement("div");
      indicator.id = "global-speed-indicator";
      indicator.setAttribute("aria-live", "polite");
      indicator.style.cssText = [
        "position:fixed",
        "z-index:2147483647",
        "top:24px",
        "right:24px",
        "padding:10px 14px",
        "border-radius:8px",
        "background:rgba(18,18,20,0.88)",
        "color:#fff",
        "font:600 18px/1.2 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif",
        "box-shadow:0 8px 24px rgba(0,0,0,0.25)",
        "opacity:0",
        "transform:translateY(-8px)",
        "transition:opacity 160ms ease,transform 160ms ease",
        "pointer-events:none"
      ].join(";");
      document.documentElement.appendChild(indicator);
    }

    indicator.textContent = `${speed.toFixed(speed % 1 === 0 ? 0 : 2).replace(/0$/, "")}x`;
    indicator.style.opacity = "1";
    indicator.style.transform = "translateY(0)";

    clearTimeout(indicatorTimer);
    indicatorTimer = setTimeout(() => {
      indicator.style.opacity = "0";
      indicator.style.transform = "translateY(-8px)";
    }, 850);
  }
})(globalThis);
