(function (lab, T) {
  'use strict';
  const core = lab.RenderUtils;
  const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const blue = 0x47bfff, mint = 0x33e0c2, gold = 0xffbd51;
  function ramp(t, start, end) {
    const s = Math.max(0, Math.min(1, (t - start) / (end - start)));
    return s * s * (3 - 2 * s);
  }

  // Fixed samples keep a paused frame reproducible when the timeline is reversed.
  function sampler(seed) {
    return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) + 0.5) / 4294967296;
  }
  function label(parent, text, x, y, color = '#e6f6ff') {
    const s = core.createTextSprite(text, { scale: 0.59, fontSize: 38, color,
      bg: 'rgba(10,28,50,0.87)', border: 'rgba(175,220,255,0.30)' });
    s.position.set(x, y, 0);
    s.renderOrder = 5;
    parent.add(s);
    return s;
  }
  function atom(parent, symbol, x, size) {
    const a = core.createElementAtom(symbol, [x, 0, 0], size);
    parent.add(a);
    return a;
  }
  // Schematic valence density for the multi-electron scenes only.
  function cloud(parent, count, color, width, seed) {
    const rand = sampler(seed), positions = new Float32Array(count * 3);
    const phases = new Float32Array(count).fill(1), densities = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const z = 2 * rand() - 1, angle = 2 * Math.PI * rand();
      const r = Math.sqrt(-Math.log(1 - 0.998 * rand())) * 0.43;
      const d = r * Math.sqrt(1 - z * z);
      positions.set([width[0] * d * Math.cos(angle), width[1] * d * Math.sin(angle), width[2] * r * z], i * 3);
      densities[i] = 0.48 - 0.28 * r;
    }
    const points = core.buildCloudPoints({positions, phases, densities},
      core.createCloudMaterial({posColor: color, opacity: 0.65, pointScale: 0.7}));
    parent.add(points);
    return points;
  }

  function hydrogen(group, host) {
    // Importance sample |1s_A|² + |1s_B|². For the doubly occupied bonding MO
    // reweight by (A+B)² / ((A²+B²)(1+S)), S = exp(-R)(1+R+R²/3), R in a0.
    const n = 32000, rand = sampler(73), pos = new Float32Array(n * 3), side = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const r = -0.5 * Math.log(rand() * rand() * rand());
      const c = 2 * rand() - 1, a = 2 * Math.PI * rand(), d = r * Math.sqrt(1 - c * c);
      pos.set([r * c, d * Math.cos(a), d * Math.sin(a)], i * 3);
      side[i] = i % 2 ? 1 : -1;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('sideSign', new T.BufferAttribute(side, 1));
    // Frame the main density at a constant magnification, ignoring rare far tails.
    geo.computeBoundingBox();
    geo.boundingBox.min.set(-5.7, -3.25, -1);
    geo.boundingBox.max.set(5.7, 3.25, 1);
    const uniforms = {sep: {value: 6.6}, overlap: {value: 0}, reference: {value: 0},
      ratio: {value: host.renderer.getPixelRatio()}};
    const mat = new T.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `
        attribute float sideSign;
        uniform float sep, overlap, reference, ratio;
        varying vec4 tint;
        void main(){
          vec3 delta = vec3(sideSign*sep,0.,0.);
          float a = exp(-length(position)), b = exp(-length(position+delta));
          float w = (a+b)*(a+b)/((a*a+b*b)*(1.+overlap));
          float extra = smoothstep(1.,1.14,w)*(1.-reference);
          tint = vec4(mix(vec3(.12,.58,1.),vec3(.04,1.,.73),extra),mix(w,1.,reference));
          vec4 mv = modelViewMatrix * vec4(position + .5*delta,1.);
          gl_PointSize = clamp(2.55*ratio*14./max(1.,-mv.z),1.3,12.);
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: `
        varying vec4 tint;
        void main(){
          vec2 d=gl_PointCoord-.5;
          if(dot(d,d)>.25) discard;
          gl_FragColor=vec4(tint.rgb,.38*tint.a*exp(-14.*dot(d,d)));
        }`
    });
    const points = new T.Points(geo, mat);
    points.frustumCulled = false;
    group.add(points);
    const nuclei = [-1, 1].map(sign => {
      const h = atom(group, 'H', 0, 0.82);
      label(h, 'H', 0, -1.75);
      const spin = label(group, sign < 0 ? '↑' : '↓', 0, 1.85, '#76ffe0');
      return {h, sign, spin};
    });
    const envelope = lab.Overlap.envelope(group, true);
    const pair = label(group, 'σ1s  ↑↓', 0, 1.85, '#76ffe0');
    return (t, reference, layers) => {
      const R = 6.6 - (6.6 - 1.4011) * ramp(t, 0.08, 0.88);
      nuclei.forEach(({h, sign, spin}) => {
        h.position.x = sign * R / 2;
        spin.position.x = h.position.x * (1 - 0.64 * ramp(t, 0.32, 0.63));
        spin.visible = !reference && t < 0.63;
      });
      uniforms.ratio.value = host.renderer.getPixelRatio() * Math.min(1, Math.max(0.63, host.width / 680));
      uniforms.sep.value = R;
      uniforms.overlap.value = Math.exp(-R) * (1 + R + R * R / 3);
      uniforms.reference.value = reference ? 1 : 0;
      points.visible = layers.cloud;
      const S = uniforms.overlap.value;
      envelope(layers.surface, R + ':' + reference, (x, y, z) => {
        const a = Math.exp(-Math.hypot(x - R/2, y, z)), b = Math.exp(-Math.hypot(x + R/2, y, z));
        return reference ? a*a + b*b : (a+b)*(a+b)/(1+S);
      });
      pair.visible = !reference && t >= 0.63;
      return '核间距 ' + Math.round(R * 52.9177) + ' pm';
    };
  }

  function sodium(group, salt) {
    const na = atom(group, 'Na', -2.8, 1.2);
    const shell = cloud(na, 10200, blue, [2, 2, 2], 113);
    const neutral = label(na, 'Na · 3s¹', 0, -1.99);
    const ion = label(na, 'Na⁺', 0, -1.52, '#e2c8ff');
    const e = new T.Group();
    group.add(e);
    e.add(core.createAtomSphere(vec(), 0.125, gold, gold));
    cloud(e, 620, gold, [0.45, 0.45, 0.45], 61);
    label(e, 'e⁻', 0, 0.68, '#ffdf8f');
    let cl, chlorine, chloride, clShell, capture, packet, lattice;
    if (salt) {
      cl = atom(group, 'Cl', 2.8, 1.3);
      chlorine = label(cl, 'Cl · 3p⁵', 0, -1.99);
      chloride = label(cl, 'Cl⁻', 0, -1.52, '#9bffbe');
      clShell = cloud(cl, 7600, 0x48da9b, [1.7, 1.7, 1.7], 157);
      capture = cloud(cl, 2400, 0x60ffae, [1.95, 1.95, 1.95], 53);
      // Add surrounding ions as a cutaway of the rock-salt structure.
      lattice = new T.Group();
      for (let x = -1; x <= 2; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
        if (y === 0 && z === 0 && (x === 0 || x === 1)) continue;
        const neg = (x + y + z) % 2 !== 0;
        const neighbor = atom(lattice, neg ? 'Cl' : 'Na', 0, neg ? 1.3 : 0.88);
        neighbor.position.set((x - 0.5) * 2, y * 2, z * 2);
        neighbor.children[0].material.transparent = true;
        neighbor.children[0].material.depthWrite = false;
      }
      group.add(lattice);
    } else {
      const line = [];
      for (let i = 0; i <= 100; i++) {
        const k = i / 100;
        line.push(vec(-2.1 * k, 0.23 * Math.sin(8 * Math.PI * k) * Math.sin(Math.PI * k), 0));
      }
      packet = new T.Group();
      packet.add(new T.Line(new T.BufferGeometry().setFromPoints(line),
        new T.LineBasicMaterial({color: gold})));
      label(packet, 'hν', -1.05, 0.69, '#ffdf8f');
      group.add(packet);
    }
    return t => {
      const loss = ramp(t, 0.26, 0.42), gain = ramp(t, 0.49, 0.60);
      const approach = salt ? ramp(t, 0.62, 0.83) : 0;
      const x = salt ? -2.8 + approach * 1.8 : -1;
      na.position.x = x;
      na.children[0].scale.setScalar(1 - 0.27 * loss);
      shell.material.uniforms.uOpacity.value = 0.74 * (1 - loss);
      shell.visible = loss < 1;
      neutral.visible = t < 0.35;
      ion.visible = !neutral.visible;
      const move = ramp(t, 0.35, salt ? 0.56 : 0.9);
      const travel = salt ? move : Math.sqrt(move);
      e.position.set(x + travel * ((salt ? 2.8 : 4.2) - x), 1.05 * Math.sin(Math.PI * travel), 0);
      e.visible = t >= 0.35 && (!salt || t < 0.56);
      if (!salt) {
        packet.position.x = -4 + 4.9 * ramp(t, 0, 0.34);
        packet.visible = t < 0.35;
        return t < 0.35 ? '11 个束缚电子' : '10 个束缚电子 + 1 个自由电子';
      }
      cl.position.x = -x;
      chlorine.visible = t < 0.56;
      chloride.visible = !chlorine.visible;
      const crystal = ramp(t, 0.83, 0.99);
      capture.material.uniforms.uOpacity.value = 0.67 * gain * (1 - crystal);
      clShell.material.uniforms.uOpacity.value = 0.65 * (1 - crystal);
      lattice.visible = crystal > 0;
      lattice.children.forEach(a => a.children[0].material.opacity = 0.52 * crystal);
      group.rotation.y = -0.39 * crystal;
      group.rotation.x = 0.25 * crystal;
      ion.position.y = chloride.position.y = -1.52 + 1.52 * crystal;
      return t < 0.35 ? 'Na + Cl' : t < 0.56 ? 'Na⁺ + e⁻ + Cl' : t < 0.83 ? 'Na⁺ + Cl⁻' : 'NaCl 晶格局部';
    };
  }

  function ammonium(group) {
    atom(group, 'N', 0, 1.24);
    const xAxis = vec(1);
    const arms = Array.from({length: 4}, (_, i) => {
      const arm = new T.Group();
      group.add(arm);
      const h = atom(arm, 'H', 2.35, 1.2);
      const density = cloud(arm, 6500, mint, [1.82, 1.06, 1.06], 201 + i);
      density.position.x = 1.12;
      const rod = core.createBondCylinder(vec(), vec(2.35), 0.065, 0x83cfd1, 1);
      arm.add(rod);
      return {arm, h, density, rod};
    });
    const donor = arms[0];
    const plus = label(donor.h, 'H⁺', 0, 0.86, '#ffdf8f');
    const lone = label(group, '孤对 ↑↓', 1.02, 1.17, '#ffdf8f');
    const product = label(group, 'NH₄⁺', 0, 2.89, '#76ffe0');
    const from = new T.Color(gold), to = new T.Color(mint);
    const u = core.pyramidDrop(1, 107);
    const start = -u / Math.sqrt(1 + u * u);
    return t => {
      const approach = ramp(t, 0.08, 0.7), share = ramp(t, 0.43, 0.91);
      group.position.x = -1.06 * (1 - approach);
      const axial = start + (-1 / 3 - start) * share;
      for (let i = 1; i <= 3; i++) {
        const angle = i * Math.PI * 2 / 3 + 1.45, r = Math.sqrt(1 - axial * axial);
        arms[i].arm.quaternion.setFromUnitVectors(xAxis, vec(axial, r * Math.cos(angle), r * Math.sin(angle)));
      }
      donor.h.position.x = 5.35 - 3 * approach;
      donor.density.position.x = 0.78 + 0.34 * share;
      donor.density.scale.x = 0.65 + 0.35 * share;
      donor.density.material.uniforms.uPosColor.value.copy(from).lerp(to, share);
      donor.rod.visible = t >= 0.7;
      plus.visible = t < 0.7;
      lone.visible = t < 0.52;
      product.visible = t >= 0.91;
      return t < 0.7 ? 'NH₃ + H⁺' : 'NH₄⁺ · 总电荷 +1';
    };
  }

  lab.buildBondScene = (host, key) => {
    host.clearContent();
    host.setAxesVisible(false);
    host.setClip(false, 0);
    const group = new T.Group();
    host.contentGroup.add(group);
    if (lab.OverlapLessons[key]) {
      return lab.Overlap.create(group, host, key, {atom, label, cloud, ramp, sampler});
    }
    const draw = key === 'h2' ? hydrogen(group, host) : key === 'nh4' ? ammonium(group) : sodium(group, key === 'salt');
    const camera = [key === 'nh4' ? 0.41 : 0, key === 'nh4' ? 1.32 : Math.PI / 2, 14, [0, 0, 0]];
    host.controller.setDefaultState(...camera);
    host.controller.animateTo(...camera);
    host.requestFit();
    return draw;
  };
})(window.OrbitalLab, window.THREE);
