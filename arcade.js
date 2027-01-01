const GAMES = {
  sk8: { title: 'SK8 SPL@', src: './sk8/index.html?embed=arcade' },
  splat: { title: 'SPL@ TRAIL', src: './splat/index.html?screen=landscape' },
  drip: { title: 'DRIP DROP', src: './dripdrop/index.html?embed=arcade' },
  cosmic: { title: 'COSMIC DRIFT', src: './cosmic/index.html?embed=arcade' },
  weird: { title: "WEIRD CITY '97", src: './weirdcity/index.html?embed=arcade' },
};

const stage = document.getElementById('stage');
const menu = document.getElementById('menu');
const frame = document.getElementById('gameFrame');
const touch = document.getElementById('touch');
const hint = document.getElementById('hint');
const exitBtn = document.getElementById('exitBtn');
const fsBtn = document.getElementById('fsBtn');

let current = null;

function fit() {
  const scale = Math.min(window.innerWidth / 480, window.innerHeight / 320);
  stage.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
  const portrait = window.innerHeight > window.innerWidth && Math.min(window.innerWidth, window.innerHeight) < 700;
  hint.classList.toggle('on', portrait);
}

function showMenu() {
  current = null;
  frame.classList.remove('on');
  frame.src = 'about:blank';
  menu.style.display = 'block';
  touch.classList.remove('on');
  exitBtn.style.display = 'none';
}

function launch(id) {
  const g = GAMES[id];
  if (!g) return;
  current = id;
  menu.style.display = 'none';
  frame.src = g.src;
  frame.classList.add('on');
  const wantTouch = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 900;
  touch.classList.toggle('on', wantTouch);
  exitBtn.style.display = 'inline-block';
  frame.onload = () => { try { frame.contentWindow.focus(); } catch {} };
}

function sendKey(code, down) {
  const win = frame.contentWindow;
  if (!win) return;
  const ev = new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true, cancelable: true });
  win.dispatchEvent(ev);
  try { win.document.dispatchEvent(ev); } catch {}
}

document.querySelectorAll('.card').forEach((el) => {
  el.addEventListener('click', () => launch(el.dataset.game));
});
exitBtn.addEventListener('click', showMenu);
fsBtn.addEventListener('click', async () => {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    else await document.exitFullscreen();
  } catch {}
});

const KEY_FOR = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', a: 'Space', b: 'KeyX', start: 'Enter' };
touch.querySelectorAll('[data-key]').forEach((btn) => {
  const code = KEY_FOR[btn.dataset.key];
  const down = (e) => { e.preventDefault(); sendKey(code, true); };
  const up = (e) => { e.preventDefault(); sendKey(code, false); };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('pointerleave', up);
});

window.addEventListener('resize', fit);
window.addEventListener('orientationchange', fit);
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && current) { e.preventDefault(); showMenu(); }
});

fit();
showMenu();

window.ARCADE = { launch, showMenu, current: () => current };
