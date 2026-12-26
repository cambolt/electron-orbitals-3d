(function (global) {
  'use strict';

  const ChemLab = (global.ChemLab = global.ChemLab || {});

  function setupHiDPICanvas(canvas, fallbackW, fallbackH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(200, canvas.clientWidth || fallbackW || 320);
    const h = Math.max(120, canvas.clientHeight || fallbackH || 176);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function drawRoundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function drawArrowHead(ctx, x, y, angle, size, color) {
    const s = size || 6;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-s * 1.4, -s * 0.68);
    ctx.lineTo(-s * 1.4, s * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ChemLab.ChartUtils = {
    setupHiDPICanvas,
    drawRoundRect,
    drawArrowHead
  };
})(window);
