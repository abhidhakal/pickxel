// content-fallback.js
async function pickColorInPage() {
  // Preferred API: EyeDropper
  if (window.EyeDropper) {
    try {
      const e = new EyeDropper();
      const result = await e.open();
      // EyeDropper does not provide coordinates
      return { hex: result.sRGBHex, source: 'eyedropper', x: null, y: null };
    } catch (err) {
      return { error: err.message || 'Picker canceled' };
    }
  }

  // Fallback: sample color by clicking
  return new Promise((resolve) => {
    function onClick(e) {
      e.preventDefault();
      e.stopPropagation();
      document.removeEventListener('click', onClick, true);

      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el) return resolve({ error: 'No element' });

      const style = window.getComputedStyle(el);
      const bg = style.backgroundColor || style.color || '';
      const hex = rgbToHexFromCss(bg) || bg;

      resolve({
        hex,
        source: 'computed',
        css: bg,
        x: e.clientX,
        y: e.clientY
      });
    }

    document.addEventListener('click', onClick, true);
    alert(
      'Click anywhere on the page to sample a color.\n' +
      'If nothing happens, EyeDropper is unavailable or the page prevents it.'
    );
  });

  function rgbToHexFromCss(css) {
    if (!css) return null;
    const m = css.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!m) return null;
    const r = parseInt(m[1]).toString(16).padStart(2, '0');
    const g = parseInt(m[2]).toString(16).padStart(2, '0');
    const b = parseInt(m[3]).toString(16).padStart(2, '0');
    return `#${r}${g}${b}`;
  }
}

window.__colorTools = { pickColorInPage };
