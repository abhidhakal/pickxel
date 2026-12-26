const $ = id => document.getElementById(id);

// --- Color math ---
const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

function hexToHsl(hex) {
  const [r, g, b] = hexToRgb(hex).map(v => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  return [Math.round(h * 60) % 360, Math.round(s * 100), Math.round(l * 100)];
}

function hslToHex(h, s, l) {
  const a = s / 100 * Math.min(l / 100, 1 - l / 100);
  return '#' + [0, 8, 4].map(n => {
    const k = (n + h / 30) % 12;
    const v = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * v).toString(16).padStart(2, '0');
  }).join('').toUpperCase();
}

// WCAG relative luminance and contrast
function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const readableOn = hex => luminance(hex) > 0.179 ? '#000000' : '#FFFFFF';

function grade(ratio) {
  const level = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'large' : 'fails';
  return `${(Math.floor(ratio * 100) / 100).toFixed(2)} ${level}`; // rounded down, so 4.49 never reads as a pass
}

// ponytail: plain RGB distance; switch to OKLab if the closest match ever looks wrong
function nearestTailwind(hex) {
  const rgb = hexToRgb(hex);
  let best = { distance: Infinity };
  const consider = (name, candidate) => {
    const distance = hexToRgb(candidate).reduce((sum, v, i) => sum + (v - rgb[i]) ** 2, 0);
    if (distance < best.distance) best = { name, distance };
  };
  consider('black', '#000000');
  consider('white', '#ffffff');
  for (const [name, shades] of Object.entries(TAILWIND)) {
    shades.split(' ').forEach((shade, i) => consider(`${name}-${TAILWIND_SHADES[i]}`, '#' + shade));
  }
  return best.name;
}

// 11 shades of one hue, with the picked color itself in the closest slot
function shadesOf(hex) {
  const [h, s, l] = hexToHsl(hex);
  const levels = [95, 88, 79, 69, 59, 50, 42, 34, 26, 18, 11];
  const picked = levels.reduce((best, v, i) => Math.abs(v - l) < Math.abs(levels[best] - l) ? i : best, 0);
  return levels.map((v, i) => ({ name: TAILWIND_SHADES[i], hex: i === picked ? hex : hslToHex(h, s, v), picked: i === picked }));
}

const formats = {
  HEX: hex => hex,
  RGB: hex => `rgb(${hexToRgb(hex).join(', ')})`,
  HSL: hex => { const [h, s, l] = hexToHsl(hex); return `hsl(${h}, ${s}%, ${l}%)`; },
  Tailwind: nearestTailwind
};

// --- State ---
let hex = null, format = 'HEX', angle = 135, saved = [], history = [];

// --- Helpers ---
let toastTimer;
function toast(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 1800);
}

async function copy(text, label = text) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`Copied ${label}`);
  } catch (err) {
    console.error(err);
    toast("Couldn't copy. Try again.");
  }
}

function button(props, onClick) {
  const el = document.createElement('button');
  const { background, pressed, ...rest } = props;
  Object.assign(el, rest);
  if (background) el.style.background = background;
  if (pressed !== undefined) el.setAttribute('aria-pressed', pressed);
  el.addEventListener('click', onClick);
  return el;
}

// Redraws a group of buttons without losing keyboard focus.
function fillGroup(container, buttons) {
  const focused = [...container.children].indexOf(document.activeElement);
  container.replaceChildren(...buttons);
  container.children[focused]?.focus();
}

