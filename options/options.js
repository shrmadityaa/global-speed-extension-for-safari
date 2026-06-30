(function initOptions(global) {
  "use strict";

  const settingsApi = global.GlobalSpeedSettings;
  const keybindings = global.GlobalSpeedKeybindings;
  const elements = {
    enabled: document.getElementById("enabled"),
    speed: document.getElementById("speed"),
    step: document.getElementById("step"),
    min: document.getElementById("min"),
    max: document.getElementById("max"),
    scope: document.getElementById("scope"),
    shortcuts: document.getElementById("shortcuts"),
    presets: document.getElementById("presets"),
    status: document.getElementById("status")
  };
  let settings = null;
  let saveTimer = null;

  boot();

  async function boot() {
    settings = await settingsApi.getSettings();
    render();
    bindScalarSettings();
  }

  function bindScalarSettings() {
    for (const id of ["enabled", "speed", "step", "min", "max", "scope"]) {
      elements[id].addEventListener("change", scheduleScalarSave);
    }
  }

  function render() {
    elements.enabled.checked = settings.enabled;
    elements.speed.value = settings.speed;
    elements.speed.min = settings.min;
    elements.speed.max = settings.max;
    elements.speed.step = settings.step;
    elements.step.value = settings.step;
    elements.min.value = settings.min;
    elements.max.value = settings.max;
    elements.scope.value = settings.scope;

    renderShortcuts();
    renderPresets();
  }

  function renderShortcuts() {
    elements.shortcuts.textContent = "";
    for (const [id, action] of Object.entries(settings.actions)) {
      elements.shortcuts.appendChild(shortcutRow({
        id,
        title: action.label,
        subtitle: "Keyboard shortcut",
        binding: action.binding,
        onCapture: (binding) => updateActionBinding(id, binding)
      }));
    }
  }

  function renderPresets() {
    elements.presets.textContent = "";
    for (const preset of settings.presets) {
      elements.presets.appendChild(shortcutRow({
        id: preset.id,
        title: preset.label,
        subtitle: `${preset.speed}x preset`,
        binding: preset.binding,
        onCapture: (binding) => updatePresetBinding(preset.id, binding)
      }));
    }
  }

  function shortcutRow({ id, title, subtitle, binding, onCapture }) {
    const row = document.createElement("div");
    row.className = "shortcut-row";

    const meta = document.createElement("div");
    meta.className = "shortcut-meta";

    const titleEl = document.createElement("div");
    titleEl.className = "shortcut-title";
    titleEl.textContent = title;

    const subtitleEl = document.createElement("div");
    subtitleEl.className = "shortcut-subtitle";
    subtitleEl.textContent = subtitle;

    meta.append(titleEl, subtitleEl);

    const captureButton = document.createElement("button");
    captureButton.className = "capture";
    captureButton.type = "button";
    captureButton.textContent = keybindings.formatBinding(binding);

    const clearButton = document.createElement("button");
    clearButton.type = "button";
    clearButton.textContent = "Clear";
    clearButton.addEventListener("click", () => onCapture(null));

    const conflict = document.createElement("div");
    conflict.className = "conflict";

    captureButton.addEventListener("click", () => {
      startCapture(captureButton, conflict, id, onCapture);
    });

    row.append(meta, captureButton, clearButton);

    const conflicts = keybindings.findShortcutConflicts(settings, binding, id);
    if (conflicts.length) {
      conflict.textContent = `Conflicts with ${conflicts.map((entry) => entry.label).join(", ")}.`;
      row.appendChild(conflict);
    }

    return row;
  }

  function startCapture(button, conflict, currentId, onCapture) {
    button.classList.add("is-capturing");
    button.textContent = "Press a key...";
    conflict.textContent = "";

    const handleKeydown = async (event) => {
      event.preventDefault();
      event.stopPropagation();

      if (event.key === "Escape") {
        stopCapture();
        render();
        return;
      }

      // Key capture stores a normalized, serializable object instead of raw
      // KeyboardEvent data. The serialized form is used for conflict checks and
      // for matching shortcuts inside the content script, so Cmd+D and Ctrl+D
      // can coexist while duplicate bindings are easy to detect.
      const binding = keybindings.normalizeKeyEvent(event);
      if (!binding) {
        return;
      }

      const conflicts = keybindings.findShortcutConflicts(settings, binding, currentId);
      if (conflicts.length) {
        conflict.textContent = `Already used by ${conflicts.map((entry) => entry.label).join(", ")}.`;
        button.textContent = keybindings.formatBinding(binding);
        button.classList.remove("is-capturing");
        stopCapture();
        return;
      }

      stopCapture();
      await onCapture(binding);
    };

    const stopCapture = () => {
      document.removeEventListener("keydown", handleKeydown, true);
      button.classList.remove("is-capturing");
    };

    document.addEventListener("keydown", handleKeydown, true);
  }

  async function updateActionBinding(id, binding) {
    await save((current) => ({
      ...current,
      actions: {
        ...current.actions,
        [id]: {
          ...current.actions[id],
          binding
        }
      }
    }));
  }

  async function updatePresetBinding(id, binding) {
    await save((current) => ({
      ...current,
      presets: current.presets.map((preset) => {
        return preset.id === id ? { ...preset, binding } : preset;
      })
    }));
  }

  function scheduleScalarSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      save(() => ({
        ...settings,
        enabled: elements.enabled.checked,
        speed: Number(elements.speed.value),
        step: Number(elements.step.value),
        min: Number(elements.min.value),
        max: Number(elements.max.value),
        scope: elements.scope.value
      }));
    }, 120);
  }

  async function save(updater) {
    settings = await settingsApi.updateSettings(updater);
    showStatus("Saved");
    render();
  }

  function showStatus(message) {
    elements.status.textContent = message;
    clearTimeout(showStatus.timer);
    showStatus.timer = setTimeout(() => {
      elements.status.textContent = "";
    }, 1200);
  }
})(globalThis);
