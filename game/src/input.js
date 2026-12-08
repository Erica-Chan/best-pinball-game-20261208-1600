// Keyboard + mouse input for Lantern Bay Pinball.
// Flippers: Left / Z (left), Right / Slash / M (right). Plunger: hold Space or Down.
// N nudge, P pause, R restart, M mute. Mouse: press left/right half of the table
// to flip; click the title screen to start. Every key is tracked as held/released
// so the game loop can read edges (just pressed) as well as held state.
const LEFT_KEYS = new Set(['ArrowLeft', 'z', 'Z']);
const RIGHT_KEYS = new Set(['ArrowRight', '/', 'm', 'M']);
const PLUNGER_KEYS = new Set([' ', 'Spacebar', 'ArrowDown']);
const MUTE_KEYS = new Set(['m', 'M']);

export function createInput(canvas, hooks) {
  const held = new Set();
  const pressed = new Set(); // keys pressed since the last consume
  let mouseLeft = false;
  let mouseRight = false;
  let mouseDownAt = null;

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  function onKeyDown(event) {
    const k = keyName(event);
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(k);
    pressed.add(k);
    if (k === 'n') hooks.onNudge();
    if (k === 'p') hooks.onPause();
    if (k === 'r') hooks.onRestart();
    if (MUTE_KEYS.has(event.key)) hooks.onMute();
  }

  function onKeyUp(event) {
    held.delete(keyName(event));
  }

  function tablePoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onPointerDown(event) {
    const p = tablePoint(event.clientX, event.clientY);
    mouseDownAt = p;
    // Table occupies the middle of the canvas; clicks on the plunger lane
    // charge the plunger, clicks elsewhere flip the matching side.
    if (hooks.onPointerDown(p)) return;
    if (p.x < canvas.width / 2) mouseLeft = true;
    else mouseRight = true;
    event.preventDefault();
  }

  function onPointerUp(event) {
    mouseLeft = false;
    mouseRight = false;
    mouseDownAt = null;
    hooks.onPointerUp();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    // Held state, read every frame by the game loop.
    get leftFlipper() {
      return [...held].some((k) => LEFT_KEYS.has(k)) || mouseLeft;
    },
    get rightFlipper() {
      return [...held].some((k) => RIGHT_KEYS.has(k)) || mouseRight;
    },
    get plungerHeld() {
      return [...held].some((k) => PLUNGER_KEYS.has(k));
    },
    get pointer() {
      return mouseDownAt;
    },
    // True once for each key press, then cleared — use for one-shot actions.
    wasPressed(key) {
      const k = key.length === 1 ? key.toLowerCase() : key;
      if (pressed.has(k)) {
        pressed.delete(k);
        return true;
      }
      return false;
    },
    consumePressed() {
      pressed.clear();
    },
    // Any key or click that should start the game from the title screen.
    get anyStart() {
      return pressed.size > 0 || mouseLeft || mouseRight;
    },
  };
}
