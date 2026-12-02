// Ember Coast GP — input. Keyboard (arrows / WASD, Space to drift, Enter to
// start, R to restart, M to mute) plus mouse clicks on the start and finish
// buttons and the car cards. Edge presses (justPressed) are for menus; the
// held state is what the physics reads every frame.

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift',
  Enter: 'confirm',
  KeyR: 'restart',
  KeyM: 'mute',
};

export function createInput() {
  const held = { up: false, down: false, left: false, right: false, drift: false };
  const pressed = new Set();
  let onConfirm = null;
  let onRestart = null;
  let onMute = null;
  let onCarPick = null;

  function keyDown(e) {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (action === 'confirm' && !e.repeat) { pressed.add('confirm'); if (onConfirm) onConfirm(); }
    else if (action === 'restart' && !e.repeat) { pressed.add('restart'); if (onRestart) onRestart(); }
    else if (action === 'mute' && !e.repeat) { if (onMute) onMute(); }
    else if (held[action] !== undefined) held[action] = true;
  }

  function keyUp(e) {
    const action = KEYMAP[e.code];
    if (action && held[action] !== undefined) held[action] = false;
  }

  function bind() {
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    document.querySelectorAll('.car-card').forEach((card) => {
      card.addEventListener('click', () => {
        if (onCarPick) onCarPick(Number(card.dataset.car));
      });
    });
    const startBtn = document.getElementById('start-button');
    if (startBtn) startBtn.addEventListener('click', () => { if (onConfirm) onConfirm(); });
    const againBtn = document.getElementById('again-button');
    if (againBtn) againBtn.addEventListener('click', () => { if (onRestart) onRestart(); });
  }

  return {
    held,
    // True while a direction or the drift key is held.
    get up() { return held.up; },
    get down() { return held.down; },
    get left() { return held.left; },
    get right() { return held.right; },
    get drift() { return held.drift; },
    consumePressed(name) {
      if (pressed.has(name)) { pressed.delete(name); return true; }
      return false;
    },
    onConfirm(fn) { onConfirm = fn; },
    onRestart(fn) { onRestart = fn; },
    onMute(fn) { onMute = fn; },
    onCarPick(fn) { onCarPick = fn; },
    bind,
  };
}
