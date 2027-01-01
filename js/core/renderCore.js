(function (global) {
  'use strict';

  const ChemLab = (global.ChemLab = global.ChemLab || {});
  const OrbitalLab = (global.OrbitalLab = global.OrbitalLab || {});

  const COLOR_POS = 0x38bdf8;
  const COLOR_NEG = 0xf59e0b;
  const COLOR_PI = 0x2dd4bf;
  const COLOR_NODE = 0xf43f5e;

  // 常见元素 CPK 教学配色表
  const ELEMENT_COLORS = {
    H: { color: 0xe2e8f0, emissive: 0x475569, radius: 0.24 },
    C: { color: 0x334155, emissive: 0x0f172a, radius: 0.38 },
    N: { color: 0x3b82f6, emissive: 0x1e3a8a, radius: 0.38 },
    O: { color: 0xef4444, emissive: 0x7f1d1d, radius: 0.36 },
    Cl: { color: 0x22c55e, emissive: 0x14532d, radius: 0.44 },
    Br: { color: 0xb45309, emissive: 0x7c2d12, radius: 0.54 },
    F: { color: 0x86efac, emissive: 0x166534, radius: 0.32 },
    Al: { color: 0x94a3b8, emissive: 0x334155, radius: 0.38 },
    Na: { color: 0xa855f7, emissive: 0x581c87, radius: 0.40 },
    K: { color: 0xa855f7, emissive: 0x581c87, radius: 0.42 },
    P: { color: 0xf97316, emissive: 0x7c2d12, radius: 0.40 },
    Ca: { color: 0x84cc16, emissive: 0x365314, radius: 0.42 },
    Fe: { color: 0x64748b, emissive: 0x1e293b, radius: 0.36 },
    S: { color: 0xeab308, emissive: 0x713f12, radius: 0.44 },
    e: { color: 0xfde047, emissive: 0xf59e0b, radius: 0.14 }
  };

  function disposeObject3D(obj) {
    if (!obj) return;
    obj.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        } else {
          if (child.material.map) child.material.map.dispose();
          child.material.dispose();
        }
      }
    });
  }

  function createTextSprite(text, options) {
    const THREE = global.THREE;
    const opts = options || {};
    const fontSize = opts.fontSize || 34;
    const color = opts.color || '#e2e8f0';
    const bg = opts.bg || null;
    const scale = opts.scale || 0.46;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const font = `${opts.weight || 600} ${fontSize}px "Inter", "PingFang SC", "Microsoft YaHei UI", sans-serif`;
    ctx.font = font;
    const metrics = ctx.measureText(text);
    const padX = bg ? 16 : 8;
    const padY = bg ? 8 : 4;
    canvas.width = Math.ceil(metrics.width + padX * 2);
    canvas.height = Math.ceil(fontSize * 1.32 + padY * 2);

    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (bg) {
      ChemLab.ChartUtils.drawRoundRect(ctx, 1, 1, canvas.width - 2, canvas.height - 2, 10);
      ctx.fillStyle = bg;
      ctx.fill();
      if (opts.border) {
        ctx.strokeStyle = opts.border;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    ctx.fillStyle = color;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

    const texture = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: opts.depthTest !== undefined ? opts.depthTest : false,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(material);
    sprite.userData.label = String(text);
    const aspect = canvas.width / canvas.height;
    sprite.scale.set(scale * aspect, scale, 1);
    return sprite;
  }

  function createCloudMaterial(options) {
    const THREE = global.THREE;
    const opts = options || {};
    const posCol = new THREE.Color(opts.posColor !== undefined ? opts.posColor : COLOR_POS);
    const negCol = new THREE.Color(opts.negColor !== undefined ? opts.negColor : COLOR_NEG);

    return new THREE.ShaderMaterial({
      uniforms: {
        uPosColor: { value: posCol },
        uNegColor: { value: negCol },
        uOpacity: { value: opts.opacity !== undefined ? opts.opacity : 0.62 },
        uPointScale: { value: opts.pointScale !== undefined ? opts.pointScale : 0.86 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uClipEnabled: { value: opts.clipEnabled ? 1.0 : 0.0 },
        uClipOffset: { value: opts.clipOffset !== undefined ? opts.clipOffset : 6.0 },
        uClipNormal: { value: new THREE.Vector3(0, 0, -1) }
      },
      vertexShader: [
        'attribute float aPhase;',
        'attribute float aDensity;',
        'varying float vPhase;',
        'varying float vDensity;',
        'varying float vClipDist;',
        'uniform float uPointScale;',
        'uniform float uPixelRatio;',
        'uniform float uClipEnabled;',
        'uniform float uClipOffset;',
        'uniform vec3 uClipNormal;',
        'void main() {',
        '  vPhase = aPhase;',
        '  vDensity = aDensity;',
        '  vClipDist = dot(position, uClipNormal) + uClipOffset;',
        '  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);',
        '  float size = (2.1 + aDensity * 3.8) * uPointScale * uPixelRatio;',
        '  gl_PointSize = clamp(size * (16.0 / max(1.0, -mvPosition.z)), 1.5, 22.0);',
        '  gl_Position = projectionMatrix * mvPosition;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'varying float vPhase;',
        'varying float vDensity;',
        'varying float vClipDist;',
        'uniform vec3 uPosColor;',
        'uniform vec3 uNegColor;',
        'uniform float uOpacity;',
        'uniform float uClipEnabled;',
        'void main() {',
        '  if (uClipEnabled > 0.5 && vClipDist < 0.0) discard;',
        '  vec2 uv = gl_PointCoord - vec2(0.5);',
        '  float d2 = dot(uv, uv);',
        '  if (d2 > 0.25) discard;',
        opts.weightByDensity
          ? '  float alpha = exp(-d2 * 14.0) * vDensity * uOpacity;'
          : '  float alpha = exp(-d2 * 14.0) * (0.28 + 0.72 * vDensity) * uOpacity;',
        '  vec3 baseCol = vPhase >= 0.0 ? uPosColor : uNegColor;',
        '  vec3 col = mix(baseCol, vec3(0.95, 0.99, 1.0), smoothstep(0.55, 1.0, vDensity) * 0.32);',
        '  gl_FragColor = vec4(col, alpha);',
        '}'
      ].join('\n'),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
  }

  function createIsoMaterial(hexColor, opacity, clipPlanes) {
    const THREE = global.THREE;
    return new THREE.MeshPhysicalMaterial({
      color: hexColor,
      emissive: hexColor,
      emissiveIntensity: 0.16,
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
      transparent: true,
      opacity: opacity !== undefined ? opacity : 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      clippingPlanes: clipPlanes || []
    });
  }

  function buildCloudPoints(cloudData, material) {
    const THREE = global.THREE;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(cloudData.positions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(cloudData.phases, 1));
    geo.setAttribute('aDensity', new THREE.BufferAttribute(cloudData.densities, 1));
    geo.computeBoundingSphere();
    return new THREE.Points(geo, material);
  }

  function createAtomSphere(elementOrPos, radiusOrColor, colorOrEmissive, emissiveOpt) {
    const THREE = global.THREE;
    // 兼容两种调用: createAtomSphere(pos, radius, color, emissive) 与 createElementAtom(symbol, pos, scale)
    const mat = new THREE.MeshPhysicalMaterial({
      color: colorOrEmissive !== undefined ? colorOrEmissive : 0x38bdf8,
      emissive: emissiveOpt || 0x000000,
      emissiveIntensity: emissiveOpt ? 0.26 : 0,
      roughness: 0.22,
      metalness: 0.14,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radiusOrColor || 0.34, 24, 24), mat);
    if (elementOrPos && elementOrPos.isVector3) {
      mesh.position.copy(elementOrPos);
    } else if (Array.isArray(elementOrPos)) {
      mesh.position.set(elementOrPos[0], elementOrPos[1], elementOrPos[2]);
    }
    return mesh;
  }

  function createElementAtom(symbol, pos, scale, labelText) {
    const THREE = global.THREE;
    const spec = ELEMENT_COLORS[symbol] || ELEMENT_COLORS.C;
    const s = scale || 1.0;
    const g = new THREE.Group();
    const p = pos && pos.isVector3 ? pos : new THREE.Vector3(pos[0], pos[1], pos[2]);
    g.userData.element = symbol;
    const sphere = createAtomSphere(new THREE.Vector3(0, 0, 0), spec.radius * s, spec.color, spec.emissive);
    g.add(sphere);
    if (labelText) {
      const sp = createTextSprite(labelText, {
        fontSize: 30,
        color: symbol === 'H' ? '#0f172a' : '#f8fafc',
        weight: 700,
        scale: 0.34 * s
      });
      sp.position.set(0, 0, 0);
      g.add(sp);
    }
    g.position.copy(p);
    return g;
  }

  function createBondCylinder(pA, pB, radius, color, order) {
    const THREE = global.THREE;
    const a = pA.isVector3 ? pA : new THREE.Vector3(pA[0], pA[1], pA[2]);
    const b = pB.isVector3 ? pB : new THREE.Vector3(pB[0], pB[1], pB[2]);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 1e-4) return new THREE.Group();
    const unit = dir.clone().normalize();
    const bondOrder = order || 1;
    const col = color !== undefined ? color : 0x94a3b8;

    const makeRod = (offsetVec, rad, matCol, dashed) => {
      if (dashed) {
        const pts = [a.clone().add(offsetVec), b.clone().add(offsetVec)];
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const line = new THREE.Line(geo, new THREE.LineDashedMaterial({
          color: matCol,
          dashSize: 0.16,
          gapSize: 0.12,
          transparent: true,
          opacity: 0.85
        }));
        line.computeLineDistances();
        return line;
      }
      const geo = new THREE.CylinderGeometry(rad, rad, len, 14);
      const mat = new THREE.MeshStandardMaterial({ color: matCol, roughness: 0.32, metalness: 0.25 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(a).addScaledVector(dir, 0.5).add(offsetVec);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), unit);
      return mesh;
    };

    if (bondOrder === 'dashed') return makeRod(new THREE.Vector3(), radius, col, true);
    if (bondOrder === 1) return makeRod(new THREE.Vector3(), radius || 0.08, col, false);

    // 双键或叁键平行排列
    const g = new THREE.Group();
    const up = Math.abs(unit.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
    const perp = new THREE.Vector3().crossVectors(unit, up).normalize();
    const r = radius || 0.062;
    if (bondOrder === 2) {
      g.add(makeRod(perp.clone().multiplyScalar(0.11), r, col, false));
      g.add(makeRod(perp.clone().multiplyScalar(-0.11), r, col, false));
    } else {
      g.add(makeRod(new THREE.Vector3(), r, col, false));
      g.add(makeRod(perp.clone().multiplyScalar(0.16), r, col, false));
      g.add(makeRod(perp.clone().multiplyScalar(-0.16), r, col, false));
    }
    return g;
  }

  function createLonePairLobe(origin, dir, scale, color) {
    const THREE = global.THREE;
    const d = dir.clone().normalize();
    const pts = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const y = t * 1.15 * (scale || 1);
      const r = 0.42 * (scale || 1) * Math.sin(t * Math.PI) * Math.pow(t, 0.35);
      pts.push(new THREE.Vector2(Math.max(0.002, r), y));
    }
    const geo = new THREE.LatheGeometry(pts, 22);
    const mat = createIsoMaterial(color !== undefined ? color : 0xfbbf24, 0.36);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(origin);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);

    // 瓣内一对小电子点
    const g = new THREE.Group();
    g.add(mesh);
    const side = Math.abs(d.x) < 0.8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    const perp = new THREE.Vector3().crossVectors(d, side).normalize();
    const mid = origin.clone().addScaledVector(d, 0.78 * (scale || 1));
    [-1, 1].forEach((sgn) => {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.075 * (scale || 1), 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      dot.position.copy(mid).addScaledVector(perp, sgn * 0.14 * (scale || 1));
      g.add(dot);
    });
    return g;
  }

  function createAngleArc(dirA, dirB, radius, labelText, color) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const a = dirA.clone().normalize();
    const b = dirB.clone().normalize();
    const angle = Math.acos(Math.max(-1, Math.min(1, a.dot(b))));
    const ortho = new THREE.Vector3().crossVectors(a, b);
    if (ortho.lengthSq() < 1e-6) {
      ortho.set(0, 1, 0);
      if (Math.abs(a.dot(ortho)) > 0.9) ortho.set(0, 0, 1);
    }
    ortho.normalize();

    const segs = 28;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = (i / segs) * angle;
      pts.push(a.clone().applyAxisAngle(ortho, t).multiplyScalar(radius));
    }
    g.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: color || 0xfde047, transparent: true, opacity: 0.85 })
    ));

    if (labelText) {
      const midDir = a.clone().applyAxisAngle(ortho, angle * 0.5).multiplyScalar(radius + 0.42);
      const sprite = createTextSprite(labelText, {
        fontSize: 30,
        color: '#fef08a',
        bg: 'rgba(15, 23, 42, 0.74)',
        border: 'rgba(253, 224, 71, 0.35)',
        scale: 0.36
      });
      sprite.position.copy(midDir);
      g.add(sprite);
    }
    return g;
  }

  function buildNucleus(radius) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    g.add(new THREE.Mesh(
      new THREE.SphereGeometry(radius || 0.22, 24, 24),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xbae6fd,
        emissiveIntensity: 0.85,
        roughness: 0.2
      })
    ));
    g.add(new THREE.Mesh(
      new THREE.SphereGeometry((radius || 0.22) * 1.9, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.16, depthWrite: false })
    ));
    return g;
  }

  function buildAxesGroup(length) {
    const THREE = global.THREE;
    const group = new THREE.Group();
    const len = length || 5.3;

    const addAxis = (dir, color, label) => {
      const pts = [
        new THREE.Vector3(-dir[0] * len * 0.78, -dir[1] * len * 0.78, -dir[2] * len * 0.78),
        new THREE.Vector3(dir[0] * len, dir[1] * len, dir[2] * len)
      ];
      group.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.44 })
      ));
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.32, 12),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72 })
      );
      arrow.position.set(dir[0] * len, dir[1] * len, dir[2] * len);
      arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dir[0], dir[1], dir[2]));
      group.add(arrow);

      const sprite = createTextSprite(label, {
        fontSize: 38,
        color: '#' + new THREE.Color(color).getHexString(),
        scale: 0.62
      });
      sprite.position.set(dir[0] * (len + 0.58), dir[1] * (len + 0.58), dir[2] * (len + 0.58));
      group.add(sprite);
    };

    addAxis([1, 0, 0], 0xf87171, 'x');
    addAxis([0, 0, -1], 0x4ade80, 'y');
    addAxis([0, 1, 0], 0x60a5fa, 'z');
    return group;
  }

  /**
   * 透明实验室玻璃烧杯与可变色液面
   */
  function createGlassBeaker(radius, height) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const r = radius || 2.85;
    const h = height || 4.8;

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.14,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 48, 1, true), glassMat);
    wall.position.y = h / 2 - 2.3;
    g.add(wall);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.065, 14, 60),
      new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.62, roughness: 0.18 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = h - 2.3;
    g.add(rim);

    const bottom = new THREE.Mesh(
      new THREE.CircleGeometry(r, 48),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, transparent: true, opacity: 0.48, roughness: 0.2 })
    );
    bottom.rotation.x = -Math.PI / 2;
    bottom.position.y = -2.3;
    g.add(bottom);

    // 刻度线
    for (let i = 1; i <= 4; i++) {
      const ty = -2.3 + i * (h * 0.2);
      const tickPts = [];
      for (let k = -4; k <= 4; k++) {
        const ang = (k / 4) * 0.22;
        tickPts.push(new THREE.Vector3(Math.sin(ang) * (r + 0.02), ty, Math.cos(ang) * (r + 0.02)));
      }
      g.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(tickPts),
        new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.5 })
      ));
    }

    // 内部液柱（调用方动态调节 scale.y 与 color）
    const liquidMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.08,
      transparent: true,
      opacity: 0.24,
      roughness: 0.18,
      depthWrite: false
    });
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.06, r - 0.06, 1, 44), liquidMat);
    liquid.position.y = -2.28 + 1.0;
    g.add(liquid);

    const meniscus = new THREE.Mesh(
      new THREE.CircleGeometry(r - 0.06, 44),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })
    );
    meniscus.rotation.x = -Math.PI / 2;
    g.add(meniscus);

    g.userData.liquid = liquid;
    g.userData.meniscus = meniscus;
    g.userData.setLiquid = (levelHeight, hexColor, opacity) => {
      const hh = Math.max(0.4, Math.min(h - 0.35, levelHeight));
      liquid.scale.y = hh;
      liquid.position.y = -2.28 + hh / 2;
      meniscus.position.y = -2.28 + hh;
      liquidMat.color.setHex(hexColor);
      liquidMat.emissive.setHex(hexColor);
      if (opacity !== undefined) liquidMat.opacity = opacity;
      meniscus.material.color.setHex(hexColor);
    };
    g.userData.setLiquid(2.4, 0x38bdf8, 0.24);
    return g;
  }

  /**
   * 3D 发光二次贝塞尔弧线（电子转移轨迹）
   */
  function createCurvedTransferArc(fromVec, toVec, liftY, color) {
    const THREE = global.THREE;
    const mid = fromVec.clone().add(toVec).multiplyScalar(0.5);
    mid.y += liftY !== undefined ? liftY : 2.1;
    const curve = new THREE.QuadraticBezierCurve3(fromVec, mid, toVec);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 32, 0.045, 8, false),
      new THREE.MeshBasicMaterial({ color: color || 0xfde047, transparent: true, opacity: 0.72 })
    );
    const g = new THREE.Group();
    g.add(tube);
    g.userData.curve = curve;
    return g;
  }

  /**
   * 构建节点/节面几何辅助层（供专题 1 原子轨道使用）
   */
  function buildNodalSurfacesGroup(radialNodes, angularNodes, scale, boxRadius, clipPlanes) {
    const THREE = global.THREE;
    const group = new THREE.Group();
    const chemToThreeVec = (v) => new THREE.Vector3(v[0], v[2], -v[1]).normalize();

    (radialNodes || []).forEach((rNode) => {
      const r = rNode * scale;
      if (r < 0.15) return;
      group.add(new THREE.Mesh(
        new THREE.SphereGeometry(r, 32, 20),
        new THREE.MeshBasicMaterial({
          color: COLOR_NODE,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
          clippingPlanes: clipPlanes || []
        })
      ));
      group.add(new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.SphereGeometry(r, 18, 10)),
        new THREE.LineBasicMaterial({ color: COLOR_NODE, transparent: true, opacity: 0.42, clippingPlanes: clipPlanes || [] })
      ));
    });

    const planeRadius = boxRadius * scale * 0.92;
    (angularNodes || []).forEach((node) => {
      if (node.type === 'plane') {
        const nVec = chemToThreeVec(node.normal);
        const disc = new THREE.Mesh(
          new THREE.CircleGeometry(planeRadius, 48),
          new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false })
        );
        disc.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nVec);
        group.add(disc);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(planeRadius * 0.985, planeRadius, 64),
          new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.52, side: THREE.DoubleSide })
        );
        ring.quaternion.copy(disc.quaternion);
        group.add(ring);
      } else if (node.type === 'cone') {
        const axis = chemToThreeVec(node.axis);
        const height = planeRadius * 0.9;
        const radius = height * Math.tan(node.halfAngle);
        const mat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false });
        [1, -1].forEach((dir) => {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 40, 1, true), mat);
          cone.position.copy(axis).multiplyScalar(dir * height * 0.5);
          cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), axis.clone().multiplyScalar(dir));
          group.add(cone);
        });
      }
    });
    return group;
  }

  /**
   * 共享 3D 场景宿主
   */
  class SceneHost {
    constructor(canvas) {
      const THREE = global.THREE;
      this.THREE = THREE;
      this.canvas = canvas;

      this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.localClippingEnabled = true;
      if (THREE.SRGBColorSpace && 'outputColorSpace' in this.renderer) {
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      }
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;

      this.scene = new THREE.Scene();

      // 极低密度深空参考微星
      const bgPts = [];
      for (let i = 0; i < 160; i++) {
        const r = 22 + Math.random() * 18;
        const t = Math.random() * Math.PI * 2;
        const p = Math.acos(2 * Math.random() - 1);
        bgPts.push(r * Math.sin(p) * Math.cos(t), r * Math.cos(p), r * Math.sin(p) * Math.sin(t));
      }
      const bgGeo = new THREE.BufferGeometry();
      bgGeo.setAttribute('position', new THREE.Float32BufferAttribute(bgPts, 3));
      this.scene.add(new THREE.Points(bgGeo, new THREE.PointsMaterial({ color: 0x94a3b8, size: 0.08, transparent: true, opacity: 0.24, depthWrite: false })));

      this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
      this.controller = new ChemLab.OrbitController(this.camera, canvas);
      this.controller.onFrameRequested = () => this.requestFit();
      this.frameVector = new THREE.Vector3();
      this.viewTransform = new THREE.Matrix4();
      this.fitTicks = 0;

      this.scene.add(new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.92));
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
      keyLight.position.set(10, 14, 10);
      this.scene.add(keyLight);
      const fillLight = new THREE.DirectionalLight(0x7dd3fc, 0.56);
      fillLight.position.set(-12, 4, -8);
      this.scene.add(fillLight);
      const rimLight = new THREE.DirectionalLight(0xfcd34d, 0.32);
      rimLight.position.set(2, -10, -10);
      this.scene.add(rimLight);

      this.clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 10.0);
      this.clipActive = false;

      this.axesGroup = buildAxesGroup(5.2);
      this.scene.add(this.axesGroup);

      this.contentGroup = new THREE.Group();
      this.scene.add(this.contentGroup);

      this.cloudMaterials = [];
      this.isoMaterials = [];
      this.resize();
    }

    setClip(enabled, offset) {
      this.clipActive = Boolean(enabled);
      this.clipPlane.constant = enabled ? offset : 100.0;
      this.cloudMaterials.forEach((mat) => {
        if (mat.uniforms) {
          mat.uniforms.uClipEnabled.value = enabled ? 1.0 : 0.0;
          mat.uniforms.uClipOffset.value = offset;
        }
      });
      this.isoMaterials.forEach((mat) => {
        mat.clippingPlanes = enabled ? [this.clipPlane] : [];
        mat.needsUpdate = true;
      });
    }

    setAxesVisible(visible) {
      this.axesGroup.visible = Boolean(visible);
    }

    clearContent() {
      this.cloudMaterials = [];
      this.isoMaterials = [];
      while (this.contentGroup.children.length > 0) {
        const child = this.contentGroup.children[0];
        this.contentGroup.remove(child);
        disposeObject3D(child);
      }
    }

    registerCloudMaterial(mat) {
      if (this.clipActive && mat.uniforms) {
        mat.uniforms.uClipEnabled.value = 1.0;
        mat.uniforms.uClipOffset.value = this.clipPlane.constant;
      }
      this.cloudMaterials.push(mat);
      return mat;
    }

    registerIsoMaterial(mat) {
      mat.clippingPlanes = this.clipActive ? [this.clipPlane] : [];
      this.isoMaterials.push(mat);
      return mat;
    }

    resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const w = Math.max(1, parent.clientWidth);
      const h = Math.max(1, parent.clientHeight);
      if (this.width === w && this.height === h) return;
      this.width = w; this.height = h;
      this.renderer.setSize(w, h, false);
      this.requestFit();
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    requestFit() {
      this.fitTicks = 0;
      this.fitReady = false;
    }

    fitContent() {
      // Project camera-space bounds, including camera-facing text. Leave manual orbit/zoom alone.
      const ctrl = this.controller;
      if (ctrl.manualView) return;
      const camera = this.camera;
      const settling = Math.abs(ctrl.radius-ctrl.desiredRadius) > 0.025 ||
        Math.abs(ctrl.theta-ctrl.desiredTheta)+Math.abs(ctrl.phi-ctrl.desiredPhi) > 0.01;
      if (this.fitReady && !settling && ++this.fitTicks % 6 !== 0) return;
      camera.updateMatrixWorld();
      this.contentGroup.updateMatrixWorld(true);
      const v = this.frameVector, matrix = this.viewTransform;
      const tan = Math.tan(camera.fov*Math.PI/360);
      let limit = 0;
      const include = (x,y,z) => {
        if (z < -camera.near) limit = Math.max(limit, Math.abs(x)/(-z*camera.aspect),Math.abs(y)/-z);
      };
      const accountFor = obj => {
        if (!obj.geometry || obj.material?.visible === false) return;
        // The extreme tails of a random cloud should not determine the size of the isosurface.
        if (obj.isPoints && this.isoMaterials.length && obj.geometry.attributes.aDensity) return;
        matrix.multiplyMatrices(camera.matrixWorldInverse, obj.matrixWorld);
        if (obj.isSprite) {
          const e = matrix.elements;
          v.setFromMatrixScale(obj.matrixWorld);
          include(Math.abs(e[12])+v.x/2,Math.abs(e[13])+v.y/2,e[14]);
          return;
        }
        const geo=obj.geometry;
        if (!geo.attributes.position || !geo.attributes.position.count) return;
        if (!geo.boundingBox) geo.computeBoundingBox();
        const {min,max}=geo.boundingBox;
        if (!Number.isFinite(min.x)) return;
        for (let i=0;i<8;i++) {
          v.set(i&1?min.x:max.x,i&2?min.y:max.y,i&4?min.z:max.z).applyMatrix4(matrix);
          include(v.x,v.y,v.z);
        }
      };
      this.contentGroup.traverseVisible(accountFor);
      if (this.axesGroup.visible) {
        this.axesGroup.updateMatrixWorld(true);
        this.axesGroup.traverseVisible(accountFor);
      }
      if (limit <= 0 || !Number.isFinite(limit)) return;
      const wanted = Math.min(2.25,0.91*tan/limit);
      // After settling, expand the field for moving objects but avoid breathing with every frame.
      if (!this.fitReady || settling || wanted < camera.zoom) {
        camera.zoom=wanted;
        camera.updateProjectionMatrix();
      }
      this.fitReady=!settling;
    }

    renderFrame(dt) {
      this.controller.update(dt);
      this.fitContent();
      this.renderer.render(this.scene, this.camera);
    }
  }

  ChemLab.Colors = { COLOR_POS, COLOR_NEG, COLOR_PI, COLOR_NODE, ELEMENT_COLORS };
  ChemLab.RenderCore = {
    SceneHost,
    disposeObject3D,
    createTextSprite,
    createCloudMaterial,
    createIsoMaterial,
    buildCloudPoints,
    createAtomSphere,
    createElementAtom,
    // Three ligands at azimuth intervals of 120 degrees, with a shared bond angle.
    pyramidDrop(radius, degrees = 107) {
      const c = Math.cos(degrees * Math.PI / 180);
      return radius * Math.sqrt((c + 0.5) / (1 - c));
    },
    createBondCylinder,
    createLonePairLobe,
    createAngleArc,
    buildNucleus,
    createGlassBeaker,
    createCurvedTransferArc,
    buildNodalSurfacesGroup
  };

  // 向后兼容旧 OrbitalLab 引用（供专题 1 迁移文件无缝调用）
  OrbitalLab.Colors = ChemLab.Colors;
  OrbitalLab.RenderUtils = ChemLab.RenderCore;
})(window);
