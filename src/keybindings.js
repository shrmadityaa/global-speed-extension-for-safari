(function initGlobalSpeedKeybindings(global) {
  "use strict";

  const MODIFIER_LABELS = [
    ["meta", "Cmd"],
    ["ctrl", "Ctrl"],
    ["alt", "Option"],
    ["shift", "Shift"]
  ];

  const IGNORED_CAPTURE_KEYS = new Set([
    "Alt",
    "Control",
    "Meta",
    "Shift",
    "OS",
    "Fn"
  ]);

  function normalizeKeyEvent(event) {
    if (!event || IGNORED_CAPTURE_KEYS.has(event.key)) {
      return null;
    }

    return {
      key: normalizeKey(event.key),
      code: event.code || "",
      modifiers: {
        alt: Boolean(event.altKey),
        ctrl: Boolean(event.ctrlKey),
        meta: Boolean(event.metaKey),
        shift: Boolean(event.shiftKey)
      }
    };
  }

  function normalizeKey(key) {
    if (typeof key !== "string") {
      return "";
    }
    return key.length === 1 ? key.toLowerCase() : key;
  }

  function serializeBinding(binding) {
    if (!binding || !binding.key) {
      return "";
    }

    const modifiers = binding.modifiers || {};
    const prefix = MODIFIER_LABELS
      .filter(([name]) => modifiers[name])
      .map(([name]) => name)
      .join("+");
    const base = binding.code || binding.key;
    return prefix ? `${prefix}+${base}` : base;
  }

  function formatBinding(binding) {
    if (!binding || !binding.key) {
      return "Unassigned";
    }

    const modifiers = binding.modifiers || {};
    const labels = MODIFIER_LABELS
      .filter(([name]) => modifiers[name])
      .map(([, label]) => label);

    labels.push(formatKey(binding.key, binding.code));
    return labels.join(" + ");
  }

  function formatKey(key, code) {
    if (key === " ") {
      return "Space";
    }
    if (key && key.length === 1) {
      return key.toUpperCase();
    }
    if (key && key.startsWith("Arrow")) {
      return key.replace("Arrow", "");
    }
    if (!key && code) {
      return code;
    }
    return key || "Unknown";
  }

  function isTypingTarget(target) {
    if (!target) {
      return false;
    }

    const tagName = target.tagName ? target.tagName.toLowerCase() : "";
    return target.isContentEditable || tagName === "input" || tagName === "textarea" || tagName === "select";
  }

  function actionEntries(settings) {
    const entries = Object.entries(settings.actions || {}).map(([id, action]) => ({
      type: "action",
      id,
      label: action.label,
      binding: action.binding
    }));

    for (const preset of settings.presets || []) {
      entries.push({
        type: "preset",
        id: preset.id,
        label: preset.label,
        speed: preset.speed,
        binding: preset.binding
      });
    }

    return entries;
  }

  function findShortcutConflicts(settings, candidateBinding, currentId) {
    const serialized = serializeBinding(candidateBinding);
    if (!serialized) {
      return [];
    }

    return actionEntries(settings).filter((entry) => {
      return entry.id !== currentId && serializeBinding(entry.binding) === serialized;
    });
  }

  function bindingMatchesEvent(binding, event) {
    const normalized = normalizeKeyEvent(event);
    return Boolean(normalized && serializeBinding(binding) === serializeBinding(normalized));
  }

  global.GlobalSpeedKeybindings = {
    normalizeKeyEvent,
    serializeBinding,
    formatBinding,
    isTypingTarget,
    actionEntries,
    findShortcutConflicts,
    bindingMatchesEvent
  };
})(globalThis);
