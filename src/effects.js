export function pulseFallbackSticker(element) {
  if (!element) {
    return;
  }

  element.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.04)" },
      { transform: "scale(1)" },
    ],
    {
      duration: 1800,
      iterations: Infinity,
      easing: "ease-in-out",
    },
  );
}

export function wait(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function vibrateIfSupported(pattern) {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }

  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore unsupported or blocked vibration attempts.
  }
}

export async function playResultFeedback({
  screen,
  mapCard,
  overlay,
  panel,
  label,
  value,
  type,
  minutesText,
  message,
}) {
  if (!screen || !overlay || !panel || !label || !value) {
    return;
  }

  const effectClass = `fx-${type}`;
  const overlayClass = `fx-overlay--${type}`;

  overlay.hidden = false;
  overlay.className = `fx-overlay ${overlayClass}`;
  panel.className = `fx-overlay__panel ${overlayClass}`;
  label.textContent = message;
  value.textContent = minutesText;

  screen.classList.remove("fx-delay", "fx-gain", "fx-neutral");
  mapCard?.classList.remove("fx-map-delay", "fx-map-gain", "fx-map-neutral");

  // Force style flush so repeated selections retrigger animation classes.
  void overlay.offsetWidth;

  screen.classList.add(effectClass);
  mapCard?.classList.add(`fx-map-${type}`);

  if (type === "delay") {
    vibrateIfSupported([80, 40, 80]);
  } else if (type === "gain") {
    vibrateIfSupported(40);
  }

  await wait(1200);

  overlay.hidden = true;
  screen.classList.remove(effectClass);
  mapCard?.classList.remove(`fx-map-${type}`);
}

export function triggerReactionFeedback({ area, bubble, avatar, type, intensity = 1, text }) {
  if (!area || !bubble || !avatar) {
    return;
  }

  const clampedIntensity = Math.max(1, Math.min(intensity, 3));

  bubble.textContent = text;
  area.dataset.reactionIntensity = String(clampedIntensity);

  area.classList.remove("reaction-area--delay", "reaction-area--gain", "reaction-area--neutral");
  avatar.classList.remove("reaction-avatar--delay", "reaction-avatar--gain", "reaction-avatar--neutral");
  bubble.classList.remove("reaction-bubble--delay", "reaction-bubble--gain", "reaction-bubble--neutral");

  void area.offsetWidth;

  area.classList.add(`reaction-area--${type}`);
  avatar.classList.add(`reaction-avatar--${type}`);
  bubble.classList.add(`reaction-bubble--${type}`);

  window.setTimeout(() => {
    area.classList.remove(`reaction-area--${type}`);
    avatar.classList.remove(`reaction-avatar--${type}`);
    bubble.classList.remove(`reaction-bubble--${type}`);
  }, 820);
}