// --- Views ---
function show(view) {
  for (const id of ['start', 'color', 'gradient', 'saved']) $(id).hidden = id !== view;
  document.querySelector('nav').hidden = view === 'start';
  document.querySelectorAll('nav button').forEach(b => {
    if (b.dataset.view === view) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
}

function renderColor() {
  const fg = readableOn(hex), lum = luminance(hex);
  document.documentElement.style.setProperty('--hex', hex);
  document.documentElement.style.setProperty('--fg', fg);

  fillGroup($('formats'), Object.keys(formats).map(name =>
    button({ textContent: name, pressed: name === format }, () => { format = name; renderColor(); })));
  $('code').textContent = formats[format](hex);
  $('code').dataset.format = format;
  $('value').title = format === 'Tailwind' ? 'Copy the closest Tailwind color' : 'Copy';
  $('copyTailwind').title = `Copy bg-[${hex}]`;
  $('whiteText').textContent = grade(1.05 / (lum + 0.05));
  $('blackText').textContent = grade((lum + 0.05) / 0.05);

  fillGroup($('shades'), shadesOf(hex).map(s =>
    button({ background: s.hex, title: `${s.name} ${s.hex}`, ariaLabel: `${s.name} ${s.hex}`, pressed: s.picked }, () => selectColor(s.hex))));
}

function renderHistory() {
  $('historyContainer').hidden = !history.length;
  fillGroup($('historyContainer'), history.slice(0, 8).map(h =>
    button({ background: h, title: h, ariaLabel: `Recent ${h}` }, () => selectColor(h))));
}

function renderSaved() {
  $('savedEmpty').hidden = saved.length > 0;
  $('savedList').hidden = !saved.length;
  $('savedList').replaceChildren(...saved.map(h => {
    const tile = $('savedTile').content.cloneNode(true).firstElementChild;
    tile.style.background = h;
    tile.style.color = readableOn(h);
    const [open, copyHex, del] = tile.querySelectorAll('button');
    open.textContent = h;
    open.title = `Open ${h}`;
    open.addEventListener('click', () => { selectColor(h); show('color'); });
    copyHex.title = copyHex.ariaLabel = `Copy ${h}`;
    copyHex.addEventListener('click', () => copy(h));
    del.title = del.ariaLabel = `Delete ${h}`;
    del.addEventListener('click', () => setSaved(saved.filter(x => x !== h)));
    return tile;
  }));
}

async function setSaved(list) {
  saved = list;
  renderSaved();
  await chrome.storage.sync.set({ saved });
}

function showColor(next) {
  hex = next;
  $('g1').value = hex.toLowerCase(); // gradients start from the current color
  renderColor();
  renderGradient();
}

function selectColor(next) {
  showColor(next);
  chrome.storage.sync.set({ lastPicked: next });
}

// --- Pick ---
async function pick() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error('no active tab');
  const target = { tabId: tab.id };

  let hasNative;
  try {
    await chrome.scripting.executeScript({ target, files: ['content-fallback.js'] });
    [{ result: hasNative }] = await chrome.scripting.executeScript({ target, func: () => 'EyeDropper' in window });
  } catch {
    // Browser pages and the add-on stores block scripts, but the popup's own eyedropper still works there.
    if ('EyeDropper' in window) return window.__colorTools.pickNative();
    throw new Error("the browser doesn't allow picking on this page");
  }

  if (hasNative) {
    const [{ result }] = await chrome.scripting.executeScript({ target, func: () => window.__colorTools.pickNative() });
    return result;
  }

  const shot = await chrome.tabs.captureVisibleTab({ format: 'png' });
  await chrome.scripting.executeScript({ target, func: url => window.__colorTools.pickFromScreenshot(url), args: [shot] });
  window.close(); // the page takes over from here and saves the color itself
  return { canceled: true };
}

document.querySelectorAll('.pick').forEach(btn => btn.addEventListener('click', async () => {
  const label = btn.querySelector('span');
  label.textContent = 'Picking...';
  try {
    const value = await pick();
    if (!value) throw new Error('no result');
    if (value.error) throw new Error(value.error);
    if (value.hex) {
      showColor(value.hex);
      show('color');
      await copy(value.hex);
    }
  } catch (err) {
    console.error(err);
    toast(`Pick failed: ${err.message}`);
  } finally {
    label.textContent = 'Pick a color';
  }
}));

// --- Color actions ---
$('value').addEventListener('click', () => copy(formats[format](hex)));
$('copyTailwind').addEventListener('click', () => copy(`bg-[${hex}]`));
$('copyShades').addEventListener('click', () => {
  const lines = shadesOf(hex).map(s => `  --color-brand-${s.name}: ${s.hex};`);
  copy(`@theme {\n${lines.join('\n')}\n}`, '11 Tailwind shades');
});
$('save').addEventListener('click', async () => {
  if (saved.includes(hex)) return toast('Already saved');
  await setSaved([hex, ...saved].slice(0, 30));
  toast('Saved');
});

// --- Gradient ---
function renderGradient() {
  const css = `linear-gradient(${angle}deg, ${$('g1').value.toUpperCase()}, ${$('g2').value.toUpperCase()})`;
  $('gradientPreview').style.background = css;
  $('gradientCss').textContent = css;
  fillGroup($('angles'), [90, 135, 180, 45].map(a =>
    button({ textContent: `${a}°`, pressed: a === angle }, () => { angle = a; renderGradient(); })));
}

$('g1').addEventListener('input', renderGradient);
$('g2').addEventListener('input', renderGradient);
$('copyGradient').addEventListener('click', () => copy($('gradientCss').textContent, 'CSS'));
$('randomGradient').addEventListener('click', () => {
  for (const id of ['g1', 'g2']) $(id).value = '#' + Math.floor(Math.random() * 0x1000000).toString(16).padStart(6, '0');
  renderGradient();
});

// --- Start ---
document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => show(b.dataset.view)));

chrome.storage.onChanged.addListener(changes => {
  if (!changes.history) return;
  history = changes.history.newValue || [];
  renderHistory();
});

chrome.storage.sync.get({ lastPicked: null, history: [], saved: [] }).then(data => {
  // Versions before 1.5 stored lowercase codes.
  const upper = list => [...new Set(list.map(h => h.toUpperCase()))];
  history = upper(data.history);
  saved = upper(data.saved);
  const first = data.lastPicked?.toUpperCase() || history[0] || saved[0];
  renderHistory();
  renderSaved();
  renderGradient();
  if (first) showColor(first);
  show(first ? 'color' : 'start');
});
