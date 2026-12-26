document.addEventListener('DOMContentLoaded', () => {
  // --- Elements ---
  const pickBtn = document.getElementById('pickBtn');
  const pickedWrapper = document.getElementById('pickedWrapper');
  const hero = document.getElementById('hero');
  const heroHint = document.getElementById('heroHint');
  const historyContainer = document.getElementById('historyContainer');
  const hexEl = document.getElementById('hex');
  const rgbEl = document.getElementById('rgb');
  const hslEl = document.getElementById('hsl');
  const saveHexBtn = document.getElementById('saveHex');

  const g1 = document.getElementById('g1');
  const g2 = document.getElementById('g2');
  const directionSelect = document.getElementById('direction');
  const randomGradientBtn = document.getElementById('randomGradient');
  const gradientPreview = document.getElementById('gradientPreview');
  const copyGradientBtn = document.getElementById('copyGradient');

  const savedList = document.getElementById('savedList');
  const paletteContainer = document.getElementById('paletteContainer');
  const darkModeToggle = document.getElementById('darkModeToggle');
  const toastContainer = document.getElementById('toastContainer');

  // --- Utils ---
  function hexToRgb(hex) {
    const parsed = hex.replace('#', '');
    const bigint = parseInt(parsed, 16);
    return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;
    if (max === min) h = s = 0;
    else {
      const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) { case r: h = (g - b) / d + (g < b ? 6 : 0); break; case g: h = (b - r) / d + 2; break; default: h = (r - g) / d + 4; }
      h /= 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  function rgbObjToString(o) { return `rgb(${o.r}, ${o.g}, ${o.b})` }
  function hslObjToString(o) { return `hsl(${o.h}, ${o.s}%, ${o.l}%)` } // Added commas for standard CSS syntax

  function showToast(message) { // New Toast Logic
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.addEventListener('transitionend', () => toast.remove());
    }, 2000);
  }

  function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
      showToast('Copied to clipboard!');
    }).catch(err => {
      console.error('Copy failed', err);
      showToast('Failed to copy');
    });
  }

  // --- Saved Colors ---
  async function loadSaved() {
    const data = await chrome.storage.sync.get({ saved: [] });
    renderSaved(data.saved);
  }

  function renderSaved(list) {
    savedList.innerHTML = '';
    if (list.length === 0) {
      const empty = document.createElement('li');
      empty.textContent = 'No saved colors yet.';
      empty.style.padding = '8px';
      empty.style.fontSize = '12px';
      empty.style.color = 'var(--text-muted)';
      empty.style.textAlign = 'center';
      savedList.appendChild(empty);
      return;
    }

    list.forEach(hex => {
      const li = document.createElement('li');
      li.className = 'saved-item';

      const info = document.createElement('div');
      info.className = 'saved-info';

      const sw = document.createElement('div');
      sw.className = 'saved-swatch-mini';
      sw.style.background = hex;

      const code = document.createElement('span');
      code.className = 'saved-code';
      code.textContent = hex;

      info.append(sw, code);

      const actions = document.createElement('div');
      actions.className = 'saved-actions';

      const copyBtn = document.createElement('button');
      copyBtn.className = 'icon-btn-sm';
      copyBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
      copyBtn.title = `Copy ${hex}`;
      copyBtn.addEventListener('click', () => copyToClipboard(hex));

      const delBtn = document.createElement('button');
      delBtn.className = 'icon-btn-sm';
      delBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>';
      delBtn.title = `Delete ${hex}`;
      delBtn.addEventListener('click', async () => {
        const data = await chrome.storage.sync.get({ saved: [] });
        const filtered = data.saved.filter(h => h !== hex);
        await chrome.storage.sync.set({ saved: filtered });
        loadSaved();
      });

      actions.append(copyBtn, delBtn);
      li.append(info, actions);
      savedList.appendChild(li);
    });
  }

  // --- Dynamic Palette ---
  function generatePalette(hex) {
    const { r, g, b } = hexToRgb(hex);
    const { h, s, l } = rgbToHsl(r, g, b);
    // Five lightness steps around the pick, kept inside 8-92% so none turn plain black or white.
    const start = Math.min(44, Math.max(8, l - 24));
    const steps = [0, 12, 24, 36, 48].map(d => start + d);
    const nearest = steps.reduce((best, x) => Math.abs(x - l) < Math.abs(best - l) ? x : best);
    const palette = steps.filter(x => x !== nearest).map(x => `hsl(${h}, ${s}%, ${x}%)`);
    // Complementary. Grays don't have one.
    if (s) palette.push(`hsl(${(h + 180) % 360}, ${s}%, ${Math.min(92, Math.max(8, l))}%)`);
    return palette;
  }

  function renderSwatches(container, colors, onClick) {
    container.replaceChildren(...colors.map(c => {
      const sw = document.createElement('button');
      sw.className = 'palette-swatch';
      sw.style.background = c;
      sw.title = c;
      sw.setAttribute('aria-label', `Show ${c}`);
      sw.addEventListener('click', () => onClick(c));
      return sw;
    }));
  }

  function cssToHex(css) {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.fillStyle = css;
    return ctx.fillStyle; // canvas always reads opaque colors back as #rrggbb
  }

  // --- Pick Color ---
  const pickLabel = pickBtn.querySelector('span');

  async function pick() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No active tab');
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

  pickBtn.addEventListener('click', async () => {
    pickLabel.textContent = 'Picking...';
    try {
      const value = await pick();
      if (!value) throw new Error('no result');
      if (value.error) throw new Error(value.error);
      if (value.hex) showPicked(value.hex);
    } catch (err) {
      console.error(err);
      showToast('Pick failed: ' + err.message);
    } finally {
      pickLabel.textContent = 'Pick a color';
    }
  });

  // Black or white text, whichever has the higher WCAG contrast.
  function readableOn({ r, g, b }) {
    const [R, G, B] = [r, g, b].map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * R + 0.7152 * G + 0.0722 * B > 0.179 ? '#000' : '#fff';
  }

  function showPicked(hex) {
    const rgb = hexToRgb(hex);
    hero.style.background = hex;
    hero.style.color = readableOn(rgb);
    hero.classList.remove('empty');
    heroHint.classList.add('hidden');
    pickedWrapper.classList.remove('hidden');
    saveHexBtn.classList.remove('hidden');

    hexEl.textContent = hex;
    rgbEl.textContent = rgbObjToString(rgb);
    hslEl.textContent = hslObjToString(rgbToHsl(rgb.r, rgb.g, rgb.b));

    renderSwatches(paletteContainer, generatePalette(hex), c => selectColor(cssToHex(c)));
  }

  function selectColor(hex) {
    showPicked(hex);
    chrome.storage.sync.set({ lastPicked: hex });
  }

  function renderHistory(history) {
    historyContainer.closest('.palette-section').classList.toggle('hidden', !history.length);
    renderSwatches(historyContainer, history, selectColor);
  }

  // --- Copy Buttons for Picked Color ---
  document.querySelectorAll('.copy-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      const text = document.getElementById(targetId).textContent;
      copyToClipboard(text);
    });
  });

  saveHexBtn.addEventListener('click', async () => {
    const hex = hexEl.textContent;
    if (!hex) return;

    const data = await chrome.storage.sync.get({ saved: [] });
    const arr = data.saved || [];

    if (!arr.includes(hex)) {
      arr.unshift(hex);
      await chrome.storage.sync.set({ saved: arr.slice(0, 30) });
      loadSaved();
      showToast('Color saved!');
    } else {
      showToast('Color already saved');
    }
  });

  // --- Gradient Generator ---
  function updateGradient() {
    const a = g1.value;
    const b = g2.value;
    const dir = directionSelect.value;
    const css = `linear-gradient(${dir}, ${a}, ${b})`;
    gradientPreview.style.background = css;
    gradientPreview.dataset.css = css;
  }

  [g1, g2, directionSelect].forEach(el => el.addEventListener('input', updateGradient));

  // Initialize gradient
  updateGradient();

  copyGradientBtn.addEventListener('click', () => {
    const css = gradientPreview.dataset.css || '';
    if (css) {
      copyToClipboard(css);
    }
  });

  randomGradientBtn.addEventListener('click', () => {
    const randomColor = () => '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');
    g1.value = randomColor();
    g2.value = randomColor();
    updateGradient();
  });


  // --- Tabs ---
  const tabs = [...document.querySelectorAll('[role="tab"]')];

  function selectTab(tab) {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      const next = tabs[(i + step + tabs.length) % tabs.length];
      selectTab(next);
      next.focus();
    });
  });

  // --- Dark Mode ---
  function setDarkMode(isDark) {
    if (isDark) {
      document.body.classList.add('dark');
    } else {
      document.body.classList.remove('dark');
    }
    // Save handling
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
  }

  // Check saved theme
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    setDarkMode(true);
  }

  darkModeToggle.addEventListener('click', () => {
    const isDark = document.body.classList.contains('dark');
    setDarkMode(!isDark);
  });

  // --- Load saved data ---
  loadSaved();
  chrome.storage.sync.get({ lastPicked: null, history: [] }).then(({ lastPicked, history }) => {
    if (lastPicked) showPicked(lastPicked);
    renderHistory(history);
  });
  chrome.storage.onChanged.addListener(({ history }) => {
    if (history) renderHistory(history.newValue || []);
  });
});
