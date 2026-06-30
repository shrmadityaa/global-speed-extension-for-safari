(function initGlobalSpeedSettings(global) {
  "use strict";

  const STORAGE_KEY = "globalSpeedSettings";
  const SHORTCUT_DEFAULTS_VERSION = 2;
  const LEGACY_DEFAULT_BINDINGS = Object.freeze({
    speedDown: { key: "s", code: "KeyS", modifiers: { alt: false, ctrl: false, meta: false, shift: false } },
    speedUp: { key: "d", code: "KeyD", modifiers: { alt: false, ctrl: false, meta: false, shift: false } },
    reset: { key: "r", code: "KeyR", modifiers: { alt: false, ctrl: false, meta: false, shift: false } }
  });

  const DEFAULT_SETTINGS = Object.freeze({
    shortcutDefaultsVersion: SHORTCUT_DEFAULTS_VERSION,
    enabled: true,
    speed: 1,
    step: 0.1,
    min: 0.1,
    max: 16,
    scope: "global",
    siteSpeeds: {},
    actions: {
      speedDown: {
        label: "Speed down",
        binding: { key: ",", code: "Comma", modifiers: { alt: true, ctrl: false, meta: false, shift: false } }
      },
      speedUp: {
        label: "Speed up",
        binding: { key: ".", code: "Period", modifiers: { alt: true, ctrl: false, meta: false, shift: false } }
      },
      reset: {
        label: "Reset speed",
        binding: { key: "/", code: "Slash", modifiers: { alt: true, ctrl: false, meta: false, shift: false } }
      }
    },
    presets: [
      {
        id: "preset-05",
        label: "0.5x",
        speed: 0.5,
        binding: { key: "5", code: "Digit5", modifiers: { alt: true, ctrl: false, meta: false, shift: false } }
      },
      {
        id: "preset-10",
        label: "1x",
        speed: 1,
        binding: { key: "1", code: "Digit1", modifiers: { alt: true, ctrl: false, meta: false, shift: false } }
      },
      {
        id: "preset-15",
        label: "1.5x",
        speed: 1.5,
        binding: { key: "2", code: "Digit2", modifiers: { alt: true, ctrl: false, meta: false, shift: false } }
      },
      {
        id: "preset-20",
        label: "2x",
        speed: 2,
        binding: { key: "3", code: "Digit3", modifiers: { alt: true, ctrl: false, meta: false, shift: false } }
      }
    ]
  });

  function extensionApi() {
    return global.browser || global.chrome;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function mergeSettings(saved) {
    const defaults = clone(DEFAULT_SETTINGS);
    if (!saved || typeof saved !== "object") {
      return defaults;
    }

    const migrated = migrateShortcutDefaults(saved, defaults);
    const merged = {
      ...defaults,
      ...migrated,
      actions: {
        ...defaults.actions,
        ...(migrated.actions || {})
      },
      presets: Array.isArray(migrated.presets) ? migrated.presets : defaults.presets,
      siteSpeeds: migrated.siteSpeeds && typeof migrated.siteSpeeds === "object" ? migrated.siteSpeeds : defaults.siteSpeeds
    };

    for (const [id, action] of Object.entries(defaults.actions)) {
      merged.actions[id] = {
        ...action,
        ...(migrated.actions && migrated.actions[id] ? migrated.actions[id] : {}),
        binding: migrated.actions && migrated.actions[id] && migrated.actions[id].binding ? migrated.actions[id].binding : action.binding
      };
    }

    return sanitizeSettings(merged);
  }

  function migrateShortcutDefaults(saved, defaults) {
    if (saved.shortcutDefaultsVersion === SHORTCUT_DEFAULTS_VERSION) {
      return saved;
    }

    const migrated = clone(saved);
    migrated.shortcutDefaultsVersion = SHORTCUT_DEFAULTS_VERSION;
    migrated.actions = { ...(saved.actions || {}) };

    for (const [id, legacyBinding] of Object.entries(LEGACY_DEFAULT_BINDINGS)) {
      const savedAction = migrated.actions[id];
      if (!savedAction || bindingsEqual(savedAction.binding, legacyBinding)) {
        migrated.actions[id] = {
          ...(savedAction || defaults.actions[id]),
          binding: defaults.actions[id].binding
        };
      }
    }

    return migrated;
  }

  function bindingsEqual(left, right) {
    return JSON.stringify(left || null) === JSON.stringify(right || null);
  }

  function sanitizeNumber(value, fallback, min, max) {
    const number = Number(value);
    if (!Number.isFinite(number)) {
      return fallback;
    }
    return Math.min(Math.max(number, min), max);
  }

  function sanitizeSettings(settings) {
    const safeMin = sanitizeNumber(settings.min, DEFAULT_SETTINGS.min, 0.05, 32);
    const safeMax = Math.max(safeMin, sanitizeNumber(settings.max, DEFAULT_SETTINGS.max, safeMin, 32));
    const speed = sanitizeNumber(settings.speed, DEFAULT_SETTINGS.speed, safeMin, safeMax);
    const step = sanitizeNumber(settings.step, DEFAULT_SETTINGS.step, 0.01, 5);

    return {
      ...settings,
      enabled: settings.enabled !== false,
      shortcutDefaultsVersion: SHORTCUT_DEFAULTS_VERSION,
      min: roundSpeed(safeMin),
      max: roundSpeed(safeMax),
      speed: roundSpeed(speed),
      step: roundSpeed(step),
      scope: settings.scope === "site" ? "site" : "global"
    };
  }

  function roundSpeed(speed) {
    return Math.round(Number(speed) * 100) / 100;
  }

  function siteKeyFromLocation(locationObject) {
    try {
      return new URL(locationObject.href).hostname.replace(/^www\./, "");
    } catch (error) {
      return "";
    }
  }

  async function getSettings() {
    const api = extensionApi();
    if (!api || !api.storage || !api.storage.local) {
      return clone(DEFAULT_SETTINGS);
    }

    const result = await api.storage.local.get(STORAGE_KEY);
    return mergeSettings(result[STORAGE_KEY]);
  }

  async function saveSettings(settings) {
    const api = extensionApi();
    const sanitized = sanitizeSettings(settings);
    if (!api || !api.storage || !api.storage.local) {
      return sanitized;
    }

    await api.storage.local.set({ [STORAGE_KEY]: sanitized });
    return sanitized;
  }

  async function updateSettings(updater) {
    const current = await getSettings();
    const next = typeof updater === "function" ? updater(current) : { ...current, ...updater };
    return saveSettings(next);
  }

  function onSettingsChanged(callback) {
    const api = extensionApi();
    if (!api || !api.storage || !api.storage.onChanged) {
      return function noop() {};
    }

    const listener = function handleStorageChange(changes, areaName) {
      if (areaName !== "local" || !changes[STORAGE_KEY]) {
        return;
      }
      callback(mergeSettings(changes[STORAGE_KEY].newValue));
    };

    api.storage.onChanged.addListener(listener);
    return function removeListener() {
      api.storage.onChanged.removeListener(listener);
    };
  }

  global.GlobalSpeedSettings = {
    STORAGE_KEY,
    DEFAULT_SETTINGS,
    getSettings,
    saveSettings,
    updateSettings,
    onSettingsChanged,
    roundSpeed,
    siteKeyFromLocation,
    mergeSettings
  };
})(globalThis);
