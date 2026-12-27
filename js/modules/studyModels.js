(function(lab){
 'use strict';
 const C=lab.RenderCore,T=window.THREE;
 const V=(x,y,z)=>new T.Vector3(x,y,z);
 const blue=0x4ebdea,mint=0x42e2c2,gold=0xf9ae50,red=0xf96b79,white=0xdbeafe;
 const hex=c=>'#'+c.toString(16).padStart(6,'0');
 function draw(host,key,j,a,result){
  host.clearContent();host.requestFit();
  const scene=new T.Group();host.contentGroup.add(scene);
  const x=a.vals?.[j],y=a.outs?.[j];
  const sphere=(p,r,col)=>{const s=C.createAtomSphere(p,r,col,col);scene.add(s);return s};
  const rod=(p,q,r=.055,col=white,order=1)=>scene.add(C.createBondCylinder(p,q,r,col,order));
  const tag=(str,p,scale=.43,color='#e8f4ff')=>{
    const label=C.createTextSprite(str,{scale,fontSize:32,color,bg:'rgba(10,27,49,.90)'});
    label.position.copy(p);label.renderOrder=20;label.material.depthTest=false;scene.add(label);
  };
  const tube=(px,py,r,h,col,alpha=1,rt=r)=>{
    const mesh=new T.Mesh(new T.CylinderGeometry(rt,r,h,40),new T.MeshStandardMaterial({color:col,transparent:alpha<1,depthWrite:alpha===1,opacity:alpha,roughness:.3}));
    mesh.position.set(px,py,0);scene.add(mesh);return mesh;
  };
  const cup=(px,r,h,col=blue)=>{
    const b=C.createGlassBeaker(r,4.35);
    b.userData.setLiquid(h,col,.28);b.position.x=px;scene.add(b);return b;
  };
  const scatter=(n,px,r,min,max,color,size=.14)=>{
    for(let i=0;i<n;i++){
      const f=i*2.39996,rr=r*Math.sqrt((i+.5)/n);
      sphere(V(px+rr*Math.cos(f),min+(max-min)*((i*.618+.3)%1),rr*Math.sin(f)),size,color);
    }
  };
  let info;
  function finish(note,...items){info={note,legend:items.map(([color,label])=>({color:hex(color),label}))}}
  if(a.task && a.topic!=='synthesis'){
    lab.CaseScenes.draw({key,a,j,scene,rod,sphere,tube,cup,scatter,finish,tag,V,blue,gold,mint,white,red,T});
  }else if(result){
    result.lines.forEach(({el,l,r},idx)=>{
      const yy=(result.lines.length-1)*.74-idx*1.48,largest=Math.max(1,Math.abs(l),Math.abs(r));
      for(const [dir,n] of [[-1,l],[1,r]]){
        const c=dir<0?blue:gold,start=dir*.78;
        if(n&&largest<=12){
          for(let i=0;i<Math.abs(n);i++)sphere(V(start+dir*(i+.5)*3/largest,yy,0),Math.min(.35,1.3/largest),c);
        }else if(n)rod([start,yy,0],[start+dir*3*Math.abs(n)/largest,yy,0],.2,c);
        tag(String(n),V(dir*4.35,yy,0),.49,hex(c));
      }
      tag(el,V(0,yy,0),.51,l===r?'#79e8cf':'#ffce78');
    });
    finish('守恒计数。每行独立缩放，少量一球一份，大数按柱长。电荷读带符号数字。',[blue,'反应物'],[gold,'生成物'],[mint,'该项守恒']);
  }else if(a.topic==='synthesis'||['isomer','addition','oxidize','spectrum'].includes(key)){
    const names={isomer:['正丁烷','2-甲基丙烷'],addition:['乙烯','乙烷'],oxidize:['乙醇','乙醛','乙酸'],spectrum:['乙醇','二甲醚']};
    const templates={'正丁烷':['C',['C',['C',['C']]]],'2-甲基丙烷':['C',['C'],['C'],['C']],
      '乙烯':['C',['=C']],'乙烷':['C',['C']],'乙醇':['C',['C',['O']]],'二甲醚':['C',['O',['C']]],
      '乙醛':['C',['C',['=O']]],'乙酸':['C',['C',['=O'],['O']]]};
    const centres=[];
    function build([sym,...children],p,back,normal,parent=-1){
      const atom=sym.replace('=',''),double=sym[0]==='=',oxygen=atom==='O';
      const planar=double||children.some(c=>c[0][0]==='=');
      const num=(atom==='Br'?1:oxygen?2:4)-Number(planar)-Number(!!back);
      const id=centres.length;
      centres.push({atom,p,parent,order:double?2:1});
      while(children.length<num)children.push(['H']);
      const axes=[];
      if(!back){
        axes.push(V(1,0,0));
        const cos=planar?-.5:-1/3;
        for(let m=0;m<num-1;m++){
          const ang=m*2*Math.PI/(num-1);
          axes.push(V(cos,Math.sqrt(1-cos*cos)*Math.cos(ang),Math.sqrt(1-cos*cos)*Math.sin(ang)));
        }
      }else{
        const u=normal.clone().cross(back).normalize(),v=back.clone().cross(u).normalize();
        const cos=oxygen?Math.cos(108*Math.PI/180):planar?-.5:-1/3,sin=Math.sqrt(1-cos*cos);
        for(let m=0;m<num;m++){
          const ang=2*Math.PI*m/num;
          axes.push(back.clone().multiplyScalar(cos).addScaledVector(u,sin*Math.cos(ang)).addScaledVector(v,sin*Math.sin(ang)));
        }
      }
      children.forEach((branch,i)=>{
        const d=axes[i],r=branch[0]==='Br'?1.94:branch[0]==='H'?(oxygen?.96:1.09):branch[0]==='=O'?1.22:branch[0]==='=C'?1.34:oxygen||branch[0]==='O'?1.43:1.54;
        const q=p.clone().addScaledVector(d,r);
        if(branch[0]==='H')centres.push({atom:'H',p:q,parent:id,order:1});
        else build(branch,q,d.clone().negate(),back?back.clone().cross(d).normalize().negate():V(0,0,1),id);
      });
    }
    const name=(a.stages||names[key])[j];
    Object.assign(templates,{
      '乙酸乙酯':['C',['C',['=O'],['O',['C',['C']]]]],
      '丙酸甲酯':['C',['C',['C',['=O'],['O',['C']]]]],
      '甲醇':['C',['O']],
      '2-溴丙烷':['C',['C',['C'],['Br']]],
      '丙烷-2-醇':['C',['C',['C'],['O']]],
      '丙烯':['C',['C',['=C']]],
      '3-羟基丁醛':['C',['C',['C',['C',['=O']]],['O']]],
      '丁-2-烯醛':['C',['C',['=C',['C',['=O']]]]],
      '乳酸':['C',['C',['C',['=O'],['O']],['O']]],
      '线性二聚体':['C',['C',['C',['=O'],['O',['C',['C',['=O'],['O']],['C']]]],['O']]]
    });
    build(templates[name],V(0,0,0),null,V(0,0,1));
    const mid=centres.reduce((s,n)=>s.add(n.p),V(0,0,0)).divideScalar(centres.length);
    centres.forEach(z=>z.p.sub(mid));
    for(const {atom,p,parent,order} of centres){
      sphere(p,atom==='H'?.235:.4,{O:red,H:white,C:0x637c9c,Br:gold}[atom]).userData.element=atom;
      if(parent>=0){
        const start=centres[parent].p;
        if(order===2){
          // Orient the two rods in the local trigonal plane so both read from the front.
          const other=centres[parent].parent;
          const axis=p.clone().sub(start).normalize();
          const perp=other<0?V(0,1,0):centres[other].p.clone().sub(start);
          perp.addScaledVector(axis,-axis.dot(perp)).normalize();
          for(const sign of [-1,1]){
            const offset=perp.clone().multiplyScalar(.126*sign);
            rod(start.clone().add(offset),p.clone().add(offset),.053,0xa7d3ea);
          }
        }else rod(start,p,.065,0x8db5c8);
      }
    }
    scene.userData.graph=centres;scene.rotation.y=.33;
    finish(name+'。球棍展示连接和近似构型，键长和二面角不作精密测量。',[0x718eb0,'C 碳'],[white,'H 氢'],...(centres.some(n=>n.atom==='O')?[[red,'O 氧']]:[]),...(centres.some(n=>n.atom==='Br')?[[gold,'Br 溴']]:[]));
  }else if(key==='mole'){
    for(let i=0;i<=j;i++){
      const o=V((i-j/2)*1.8,(i%2)*1.8-.6,0);
      sphere(o,.49,red);
      for(const s of [-1,1]){
        const t=104.5*Math.PI/360,h=o.clone().add(V(s*Math.sin(t),Math.cos(t),0));
        rod(o,h);sphere(h,.26,white);
      }
    }
    finish('一个图标代表 0.50 mol 水分子，H–O–H 角取 104.5°。',[red,'O 氧'],[white,'H 氢']);
  }else if(key==='period'){
    const sym=['Na','Mg','Al','Si','P','S','Cl'][j];
    sphere(V(0,0,0),.65,gold);tag(sym,V(0,0,.7),.55);
    [2,8,y].forEach((n,k)=>{
      const r=1.25+k*1.08;
      scene.add(new T.Mesh(new T.TorusGeometry(r,.018,8,96),new T.MeshBasicMaterial({color:0x517da4})));
      for(let i=0;i<n;i++)sphere(V(r*Math.cos(i*2*Math.PI/n),r*Math.sin(i*2*Math.PI/n),0),.16,k===2?mint:blue);
    });
    finish(sym+' 的壳层电子数为 2、8、'+y+'。圆环不表示确定轨迹。',[gold,'原子核'],[blue,'内层电子'],[mint,'价电子']);
  }else if(key==='crystal'){
    for(let i=-1;i<=1;i++)for(let k=-1;k<=1;k++)for(let l=-1;l<=1;l++){
      const num=Math.abs(i)+Math.abs(k)+Math.abs(l),point=V(i*2,k*2,l*2);
      if(num===3)for(const axis of ['x','y','z'])if(point[axis]<0){const end=point.clone();end[axis]=2;rod(point,end,.02,0x77a6ca)}
      if([3,1,2,0].indexOf(num)<=j)sphere(point,num%2?.44:.31,num%2?mint:0xb083fc).userData.site=num;
    }
    scene.rotation.y=.4;scene.rotation.x=.22;
    finish(['顶点 Cl⁻','加上面心 Cl⁻','再加棱心 Na⁺','最后加体心 Na⁺'][j]+'。细线只标晶胞边界。',[mint,'Cl⁻'],[0xb083fc,'Na⁺']);
  }else if(key==='polarity'){
    const angle=x*Math.PI/360;
    sphere(V(0,0,0),.48,blue);
    for(const s of [-1,1]){
      const end=V(2.3*s*Math.sin(angle),2.3*Math.cos(angle),0);
      sphere(end,.39,red);rod([0,0,0],end,.085);
      const dir=end.clone().normalize(),d=V(-end.y,end.x,0).normalize();
      for(const t of [-1,1])rod(dir.clone().multiplyScalar(1.7),dir.clone().multiplyScalar(1.35).addScaledVector(d,t*.17),.045,white);
      rod(end,[0,4.6*Math.cos(angle),0],.025,white,'dashed');
    }
    if(y>0){
      const top=4.6*Math.cos(angle);rod([0,0,0],[0,top,0],.06,mint);
      for(const s of [-1,1])rod([0,top,0],[.16*s,top-.3,0],.045,mint);
    }
    scene.position.y=-2.3*Math.cos(angle);
    finish('等大键偶极向量合成，虚线补出平行四边形。',[blue,'中心'],[red,'负端'],[mint,y===0?'合量为零':'向量和']);
  }else if(['polymer','peptide','sugar'].includes(key)){
    const n=key==='polymer'?2*x:x;
    let prev;
    for(let i=0;i<n;i++){
      const p=V((i-(n-1)/2)*1.04,(i%2-.5)*.735,0);
      if(prev)rod(prev,p,.085,gold);
      sphere(p,key==='polymer'?.31:.44,i%2?mint:blue);prev=p;
    }
    finish(key==='polymer'?'主链折线按近似四面体夹角排列，氢与端基略去。':key==='peptide'?'每球表示一个氨基酸残基，颜色交替便于计数。':'每球代表 1 mol 糖链重复单元，连线示意长链中的连接，省略端基。',[blue,key==='polymer'?'每球为 CH₂':'结构片段'],[mint,'相邻片段'],[gold,key==='peptide'?'肽键':key==='sugar'?'糖苷键':'C–C']);
  }
else if(['galvanic','electrolysis'].includes(key)){
      const battery=key==='galvanic';
      const left=battery?0x9cacc4:0xe89554;
      if(battery){
        cup(-2.15,1.68,2.94,mint);cup(2.15,1.68,2.94,blue);
        const path=[[-1,0,0],[-1,1.6,0],[1,1.6,0],[1,0,0]];
        path.slice(1).forEach((p,i)=>rod(path[i],p,.16,0x90dacd));
        tag('盐桥',V(0,1.13,0),.4);
      }else cup(0,3.35,2.8,blue);
      for(const s of [-1,1]){
        const px=s*2.4;
        tube(px,.25,s<0?.48-j*.052:.27+j*.052,3.5,s<0?left:0xe89554);
        rod([px,2,0],[px,2.8,0],.05);rod([px,2.8,0],[0,2.8,0],.05);
        tag((s<0?(battery?'Zn 负极':'Cu 阳极'):(battery?'Cu 正极':'镀件 阴极')),V(px,-2.66,0),.46);
      }
      tag(battery?'e⁻  →':'＋  直流电源  −',V(0,2.8,0),.5);
      if(battery)scatter(j,-1.75,.68,-1.82,.12,mint);
      else scatter(j,-1.85,.72,-1.82,.12,blue);
      scatter(6-j,1.85,.72,-1.82,.12,blue);
      finish('电极粗细示意净增减，粒子仅作示踪。'+(battery?'只示新增 Zn²⁺ 和部分 Cu²⁺，省略负载与其他离子。':'铜阳极补充等量 Cu²⁺，离子总数不变。电源从阳极抽取电子，向阴极供给电子。'),[left,battery?'Zn 失电子':'阳极溶解'],[0xe89554,'阴极沉积铜'],[blue,'Cu²⁺ 示踪']);
    }else if(key==='corrosion'){
      tube(0,-1,3.1,.72,0x7e94ab);
      tube(0,-.15,3,.95,blue,.22);
      scatter(j*2,-1.34,.84,-.4,.12,gold,.18);
      scatter(j*4,1.34,.85,-.4,.12,mint,.12);
      tag('Fe → Fe²⁺',V(-1.6,1.37,0));tag('O₂ → OH⁻',V(1.6,1.37,0));
      tag('电子经铁传递  →',V(0,-2.1,0),.46);
      finish('铁基体上覆盖含氧水膜。显示沉淀生成前的离子计量，标签仅指示变化方向。',[gold,'Fe²⁺'],[mint,'OH⁻'],[blue,'水膜']);
    }else if(['dissolve','net','ksp','dilution','extract','purity'].includes(key)){
      const h=key==='dilution'?3.8*x/100:3.2;
      cup(0,2.35,h);
      if(key==='extract'){
        const r=2.25,n=Math.round(y/5);
        tube(0,1.23,r,.53,gold,.4);
        scatter(n,0,1.95,-1.95,.58,white);
        scatter(20-n,0,1.95,1.08,1.38,gold,.104);
        tag('合并萃取相',V(0,2.6,0));
        finish('两相分配汇总，竖向厚度不代表体积。上层合并各次萃取液，球数按每球约 5 mg 取整。',[gold,'有机相中溶质'],[white,'水相中溶质']);
      }else if(key==='dissolve'||key==='dilution'){
        const n=key==='dilution'?5:x;
        for(let i=0;i<2*n;i++){
          const ang=i*2.4;
          sphere(V(1.63*Math.sin(ang),-2.28+h*(.25+.5*((i*.61)%1)),1.63*Math.cos(ang)),.16,i%2?mint:0xc491fe);
        }
        finish('NaCl 解离后均匀分散的示意。'+(key==='dilution'?'相同数目的示意离子分布在不同体积。':'每份对应等数阳离子和阴离子。'),[0xc491fe,'Na⁺'],[mint,'Cl⁻']);
      }else if(key==='ksp'){
        scatter(6,0,1.3,-1.94,.44,white,.17);
        scatter([1,2,4,8,16][j],0,1.92,-1.72,.47,mint,.14);
        tag(y>1?'过饱和':y===1?'饱和':'未饱和',V(0,2.48,0),.54);
        finish('只画混合瞬间，尚未析出。两种离子分别放大，球数只能在同一物种内比较。',[white,'Ag⁺'],[mint,'Cl⁻']);
      }else{
        const n=key==='net'?y:j+1;
        for(let i=0;i<n*6;i++)sphere(V(1.54*Math.sqrt((i+.5)/(n*6))*Math.cos(i*2.4),-2.04+(i%3)*.07,1.54*Math.sqrt((i+.5)/(n*6))*Math.sin(i*2.4)),.19,white);
        if(key==='net'){
          scatter(3-y,0,1.5,-1.25,.52,0xb8ef74,.22);scatter(x-y,0,1.5,-1.25,.52,gold,.22);
          finish('沉淀用白色团簇表示，省略旁观离子。剩余反应离子每球对应 1 mmol。',[white,'CaCO₃ 固体'],[0xb8ef74,'Ca²⁺'],[gold,'CO₃²⁻']);
        }else finish('白色颗粒表示分离前的 AgCl 沉淀，颗粒数只反映相对质量。计算采用干燥后的质量。',[white,'氯化银'],[blue,'母液']);
      }
    }else if(key==='filter'){
      cup(0,1.5,1.7);
      tube(0,1.45,.19,1.8,0xcad6eb,.32,1.96);
      tube(0,.02,.16,1.2,white,.45);
      scatter(x*4,0,1.02,1.67,1.96,gold,.15);
      scatter(10,0,1.12,-1.94,-.9,mint,.12);
      tag('滤纸及滤渣',V(0,2.91,0));
      finish('漏斗与接收器原理示意，未按实验装置比例搭建。滤液中溶质按总量示踪。',[gold,'难溶固体'],[mint,'已溶盐']);
    }else if(key==='burette'){
      tube(0,.3,.48,5.7,0xc8f2ff,.22);
      tube(0,.3,.39,5.35,blue,.68);
      tube(0,-2.97,.12,.9,blue,.65);
      if(x>0)sphere(V(0,-2.9,0),.13+x*.53,white);
      for(let i=0;i<=10;i++)rod([.45,2.8-i*.5,0],[i%5?.7:1.04,2.8-i*.5,0],.018);
      tag(x?'初始尖端气泡':'尖端无气泡',V(1.87,-2.9,0),.4);
      tag('液面读数差',V(-2.16,.4,0),.44);
      finish('只示意滴定前残留的气泡，尖端放大，刻线不作定量读取。假定滴定结束时气泡消失。',[blue,'滴定液'],[white,'气泡或刻线']);
    }else{
      // Quantitative scenes use columns, never a guessed molecular mechanism.
      let list,unit,desc;
      switch(key){
        case 'limit':list=[['余 N₂',2-y/2],['余 H₂',x-1.5*y],['生成 NH₃',y]];unit='mol';break;
        case 'enthalpy':list=[['反应物',0],['生成物',y]];unit='kJ';break;
        case 'hess':list=[['初态',0],['经 CO',-110.5],['终态',-393.5]];unit='kJ';break;
        case 'gibbs':list=[['ΔH',40],['TΔS',.1*x],['ΔG',y]];unit='kJ/mol';break;
        case 'rate':list=[['A',y],['B',1.6-y]];unit='mol/L';break;
        case 'quotient':list=[['A',1-x/100],['B',x/100]];unit='mol/L';break;
        case 'pressure':list=[['原 Qp/Kp',1],['新 Qp/Kp',y]];unit='倍';break;
        case 'ester':list=[['乙酸',1-x/100],['乙醇',1-x/100],['酯',x/100],['水',x/100]];unit='mol';break;
        case 'control':list=[['20°C',80],['所选温度',y]];unit='s';break;
        case 'sulfur':list=[['余 SO₂',10-y],['余 O₂',5-y/2],['生成 SO₃',y]];unit='mol';break;
        case 'carbonate':list=[['OH⁻',Math.max(2-2*x,0)],['CO₃²⁻',y],['HCO₃⁻',Math.max(0,2*x-2)]];unit='mol';break;
        case 'green':list=[['CaCO₃',x],['CaO',x-y],['CO₂',y]];unit='g';break;
        default:throw Error('Missing scene '+key);
      }
      const max=Math.max(...list.map(z=>Math.abs(z[1])));
      const colors=[blue,gold,mint,0xad9cff];
      const baseline=key==='enthalpy'||key==='hess'?1.8:key==='gibbs'?-.9:-1.9;
      rod([-list.length*1.16,baseline,0],[list.length*1.16,baseline,0],.025,0x97abc2);
      list.forEach(([name,n],k)=>{
        const p=(k-(list.length-1)/2)*2.32;
        const h=(key==='gibbs'?3:3.65)*n/max;
        tube(p,baseline+h/2,.57,Math.max(.04,Math.abs(h)),colors[k],key==='hess'&&j!==k?.4:1);
        tag(name,V(p,baseline+(baseline>0?.6:-.6),0),.43);
        tag(String(+n.toFixed(3)),V(p,baseline+h+(n<0||baseline>0?-.5:.5),0),.5,hex(colors[k]));
      });
      scene.userData.quantities=list;
      finish('三维定量比较，单位为 '+unit+'。同屏共用标尺，切换时自动缩放，请按数值比较各档。'+(key==='hess'?'突出显示当前状态。':''),...list.map(([name],i)=>[colors[i],name]));
    }
    return info;
  }
  lab.StudyModels={draw};
})(window.ChemLab);