// Runs in the popup and, when picking, in the page.
(() => {
  // Saved here, not only in the popup: the popup may already be closed when a color is picked.
  async function recordPick(hex) {
    const { history } = await chrome.storage.sync.get({ history: [] });
    await chrome.storage.sync.set({
      lastPicked: hex,
      history: [hex, ...history.filter(h => h.toUpperCase() !== hex)].slice(0, 20)
    });
  }

  // Chromium's own eyedropper, for browser pages where nothing can be drawn.
  async function pickNative() {
    let hex;
    try {
      hex = (await new EyeDropper().open()).sRGBHex.toUpperCase();
    } catch (err) {
      return err.name === 'AbortError' ? { canceled: true } : { error: err.message };
    }
    await recordPick(hex);
    return { hex };
  }

  // Shows a frozen screenshot of the tab over the page and reads its pixels.
  async function pickFromScreenshot(dataUrl) {
    window.__colorTools.cancel?.();

    // Decoded by hand because the page's CSP can block data: images and fetches.
    const bytes = Uint8Array.from(atob(dataUrl.split(',')[1]), c => c.charCodeAt(0));
    const shot = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));

    const host = document.createElement('div');
    host.style.cssText = 'all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;cursor:crosshair!important';
    const root = host.attachShadow({ mode: 'closed' });
    const add = (tag, css) => {
      const el = document.createElement(tag);
      el.style.cssText = css;
      root.append(el);
      return el;
    };

    const canvas = add('canvas', 'position:absolute;inset:0;width:100%;height:100%');
    canvas.width = shot.width;
    canvas.height = shot.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(shot, 0, 0);

    const CELLS = 11, SIZE = 132, CELL = SIZE / CELLS, MID = (CELLS - 1) / 2;
    const loupe = add('canvas', `position:absolute;display:none;width:${SIZE}px;height:${SIZE}px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px #0006,0 4px 16px #0006;pointer-events:none`);
    loupe.width = loupe.height = SIZE;
    const lens = loupe.getContext('2d');
    const label = add('div', 'position:absolute;left:50%;top:16px;transform:translateX(-50%);padding:8px 14px;border-radius:8px;background:#111;color:#fff;font:600 13px/1.4 system-ui,sans-serif;pointer-events:none');
    label.setAttribute('role', 'status');
    label.textContent = 'Click to pick a color. Esc to cancel.';

    const pixelAt = e => {
      const box = canvas.getBoundingClientRect();
      const x = Math.min(shot.width - 1, Math.max(0, Math.floor((e.clientX - box.left) * shot.width / box.width)));
      const y = Math.min(shot.height - 1, Math.max(0, Math.floor((e.clientY - box.top) * shot.height / box.height)));
      const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
      return { x, y, hex: '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('').toUpperCase() };
    };

    const onMove = e => {
      const { x, y, hex } = pixelAt(e);
      lens.imageSmoothingEnabled = false;
      lens.fillStyle = '#888';
      lens.fillRect(0, 0, SIZE, SIZE);
      lens.drawImage(shot, x - MID, y - MID, CELLS, CELLS, 0, 0, SIZE, SIZE);
      lens.strokeStyle = '#000';
      lens.strokeRect(MID * CELL - 0.5, MID * CELL - 0.5, CELL + 1, CELL + 1);
      lens.strokeStyle = '#fff';
      lens.strokeRect(MID * CELL + 0.5, MID * CELL + 0.5, CELL - 1, CELL - 1);
      const gap = 18, full = SIZE + 6;
      loupe.style.left = (e.clientX + gap + full > innerWidth ? e.clientX - gap - full : e.clientX + gap) + 'px';
      loupe.style.top = (e.clientY + gap + full > innerHeight ? e.clientY - gap - full : e.clientY + gap) + 'px';
      loupe.style.display = 'block';
      label.textContent = hex;
    };

    // Keep the page from reacting to clicks and keys while picking.
    const swallow = e => { e.preventDefault(); e.stopImmediatePropagation(); };
    const blocked = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'wheel'];
    const close = () => {
      host.remove();
      shot.close();
      blocked.forEach(t => window.removeEventListener(t, swallow, true));
      window.removeEventListener('keydown', onKey, true);
      window.__colorTools.cancel = null;
    };
    const onKey = e => {
      swallow(e);
      if (e.key === 'Escape') close();
    };

    host.addEventListener('mousemove', onMove);
    host.addEventListener('click', async e => {
      swallow(e);
      const { hex } = pixelAt(e);
      // Start the copy before any other await, while the click still counts as a user gesture.
      const copied = navigator.clipboard
        ? navigator.clipboard.writeText(hex).then(() => true, () => false)
        : Promise.resolve(false);
      close();
      let message;
      try {
        await recordPick(hex);
        message = (await copied) ? `${hex} copied` : `${hex} saved. Open Pickxel to copy it.`;
      } catch (err) {
        message = `${hex} picked, but it could not be saved`;
      }
      canvas.remove();
      loupe.remove();
      label.textContent = message;
      host.style.setProperty('pointer-events', 'none', 'important');
      document.documentElement.append(host);
      setTimeout(() => host.remove(), 2500);
      chrome.runtime.sendMessage('picked').catch(() => {});
    });

    blocked.forEach(t => window.addEventListener(t, swallow, { capture: true, passive: false }));
    window.addEventListener('keydown', onKey, true);
    window.__colorTools.cancel = close;
    document.documentElement.append(host);
    window.focus();
  }

  window.__colorTools = {
    cancel: window.__colorTools?.cancel,
    recordPick, pickNative, pickFromScreenshot
  };
})();
