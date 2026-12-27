(function (global) {
  'use strict';

  const OrbitalLab = (global.OrbitalLab = global.OrbitalLab || {});

  function setupHiDPICanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(200, canvas.clientWidth || 320);
    const h = Math.max(120, canvas.clientHeight || 168);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  /**
   * 1. 绘制氢原子径向分布函数 P(r) = r²|R(r)|² 与径向波函数 R(r)
   */
  function drawRadialChart(canvas, n, l) {
    if (!canvas) return;
    const MathLib = OrbitalLab.Math;
    const { ctx, w, h } = setupHiDPICanvas(canvas);

    const padL = 32;
    const padR = 14;
    const padT = 18;
    const padB = 26;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    const rMax = MathLib.getBoxRadius(n, l) * 1.05;
    const samples = 220;
    const rs = [];
    const ps = [];
    const rsWave = [];
    let maxP = 0;
    let maxAbsR = 0;

    for (let i = 0; i <= samples; i++) {
      const r = (i / samples) * rMax;
      const wave = MathLib.radialWavefunction(n, l, r);
      const prob = r * r * wave * wave;
      rs.push(r);
      ps.push(prob);
      rsWave.push(wave);
      if (prob > maxP) maxP = prob;
      if (Math.abs(wave) > maxAbsR) maxAbsR = Math.abs(wave);
    }
    maxP = maxP || 1;
    maxAbsR = maxAbsR || 1;

    // 背景网格线
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const y = padT + (ph * i) / 3;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
    }

    // 坐标轴
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + ph);
    ctx.lineTo(w - padR, padT + ph);
    ctx.stroke();

    // 填充径向概率曲线 P(r)
    const grad = ctx.createLinearGradient(0, padT, 0, padT + ph);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.46)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0.03)');

    ctx.beginPath();
    ctx.moveTo(padL, padT + ph);
    for (let i = 0; i <= samples; i++) {
      const x = padL + (rs[i] / rMax) * pw;
      const y = padT + ph - (ps[i] / maxP) * (ph * 0.9);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w - padR, padT + ph);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // P(r) 主曲线
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const x = padL + (rs[i] / rMax) * pw;
      const y = padT + ph - (ps[i] / maxP) * (ph * 0.9);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 标记径向节面 r_node
    const nodes = MathLib.findRadialNodes(n, l);
    nodes.forEach((rn) => {
      const x = padL + (rn / rMax) * pw;
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, padT + 4);
      ctx.lineTo(x, padT + ph);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(x, padT + ph, 3.8, 0, Math.PI * 2);
      ctx.fill();
    });

    // 叠加细虚线 R(r)（居中零线在中部偏下）
    const zeroY = padT + ph * 0.72;
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const x = padL + (rs[i] / rMax) * pw;
      const y = zeroY - (rsWave[i] / maxAbsR) * (ph * 0.24);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.78)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 刻度文字（最右端留出空间给单位 r / a₀，避免重叠）
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'center';
    const ticks = 4;
    for (let i = 0; i < ticks; i++) {
      const val = (rMax * i) / ticks;
      const x = padL + (pw * i) / ticks;
      ctx.fillText(val.toFixed(0), x, h - 8);
    }
    ctx.textAlign = 'right';
    ctx.fillText('r / a₀', w - padR, h - 8);

    // 图例（直接绘制短线与圆点，避免字符破折号）
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padL + 6, padT + 7);
    ctx.lineTo(padL + 18, padT + 7);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('r²|R|²', padL + 22, padT + 10);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.moveTo(padL + 68, padT + 7);
    ctx.lineTo(padL + 82, padT + 7);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f59e0b';
    ctx.fillText('R(r)', padL + 86, padT + 10);

    if (nodes.length > 0) {
      ctx.fillStyle = '#fb7185';
      ctx.fillText(`● 节面 ×${nodes.length}`, padL + 122, padT + 10);
    }
  }

  /**
   * 2. 绘制杂化轨道能级演化图（基态 -> 激发态 -> 杂化态）
   */
  function drawHybridEnergyChart(canvas, hybridType, morphT) {
    if (!canvas) return;
    const def = OrbitalLab.Math.HYBRID_DEFS[hybridType] || OrbitalLab.Math.HYBRID_DEFS.sp3;
    const { ctx, w, h } = setupHiDPICanvas(canvas);

    if (def.dPercent !== '0%') {
      // VSEPR geometry alone does not establish promotion into main-group d orbitals.
      const vectors = def.directions, n = vectors.length;
      const names = n === 5 ? ['赤道1','赤道2','赤道3','轴1','轴2'] : ['+x','−x','+y','−y','+z','−z'];
      const cw = w / (n+1), ch = h / (n+1);
      ctx.save();
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      vectors.forEach((u,i) => {
        ctx.fillStyle = '#a7cdeb';
        ctx.fillText(names[i],cw*.5,ch*(i+1.5),cw-2);
        ctx.fillText(names[i],cw*(i+1.5),ch*.5,cw-2);
        vectors.forEach((v,j) => {
          const dot = u.reduce((r,c,k)=>r+c*v[k],0);
          const angle = Math.round(Math.acos(Math.max(-1,Math.min(1,dot)))*180/Math.PI);
          ctx.fillStyle = i===j ? '#6c8398' : angle===180 ? '#ffc574' : '#80efdb';
          ctx.fillText(i===j ? '·' : angle+'°',cw*(j+1.5),ch*(i+1.5),cw-2);
        });
      });
      ctx.restore();
      return;
    }

    const padT = 18;
    const padB = 26;
    const ph = h - padT - padB;
    const cols = [
      { key: 'ground', title: '基态', x: w * 0.17 },
      { key: 'excited', title: '激发', x: w * 0.48 },
      { key: 'hybrid', title: '杂化后', x: w * 0.80 }
    ];

    const yFromE = (e) => padT + ph * (1 - e);

    // 能量轴
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(18, padT + ph);
    ctx.lineTo(18, padT + 4);
    ctx.lineTo(14, padT + 10);
    ctx.moveTo(18, padT + 4);
    ctx.lineTo(22, padT + 10);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('E', 18, padT - 4);

    const drawBoxes = (cx, y, count, spins, highlightColor, dimmed) => {
      const boxW = count >= 5 ? 11 : 14;
      const gap = 3;
      const totalW = count * boxW + (count - 1) * gap;
      const sx = cx - totalW / 2;

      for (let i = 0; i < count; i++) {
        const bx = sx + i * (boxW + gap);
        ctx.strokeStyle = dimmed ? 'rgba(148, 163, 184, 0.4)' : highlightColor;
        ctx.lineWidth = dimmed ? 1 : 1.6;
        ctx.beginPath();
        ctx.moveTo(bx, y);
        ctx.lineTo(bx + boxW, y);
        ctx.stroke();

        const sp = Array.isArray(spins) ? (spins[i] || 0) : spins;
        ctx.fillStyle = dimmed ? '#94a3b8' : '#e2e8f0';
        ctx.font = '12px "Georgia", serif';
        ctx.textAlign = 'center';
        if (sp === 2) ctx.fillText('⇅', bx + boxW / 2, y - 3);
        else if (sp === 1) ctx.fillText('↑', bx + boxW / 2, y - 3);
      }
    };

    const drawLevelGroup = (colX, items, isHybridCol) => {
      items.forEach((item) => {
        const y = yFromE(item.e);
        const count = item.count || (Array.isArray(item.spin) ? item.spin.length : 1);
        const col = item.unhybrid ? '#94a3b8' : (isHybridCol ? '#2dd4bf' : '#38bdf8');
        const dimmed = isHybridCol ? morphT < 0.25 : morphT > 0.75;
        drawBoxes(colX, y, count, item.spin, col, dimmed);
        ctx.fillStyle = dimmed ? 'rgba(148,163,184,0.58)' : '#cbd5e1';
        ctx.font = '11px "Inter", "Microsoft YaHei UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(item.label, colX, y + 13);
      });
    };

    // 绘制连接箭头
    ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('→', (cols[0].x + cols[1].x) / 2, padT + ph * 0.52);
    ctx.fillText('→', (cols[1].x + cols[2].x) / 2, padT + ph * 0.52);

    drawLevelGroup(cols[0].x, def.energyLevels.ground, false);
    drawLevelGroup(cols[1].x, def.energyLevels.excited, false);
    drawLevelGroup(cols[2].x, def.energyLevels.hybrid, true);

    cols.forEach((c) => {
      const active = (c.key === 'ground' && morphT < 0.3) ||
                     (c.key === 'excited' && morphT >= 0.3 && morphT < 0.75) ||
                     (c.key === 'hybrid' && morphT >= 0.75);
      ctx.fillStyle = active ? '#f8fafc' : '#94a3b8';
      ctx.font = `${active ? '600' : '400'} 12px "Inter", "Microsoft YaHei UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(c.title, c.x, h - 6);
    });
  }

  /**
   * 3. 绘制苯环休克尔 π 分子轨道能级图（返回可点击热区 hitRegions 以便点击切换 3D 轨道）
   */
  function drawBenzeneHuckelChart(canvas, selectedKey) {
    if (!canvas) return [];
    const { ctx, w, h } = setupHiDPICanvas(canvas);

    const cx = w * 0.53;
    const rows = [
      { energy: 'α − 2β', y: 26, items: [{ key: 'psi6', label: 'ψ₆*', e: 0 }] },
      { energy: 'α − β', y: 64, items: [{ key: 'psi4', label: 'ψ₄*', e: 0 }, { key: 'psi5', label: 'ψ₅*', e: 0 }] },
      { energy: 'α + β', y: 114, items: [{ key: 'psi2', label: 'ψ₂', e: 2 }, { key: 'psi3', label: 'ψ₃', e: 2 }] },
      { energy: 'α + 2β', y: 152, items: [{ key: 'psi1', label: 'ψ₁', e: 2 }] }
    ];

    // α 非键基准虚线
    const alphaY = 93;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(46, alphaY);
    ctx.lineTo(w - 14, alphaY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px "Georgia", serif';
    ctx.textAlign = 'left';
    ctx.fillText('α (非键)', w - 58, alphaY - 4);

    const hitRegions = [];
    rows.forEach((row) => {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px "Georgia", serif';
      ctx.textAlign = 'right';
      ctx.fillText(row.energy, 52, row.y + 4);

      const barW = 46;
      const gap = 22;
      const startX = row.items.length === 1 ? cx - barW / 2 : cx - barW - gap / 2;

      row.items.forEach((item, idx) => {
        const bx = startX + idx * (barW + gap);
        const isSel = selectedKey === item.key;
        const isBonding = item.e > 0;
        const stroke = isSel
          ? '#fde047'
          : (isBonding ? '#38bdf8' : 'rgba(245, 158, 11, 0.65)');

        if (isSel) {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
          ctx.fillRect(bx - 6, row.y - 16, barW + 12, 30);
        }

        ctx.strokeStyle = stroke;
        ctx.lineWidth = isSel ? 2.6 : 1.8;
        ctx.beginPath();
        ctx.moveTo(bx, row.y);
        ctx.lineTo(bx + barW, row.y);
        ctx.stroke();

        // 电子自旋箭头
        if (item.e === 2) {
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '13px "Georgia", serif';
          ctx.textAlign = 'center';
          ctx.fillText('⇅', bx + barW / 2, row.y - 3);
        }

        ctx.fillStyle = isSel ? '#fde047' : '#cbd5e1';
        ctx.font = `${isSel ? '600' : '400'} 11px "Inter", "Microsoft YaHei UI", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(item.label, bx + barW / 2, row.y + 13);

        hitRegions.push({ key: item.key, x: bx - 8, y: row.y - 18, w: barW + 16, h: 34 });
      });
    });

    return hitRegions;
  }

  OrbitalLab.Charts = {
    drawRadialChart,
    drawHybridEnergyChart,
    drawBenzeneHuckelChart
  };
})(window);
