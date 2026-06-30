(function initPopup(global) {
  "use strict";

  const settingsApi = global.GlobalSpeedSettings;
  const elements = {
    enabled: document.getElementById("enabled"),
    speed: document.getElementById("speed"),
    currentSpeed: document.getElementById("currentSpeed"),
    speedDown: document.getElementById("speedDown"),
    speedUp: document.getElementById("speedUp"),
    presets: document.getElementById("presets"),
    openOptions: document.getElementById("openOptions")
  };
  let settings = null;

  boot();

  async function boot() {
    settings = await settingsApi.getSettings();
    render();
    bindEvents();
  }

  function bindEvents() {
    elements.enabled.addEventListener("change", () => {
      update({ enabled: elements.enabled.checked });
    });

    elements.speed.addEventListener("change", () => {
      setSpeed(Number(elements.speed.value));
    });

    elements.speedDown.addEventListener("click", () => {
      setSpeed(settings.speed - settings.step);
    });

    elements.speedUp.addEventListener("click", () => {
      setSpeed(settings.speed + settings.step);
    });

    elements.openOptions.addEventListener("click", () => {
      const api = global.browser || global.chrome;
      if (api && api.runtime && api.runtime.openOptionsPage) {
        api.runtime.openOptionsPage();
      }
    });
  }

  async function setSpeed(rawSpeed) {
    const speed = settingsApi.roundSpeed(Math.min(Math.max(rawSpeed, settings.min), settings.max));
    await update({ speed });
  }

  async function update(patch) {
    settings = await settingsApi.updateSettings(patch);
    render();
  }

  function render() {
    elements.enabled.checked = settings.enabled;
    elements.speed.min = settings.min;
    elements.speed.max = settings.max;
    elements.speed.step = settings.step;
    elements.speed.value = settings.speed;
    elements.currentSpeed.textContent = `${settings.speed}x`;

    elements.presets.textContent = "";
    for (const preset of settings.presets) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = preset.label;
      button.title = `Set speed to ${preset.speed}x`;
      button.addEventListener("click", () => setSpeed(preset.speed));
      elements.presets.appendChild(button);
    }
  }
})(globalThis);
