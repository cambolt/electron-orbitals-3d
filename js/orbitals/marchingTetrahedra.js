(function (global) {
  'use strict';

  const OrbitalLab = (global.OrbitalLab = global.OrbitalLab || {});

  // 立方体 6-四面体剖分（沿主对角线 0-7 切分，无歧义、无缝闭合）
  const TETRAHEDRA = [
    [0, 5, 1, 6],
    [0, 1, 2, 6],
    [0, 2, 3, 6],
    [0, 3, 7, 6],
    [0, 7, 4, 6],
    [0, 4, 5, 6]
  ];

  // 立方体 8 顶点相对偏移
  const CORNER_OFFSETS = [
    [0, 0, 0], // 0
    [1, 0, 0], // 1
    [1, 1, 0], // 2
    [0, 1, 0], // 3
    [0, 0, 1], // 4
    [1, 0, 1], // 5
    [1, 1, 1], // 6
    [0, 1, 1]  // 7
  ];

  /**
   * 采样规则 3D 标量网格
   */
  function sampleFieldGrid(evalFn, minBound, maxBound, res) {
    const N = res;
    const data = new Float32Array(N * N * N);
    const sx = (maxBound[0] - minBound[0]) / (N - 1);
    const sy = (maxBound[1] - minBound[1]) / (N - 1);
    const sz = (maxBound[2] - minBound[2]) / (N - 1);

    let idx = 0;
    for (let k = 0; k < N; k++) {
      const z = minBound[2] + k * sz;
      for (let j = 0; j < N; j++) {
        const y = minBound[1] + j * sy;
        for (let i = 0; i < N; i++) {
          const x = minBound[0] + i * sx;
          data[idx++] = evalFn(x, y, z);
        }
      }
    }
    return { data, N, minBound, maxBound, sx, sy, sz };
  }

  /**
   * 根据目标累积概率分数（如 0.88）精确计算等值面阈值
   * isDensity = true 表示网格值为 rho >= 0（如总 π 电子密度）；
   * isDensity = false 表示网格值为波函数 psi（可能正负），按 |psi|^2 积分。
   */
  function computeProbabilityIsoValue(grid, targetFraction, isDensity) {
    const data = grid.data;
    const len = data.length;
    const probs = new Float32Array(len);
    let total = 0;
    let maxAbs = 0;

    for (let i = 0; i < len; i++) {
      const v = data[i];
      const av = Math.abs(v);
      if (av > maxAbs) maxAbs = av;
      const p = isDensity ? (v > 0 ? v : 0) : v * v;
      probs[i] = p;
      total += p;
    }

    if (total <= 1e-24 || maxAbs <= 1e-24) {
      return isDensity ? 0.1 : 0.01;
    }

    // 使用高分辨率直方图 O(N) 加速分位数阈值查找
    const BINS = 2048;
    const maxP = isDensity ? maxAbs : maxAbs * maxAbs;
    const binSum = new Float64Array(BINS);
    const invMaxP = (BINS - 1) / maxP;

    for (let i = 0; i < len; i++) {
      const p = probs[i];
      if (p <= 0) continue;
      // 对数压缩低密度区间以提高尾部分辨率
      const b = Math.min(BINS - 1, Math.floor(Math.sqrt(p * invMaxP / (BINS - 1)) * (BINS - 1)));
      binSum[b] += p;
    }

    const goal = total * Math.max(0.15, Math.min(0.985, targetFraction));
    let acc = 0;
    let chosenBin = 0;
    for (let b = BINS - 1; b >= 0; b--) {
      acc += binSum[b];
      if (acc >= goal) {
        chosenBin = b;
        break;
      }
    }

    const ratio = (chosenBin + 0.5) / (BINS - 1);
    const pThresh = ratio * ratio * maxP;
    return isDensity ? Math.max(maxAbs * 0.02, pThresh) : Math.max(maxAbs * 0.04, Math.sqrt(pThresh));
  }

  /**
   * 中心差分法计算网格梯度并插值为平滑外法线
   */
  function sampleGradient(grid, chemX, chemY, chemZ) {
    const { data, N, minBound, sx, sy, sz } = grid;
    const fx = (chemX - minBound[0]) / sx;
    const fy = (chemY - minBound[1]) / sy;
    const fz = (chemZ - minBound[2]) / sz;

    const ix = Math.max(1, Math.min(N - 2, Math.round(fx)));
    const iy = Math.max(1, Math.min(N - 2, Math.round(fy)));
    const iz = Math.max(1, Math.min(N - 2, Math.round(fz)));
    const strideY = N;
    const strideZ = N * N;
    const base = ix + iy * strideY + iz * strideZ;

    // 指向标量减小方向（等值面外侧）
    const gx = data[base - 1] - data[base + 1];
    const gy = data[base - strideY] - data[base + strideY];
    const gz = data[base - strideZ] - data[base + strideZ];
    const len = Math.hypot(gx, gy, gz) || 1;
    return [gx / len, gy / len, gz / len];
  }

  function interpVertex(pA, pB, vA, vB, iso) {
    const denom = vB - vA;
    const t = Math.abs(denom) < 1e-12 ? 0.5 : Math.max(0, Math.min(1, (iso - vA) / denom));
    return [
      pA[0] + t * (pB[0] - pA[0]),
      pA[1] + t * (pB[1] - pA[1]),
      pA[2] + t * (pB[2] - pA[2])
    ];
  }

  /**
   * 单个标量等值面提取（自动转换化学坐标 -> Three.js 坐标并按 scale 缩放）
   */
  function extractSingleIsoMesh(grid, isoLevel, scale, invertSign) {
    const { data, N, minBound, sx, sy, sz } = grid;
    const strideY = N;
    const strideZ = N * N;
    const positions = [];
    const normals = [];
    const sign = invertSign ? -1 : 1;

    const pushTriangle = (a, b, c) => {
      const na = sampleGradient(grid, a[0], a[1], a[2]);
      const nb = sampleGradient(grid, b[0], b[1], b[2]);
      const nc = sampleGradient(grid, c[0], c[1], c[2]);

      const nax = na[0] * sign, nay = na[1] * sign, naz = na[2] * sign;
      const nbx = nb[0] * sign, nby = nb[1] * sign, nbz = nb[2] * sign;
      const ncx = nc[0] * sign, ncy = nc[1] * sign, ncz = nc[2] * sign;

      // 在化学坐标中验证绕序与平均法线一致
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const fx = uy * vz - uz * vy;
      const fy = uz * vx - ux * vz;
      const fz = ux * vy - uy * vx;
      const avgNx = nax + nbx + ncx;
      const avgNy = nay + nby + ncy;
      const avgNz = naz + nbz + ncz;
      const flip = fx * avgNx + fy * avgNy + fz * avgNz < 0;

      // 转换至 Three.js 坐标 (x, z, -y) * scale
      const verts = flip ? [a, c, b] : [a, b, c];
      const norms = flip
        ? [[nax, naz, -nay], [ncx, ncz, -ncy], [nbx, nbz, -nby]]
        : [[nax, naz, -nay], [nbx, nbz, -nby], [ncx, ncz, -ncy]];

      for (let t = 0; t < 3; t++) {
        positions.push(verts[t][0] * scale, verts[t][2] * scale, -verts[t][1] * scale);
        normals.push(norms[t][0], norms[t][1], norms[t][2]);
      }
    };

    const pCorners = new Array(8);
    const vCorners = new Float32Array(8);

    for (let k = 0; k < N - 1; k++) {
      const z0 = minBound[2] + k * sz;
      for (let j = 0; j < N - 1; j++) {
        const y0 = minBound[1] + j * sy;
        for (let i = 0; i < N - 1; i++) {
          const base = i + j * strideY + k * strideZ;
          // 快速剪枝：若 8 角点全小于或全大于阈值则跳过
          let minV = Infinity;
          let maxV = -Infinity;
          for (let c = 0; c < 8; c++) {
            const off = CORNER_OFFSETS[c];
            const val = data[base + off[0] + off[1] * strideY + off[2] * strideZ] * sign;
            vCorners[c] = val;
            if (val < minV) minV = val;
            if (val > maxV) maxV = val;
          }
          if (maxV < isoLevel || minV > isoLevel) continue;

          const x0 = minBound[0] + i * sx;
          for (let c = 0; c < 8; c++) {
            const off = CORNER_OFFSETS[c];
            pCorners[c] = [x0 + off[0] * sx, y0 + off[1] * sy, z0 + off[2] * sz];
          }

          for (let t = 0; t < 6; t++) {
            const tet = TETRAHEDRA[t];
            const inside = [];
            const outside = [];
            for (let m = 0; m < 4; m++) {
              const ci = tet[m];
              if (vCorners[ci] >= isoLevel) inside.push(ci);
              else outside.push(ci);
            }

            if (inside.length === 0 || inside.length === 4) continue;

            if (inside.length === 1) {
              const a = inside[0];
              const b = outside[0], c = outside[1], d = outside[2];
              const p1 = interpVertex(pCorners[a], pCorners[b], vCorners[a], vCorners[b], isoLevel);
              const p2 = interpVertex(pCorners[a], pCorners[c], vCorners[a], vCorners[c], isoLevel);
              const p3 = interpVertex(pCorners[a], pCorners[d], vCorners[a], vCorners[d], isoLevel);
              pushTriangle(p1, p2, p3);
            } else if (inside.length === 3) {
              const a = outside[0];
              const b = inside[0], c = inside[1], d = inside[2];
              const p1 = interpVertex(pCorners[a], pCorners[b], vCorners[a], vCorners[b], isoLevel);
              const p2 = interpVertex(pCorners[a], pCorners[c], vCorners[a], vCorners[c], isoLevel);
              const p3 = interpVertex(pCorners[a], pCorners[d], vCorners[a], vCorners[d], isoLevel);
              pushTriangle(p1, p3, p2);
            } else {
              // 2 inside, 2 outside -> 2 triangles
              const a = inside[0], b = inside[1];
              const c = outside[0], d = outside[1];
              const ac = interpVertex(pCorners[a], pCorners[c], vCorners[a], vCorners[c], isoLevel);
              const ad = interpVertex(pCorners[a], pCorners[d], vCorners[a], vCorners[d], isoLevel);
              const bc = interpVertex(pCorners[b], pCorners[c], vCorners[b], vCorners[c], isoLevel);
              const bd = interpVertex(pCorners[b], pCorners[d], vCorners[b], vCorners[d], isoLevel);
              pushTriangle(ac, ad, bc);
              pushTriangle(bc, ad, bd);
            }
          }
        }
      }
    }

    const geometry = new global.THREE.BufferGeometry();
    geometry.setAttribute('position', new global.THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new global.THREE.Float32BufferAttribute(normals, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }

  /**
   * 一次性构建正相位（+iso）与负相位（-iso）等值面几何体
   */
  function buildPhaseIsosurfaces(grid, options) {
    const opts = options || {};
    const fraction = opts.probabilityFraction !== undefined ? opts.probabilityFraction : 0.88;
    const isDensity = Boolean(opts.isDensity);
    const scale = opts.scale !== undefined ? opts.scale : 1;
    const isoLevel = opts.isoLevel !== undefined
      ? opts.isoLevel
      : computeProbabilityIsoValue(grid, fraction, isDensity);

    const posGeometry = extractSingleIsoMesh(grid, isoLevel, scale, false);
    const negGeometry = isDensity ? null : extractSingleIsoMesh(grid, isoLevel, scale, true);

    return { posGeometry, negGeometry, isoLevel };
  }

  OrbitalLab.IsoSurface = {
    sampleFieldGrid,
    computeProbabilityIsoValue,
    extractSingleIsoMesh,
    buildPhaseIsosurfaces
  };
})(window);
