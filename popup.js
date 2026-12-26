document.addEventListener('DOMContentLoaded', () => {
  // --- Elements ---
  const pickBtn = document.getElementById('pickBtn');
  const pickedWrapper = document.getElementById('pickedWrapper');
  const pickedPreview = document.getElementById('pickedPreview');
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
      copyBtn.title = 'Copy';
      copyBtn.addEventListener('click', () => copyToClipboard(hex));

      const delBtn = document.createElement('button');
      delBtn.className = 'icon-btn-sm';
      delBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>';
      delBtn.title = 'Delete';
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
    const rgb = hexToRgb(hex);
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    const palette = [];
    // Monochromatic / analogous variations
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue;
      const l = Math.min(100, Math.max(0, hsl.l + i * 12));
      const s = Math.min(100, Math.max(0, hsl.s));
      palette.push(`hsl(${hsl.h}, ${s}%, ${l}%)`);
    }
    // Complimentary
    palette.push(`hsl(${(hsl.h + 180) % 360}, ${hsl.s}%, ${hsl.l}%)`);
    return palette;
  }

  function renderPalette(palette) {
    paletteContainer.innerHTML = '';
    palette.forEach(c => {
      const sw = document.createElement('div');
      sw.className = 'palette-swatch';
      sw.style.background = c;
      sw.title = c;
      sw.addEventListener('click', () => {
        // Convert to hex
        const temp = document.createElement('div');
        temp.style.color = c;
        document.body.appendChild(temp);
        const computed = getComputedStyle(temp).color;
        document.body.removeChild(temp);

        let hex = '#000000';
        const match = computed.match(/\d+/g);
        if (match) {
          hex = `#${((1 << 24) + (+match[0] << 16) + (+match[1] << 8) + (+match[2])).toString(16).slice(1)}`;
        }

        // Update main view instead of just copying
        showPicked(hex);
        chrome.storage.sync.set({ lastPicked: hex });
      });
      paletteContainer.appendChild(sw);
    });
  }

  // --- Pick Color ---
  pickBtn.addEventListener('click', async () => {
    try {
      const pxBtn = pickBtn; // store reference
      // Visual feedback on button
      const originalText = pxBtn.querySelector('span').textContent;
      pxBtn.querySelector('span').textContent = 'Picking...';

      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) throw new Error('No active tab');

      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content-fallback.js'] });

      const res = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: async () => { if (window.__colorTools && window.__colorTools.pickColorInPage) return await window.__colorTools.pickColorInPage(); return { error: 'Picker unavailable' }; }
      });

      pxBtn.querySelector('span').textContent = originalText;

      const value = res?.[0]?.result;
      if (!value) throw new Error('No result');
      if (value.error) throw new Error(value.error);

      const hex = value.hex || '#000000';
      showPicked(hex);

      await chrome.storage.sync.set({ lastPicked: hex });
    } catch (err) {
      console.error(err);
      showToast('Pick failed: ' + err.message);
      pickBtn.querySelector('span').textContent = 'Pick a Color';
    }
  });

  function showPicked(hex) {
    pickedPreview.style.background = hex;
    pickedWrapper.classList.remove('hidden');

    hexEl.textContent = hex;
    const rgb = hexToRgb(hex);
    rgbEl.textContent = rgbObjToString(rgb);
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    hslEl.textContent = hslObjToString(hsl);

    renderPalette(generatePalette(hex));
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
  chrome.storage.sync.get('lastPicked', ({ lastPicked }) => {
    if (lastPicked) showPicked(lastPicked);
  });
});
