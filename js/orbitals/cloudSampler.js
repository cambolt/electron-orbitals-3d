(function (global) {
  'use strict';

  const OrbitalLab = (global.OrbitalLab = global.OrbitalLab || {});

  // 快速确定性伪随机数（保证每次切换轨道呈现稳定均衡的对称云分布）
  function createRng(seed) {
    let s = seed >>> 0 || 1337;
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * 多链 Metropolis-Hastings + 15% 全局跳跃概率采样器
   * 返回 Three.js 坐标系下的 positions、phases、densities Float32Array
   */
  function sampleCloudPoints(evalFn, options) {
    const opts = options || {};
    const count = opts.count || 20000;
    const minBound = opts.minBound || [-10, -10, -10];
    const maxBound = opts.maxBound || [10, 10, 10];
    const scale = opts.scale !== undefined ? opts.scale : 1;
    const isDensity = Boolean(opts.isDensity);
    const seedCenters = opts.centers || null; // 可选初始中心数组（如苯环 6 个碳原子）
    const chains = opts.chains || 16;
    const burnIn = opts.burnIn || 60;
    const rng = createRng(opts.seed || 20261226);

    const spanX = maxBound[0] - minBound[0];
    const spanY = maxBound[1] - minBound[1];
    const spanZ = maxBound[2] - minBound[2];
    const stepSize = Math.min(spanX, spanY, spanZ) * 0.14;

    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count); // +1 或 -1
    const densities = new Float32Array(count);

    // 高斯近似（Box-Muller 快速替代：3 均匀分布之和 - 1.5，均方根适中）
    const randStep = () => (rng() + rng() + rng() - 1.5) * stepSize;
    const randBox = () => [
      minBound[0] + rng() * spanX,
      minBound[1] + rng() * spanY,
      minBound[2] + rng() * spanZ
    ];

    const perChain = Math.ceil(count / chains);
    let maxDensity = 0;
    let outIdx = 0;

    for (let c = 0; c < chains && outIdx < count; c++) {
      let x, y, z;
      if (seedCenters && seedCenters.length > 0) {
        const center = seedCenters[c % seedCenters.length];
        x = center[0] + (rng() - 0.5) * 1.4;
        y = center[1] + (rng() - 0.5) * 1.4;
        z = center[2] + (rng() > 0.5 ? 0.65 : -0.65) + (rng() - 0.5) * 0.5;
      } else {
        // 用几步随机试探寻找高概率起始点
        x = 0; y = 0; z = 0;
        let bestP = -1;
        for (let k = 0; k < 24; k++) {
          const p = randBox();
          const v = evalFn(p[0], p[1], p[2]);
          const pr = isDensity ? Math.max(0, v) : v * v;
          if (pr > bestP) {
            bestP = pr;
            x = p[0]; y = p[1]; z = p[2];
          }
        }
      }

      let currVal = evalFn(x, y, z);
      let currProb = isDensity ? Math.max(0, currVal) : currVal * currVal;

      const totalSteps = burnIn + perChain;
      for (let s = 0; s < totalSteps && outIdx < count; s++) {
        // 15% 概率进行全局均匀跳跃，防止局部瓣或断层节面困住采样链
        let nx, ny, nz;
        if (rng() < 0.15) {
          if (seedCenters && seedCenters.length > 0 && rng() < 0.7) {
            const center = seedCenters[Math.floor(rng() * seedCenters.length)];
            nx = center[0] + (rng() - 0.5) * 2.2;
            ny = center[1] + (rng() - 0.5) * 2.2;
            nz = center[2] + (rng() - 0.5) * 2.8;
          } else {
            nx = minBound[0] + rng() * spanX;
            ny = minBound[1] + rng() * spanY;
            nz = minBound[2] + rng() * spanZ;
          }
        } else {
          nx = x + randStep();
          ny = y + randStep();
          nz = z + randStep();
        }

        // 边界回弹
        if (
          nx >= minBound[0] && nx <= maxBound[0] &&
          ny >= minBound[1] && ny <= maxBound[1] &&
          nz >= minBound[2] && nz <= maxBound[2]
        ) {
          const nVal = evalFn(nx, ny, nz);
          const nProb = isDensity ? Math.max(0, nVal) : nVal * nVal;

          if (currProb <= 1e-24 || nProb >= currProb || rng() < nProb / currProb) {
            x = nx; y = ny; z = nz;
            currVal = nVal;
            currProb = nProb;
          }
        }

        if (s >= burnIn && currProb > 1e-24) {
          const p3 = outIdx * 3;
          // 化学坐标 (x, y, z) -> Three.js (x, z, -y) * scale
          positions[p3] = x * scale;
          positions[p3 + 1] = z * scale;
          positions[p3 + 2] = -y * scale;
          phases[outIdx] = isDensity ? 1 : (currVal >= 0 ? 1 : -1);
          const dAmp = Math.sqrt(currProb);
          densities[outIdx] = dAmp;
          if (dAmp > maxDensity) maxDensity = dAmp;
          outIdx++;
        }
      }
    }

    // 归一化密度用于着色器亮度与点径映射
    const invMax = maxDensity > 1e-18 ? 1 / maxDensity : 1;
    for (let i = 0; i < outIdx; i++) {
      densities[i] = Math.min(1, Math.pow(densities[i] * invMax, 0.55));
    }

    return {
      positions: positions.subarray(0, outIdx * 3),
      phases: phases.subarray(0, outIdx),
      densities: densities.subarray(0, outIdx),
      count: outIdx
    };
  }

  OrbitalLab.CloudSampler = {
    sampleCloudPoints
  };
})(window);
