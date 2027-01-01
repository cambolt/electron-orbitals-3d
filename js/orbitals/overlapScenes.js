(function (lab, T) {
  'use strict';
  const core = lab.RenderUtils, mol = lab.MoleculeBuilder;
  const V = (x=0, y=0, z=0) => new T.Vector3(x,y,z);
  const cyan = 0x38bdf8, amber = 0xffac42, teal = 0x2dd4bf;

  // Surface and points sample the same field. Only rebuild at a changed separation.
  function envelope(parent, density = false) {
    const shells = (density ? [cyan] : [cyan, amber]).map(color => {
      const mesh = new T.Mesh(new T.BufferGeometry(), core.createIsoMaterial(color, 0.28));
      parent.add(mesh);
      return mesh;
    });
    let last;
    return (show, token, field) => {
      shells.forEach(s => s.visible = show);
      if (!show || token === last) return;
      last = token;
      const grid = lab.IsoSurface.sampleFieldGrid(field, [-5.6,-2.7,-2.7], [5.6,2.7,2.7], 33);
      const iso = lab.IsoSurface.buildPhaseIsosurfaces(grid, {isDensity:density, isoLevel:density ? 0.054 : 0.31});
      shells.forEach((s,i) => {
        s.geometry.dispose();
        s.geometry = i ? iso.negGeometry : iso.posGeometry;
      });
    };
  }

  function overlap(root, key, {atom,label,ramp,sampler}) {
    const side = key === 'pi', polar = key === 'sp';
    const left = atom(root, side ? 'C' : polar ? 'H' : 'Cl', 0, 0.78);
    const right = atom(root, side ? 'C' : 'Cl', 0, 0.78);
    const y = side ? -2.18 : -1.67;
    label(left, side ? 'C · 2p' : polar ? 'H · 1s' : 'Cl · 3p', 0, y);
    label(right, side ? 'C · 2p' : 'Cl · 3p', 0, y);
    const title = label(root, side ? '1 π' : polar ? 'Hδ⁺   Clδ⁻' : '1 σ', 0, side ? 2.24 : 1.66, '#90fce8');
    const axis = new T.Line(new T.BufferGeometry().setFromPoints([V(-5),V(5)]),
      new T.LineBasicMaterial({color:0xc8e1ff,transparent:true,opacity:0.48}));
    root.add(axis);
    if (side) {
      const plane = new T.Mesh(new T.PlaneGeometry(8.4,3.4),new T.MeshBasicMaterial({
        side:T.DoubleSide,color:0x8eaacf,transparent:true,depthWrite:false,opacity:0.15}));
      plane.rotation.x = Math.PI/2;
      root.add(plane);
    }
    const surface = envelope(root);
    // Uniform seeded volume samples with brightness weighted by |A+B|².
    const n = 54000, positions = new Float32Array(3*n), phases = new Float32Array(n), densities = new Float32Array(n);
    const rand = sampler(145);
    for (let i=0; i<n; i++) {
      positions.set([10.8*(rand()-0.5), 4.6*(rand()-0.5), 4.6*(rand()-0.5)], 3*i);
    }
    const material = core.createCloudMaterial({posColor:cyan,negColor:amber,opacity:0.87,pointScale:0.82,weightByDensity:true});
    const points = core.buildCloudPoints({positions, phases, densities},material);
    root.add(points);
    let previous;
    return (t, ref, layers) => {
      const d = 3.06 - (3.06 - (side ? 0.96 : polar ? 0.94 : 1.17)) * ramp(t,0.06,0.92);
      left.position.x = -d;
      right.position.x = d;
      title.visible = t >= 0.74;
      // Valence-only Gaussian basis in chemical coordinates, z perpendicular to the plane.
      const field = (x,b,z) => {
        const a = x+d, c = d-x, r2 = z*z+b*b;
        const A = polar ? 0.87*Math.exp(-1.18*(a*a+r2)) :
          1.98*(side ? z : a)*Math.exp(-0.82*a*a-0.89*r2);
        const B = (polar ? 2.34 : 1.98)*(side ? z : c)*Math.exp(-0.82*c*c-0.89*r2);
        return (A+B) / (1+0.32*ramp(t,0.46,0.92));
      };
      surface(layers.surface,d,field);
      points.visible = layers.cloud;
      if (layers.cloud && previous !== d) {
        previous = d;
        for(let i=0; i<n; i++){
          const psi = field(positions[3*i],-positions[3*i+2],positions[3*i+1]);
          phases[i] = Math.sign(psi);
          densities[i] = Math.min(1, psi*psi);
        }
        points.geometry.attributes.aPhase.needsUpdate = true;
        points.geometry.attributes.aDensity.needsUpdate = true;
      }
      return side ? '侧向 · 1 π' : polar ? '1s + 3p' : '3p + 3p';
    };
  }

  // In the local electron-pair diagrams the lobes show directions, not computed isovalues.
  function shape(parent, mesh, dots, alpha = 0.33) {
    if (!mesh.parent) parent.add(mesh);
    const opacity = dots.material.uniforms.uOpacity;
    return (layers, amount=1) => {
      mesh.visible = layers.surface && amount>0.001;
      dots.visible = layers.cloud && amount>0.001;
      mesh.material.opacity = alpha*amount;
      opacity.value = 0.54*amount;
    };
  }
  function hybrid(root, {atom,cloud,label,ramp}) {
    atom(root,'C',0,1.05);
    const arms = lab.Math.HYBRID_DEFS.sp3.directions.map((d,i)=>{
      const axis = new T.Group();
      axis.quaternion.setFromUnitVectors(V(1),V(d[0],d[2],-d[1]).normalize());
      root.add(axis);
      const H = atom(axis,'H',4.6,0.94);
      const ball = new T.Mesh(new T.SphereGeometry(0.83,24,16),core.createIsoMaterial(cyan,0.32));
      const hydrogen = shape(H,ball,cloud(H,1200,cyan,[1,1,1],61+i));
      const lobe = mol.createSigmaBondLobe(V(),V(2.65),0.72,0.32,teal);
      const dots = cloud(axis,2900,teal,[2.04,0.97,0.97],20+i);
      dots.position.x = 1.31;
      const pair = shape(axis,lobe,dots);
      const rod = core.createBondCylinder(V(),V(2.65),0.052,0xaacbdc,1);
      axis.add(rod);
      return {H,hydrogen,pair,rod};
    });
    const caption=label(root,'CH₄ · 109.5°',0,3.15);
    return (t,ref,layers)=>{
      const move=ramp(t,0.06,0.84), join=ramp(t,0.52,0.92);
      for (const arm of arms) {
        arm.H.position.x = 4.68-2.03*move;
        arm.hydrogen(layers,1-join);
        arm.pair(layers);
        arm.rod.visible = join>0.8;
      }
      caption.visible = t>=0.84;
      return '4 × sp³–1s';
    };
  }

  function carbonPair(parent,order,{atom,cloud}) {
    const d=[0,1.54,1.34,1.20][order];
    const pair=new T.Group();
    parent.add(pair);
    const ends=[-1,1].map(sign=>{
      const g=new T.Group();
      g.position.x=sign*d;
      pair.add(g);
      atom(g,'C',0,1.04);
      const hCount=4-order, axial=1/hCount;
      for(let j=0;j<hCount;j++){
        const a=2*Math.PI*j/hCount+(order===2 ? Math.PI/2 : 0);
        const r=Math.sqrt(1-axial*axial);
        const p=V(sign*axial,r*Math.cos(a),r*Math.sin(a)).multiplyScalar(2.15);
        atom(g,'H',0,1).position.copy(p);
        g.add(core.createBondCylinder(V(),p,0.068,0xc3d6e8,1));
      }
      return g;
    });
    const rod=core.createBondCylinder(V(-d),V(d),0.085,0xc3d6e8,1);
    pair.add(rod);
    const sigma=shape(pair,mol.createSigmaBondLobe(V(-d),V(d),0.50,0.36,teal),
      cloud(pair,3800,teal,[2.1,0.75,0.75],321));
    const pi=[];
    for(let k=0;k<order-1;k++){
      const axis=new T.Group(), color=k ? amber : cyan;
      axis.rotation.x=k*Math.PI/2;
      pair.add(axis);
      pi.push([-1,1].map(sign=>{
        const lobe=mol.piLobe(sign,color);
        lobe.scale.set(2.07,0.79,0.76);
        lobe.position.y=sign*1.18;
        const dots=cloud(axis,2600,color,[2.9,1.03,1.03],236+k*9+sign);
        dots.position.copy(lobe.position);
        return shape(axis,lobe,dots,0.30);
      }));
    }
    function show(layers,s,first,second) {
      sigma(layers,s);
      pi.forEach((lobes,i)=>lobes.forEach(p=>p(layers,i===0 ? first : second)));
    }
    return {pair,ends,show,rod,d};
  }

  function torsion(root,key,parts) {
    const single=key==='single';
    const {ends,show}=carbonPair(root,single?1:2,parts);
    const pOrbitals=[];
    if(!single)ends.forEach((g,i)=>{
      const p=mol.createSimplePOrbital(V(),V(0,1),1.97,0.28);
      g.add(p);
      p.children.slice().forEach((lobe,j)=>{
        lobe.material.color.setHex(cyan);
        lobe.material.emissive.setHex(cyan);
        const dots=parts.cloud(g,1500,cyan,[0.92,1.28,0.92],71+3*i+j);
        dots.position.y=j ? -1.06 : 1.06;
        pOrbitals.push(shape(p,lobe,dots,0.26));
      });
    });
    const tag=parts.label(root,single?'CH₃':'CH₂',1.8,2.94,'#8df2dd');
    return (t,ref,layers)=>{
      const angle=t*(single?360:90), rad=angle*Math.PI/180;
      tag.visible=!layers.endOn;
      ends[1].rotation.x=rad;

      const overlap=single?0:Math.max(0,Math.cos(rad));
      show(layers,1,overlap,0);
      pOrbitals.forEach(fn=>fn(layers,1-overlap));
      return Math.round(angle)+'° · '+(single ? (Math.abs(Math.cos(3*rad)-1)<0.001?'重叠式':Math.abs(Math.cos(3*rad)+1)<0.001?'交错式':'σ 保持') : 'cos θ ≈ '+overlap.toFixed(2));
    };
  }

  function comparison(root,host,parts) {
    const models=[1,2,3].map(order=>{
      const model=carbonPair(root,order,parts);
      model.caption=parts.label(root,['C₂H₆ · 1σ','C₂H₄ · 1σ + 1π','C₂H₂ · 1σ + 2π'][order-1],0,0);
      model.lobes=model.ends.map((end,i)=>{
        const tip=(i ? -1 : 1)*model.d*1.18;
        const dots=parts.cloud(end,1400,teal,[1.28,0.70,0.70],82+i);
        dots.position.x=tip/2;
        return shape(end,mol.createSigmaBondLobe(V(),V(tip),0.48,0.35,teal),dots);
      });
      model.ends[1].rotation.x=order===1?Math.PI/3:0;
      return model;
    });
    let previous;
    return (t,ref,layers)=>{
      const vertical=host.width < host.height*1.48;
      const layout=vertical+':'+layers.endOn;
      if(previous!==layout){
        previous=layout;
        models.forEach(({pair,caption},i)=>{
          pair.position.set(vertical?0:(i-1)*9.4,vertical?(1-i)*7.5:0,0);
          pair.rotation.set(layers.endOn?0:0.36,layers.endOn?Math.PI/2:0.33,0);
          caption.position.copy(pair.position);
          caption.position.y-=3.24;
          const height=vertical ? 1.24 : 0.88;
          caption.scale.multiplyScalar(height/caption.scale.y);
        });
        host.requestFit();
      }
      const approach=parts.ramp(t,0,0.28), join=parts.ramp(t,0.13,0.3);
      for(const m of models){
        m.ends.forEach((end,i)=>end.position.x=(i?1:-1)*(m.d+0.85*(1-approach)));
        m.lobes.forEach(show=>show(layers,1-join));
        m.rod.visible=join>0.72;
        m.show(layers,join,parts.ramp(t,0.33,0.60),parts.ramp(t,0.65,0.95));
      }
      return '只比较碳碳键';
    };
  }

  lab.Overlap = {
    envelope,
    create(root,host,key,parts) {
      const angle={hybrid:[0.19,1.32],pi:[0.26,1.24],single:[0.57,1.15],double:[0.60,1.06],compare:[0,Math.PI/2]};
      const camera=[...(angle[key]||[0.08,1.48]),key==='compare'?32:14,[0,0,0]];
      host.controller.setDefaultState(...camera);
      host.controller.animateTo(...camera);
      host.requestFit();
      if(key==='hybrid')return hybrid(root,parts);
      if(key==='compare')return comparison(root,host,parts);
      if(key==='single'||key==='double')return torsion(root,key,parts);
      return overlap(root,key,parts);
    }
  };
})(window.OrbitalLab,window.THREE);
