(function(lab){
 'use strict';
 function draw({key,a,j,scene,rod,sphere,tube,cup,scatter,finish,tag,V,blue,gold,mint,white,red,T}){
  const value=a.outs[j],glass=0xb0ddf0,slate=0x50677e;
  const text=(s,x,y,c='#e4f5ff',z=0)=>tag(s,V(x,y,z),innerWidth<=820&&["complex","multi","mechanism"].includes(a.topic)?.53:.45,c);
  const line=(x,y,u,v,c=glass,r=.055,z=0)=>rod([x,y,z],[u,v,z],r,c);
  const ball=(x,y,r,c,z=0)=>sphere(V(x,y,z),r,c);
  const path=(pts,c=glass,r=.055)=>pts.slice(1).forEach((p,i)=>line(...pts[i],...p,c,r));
  function arrow(x,y,u,v,c){
    const dir=V(u-x,v-y,0).normalize(),end=V(u,v,0);
    line(x,y,u,v,c,.04);
    for(const s of [-1,1])rod(end,end.clone().addScaledVector(dir,-.27).addScaledVector(V(-dir.y,dir.x,0),s*.13),.045,c);
  }
  function columns(labels,nums,unit,scale,desc){
    const colors=[blue,gold,mint,red];
    const quantities=labels.map((s,i)=>[s,nums[i]]);
    scene.userData.quantities=quantities;
    line(-labels.length*1.17,-1.72,labels.length*1.17,-1.72,slate,.03);
    quantities.forEach(([s,n],i)=>{
      const x=(i-(labels.length-1)/2)*2.4, h=3.45*n/scale;
      if(n>0)tube(x,-1.72+h/2,.55,h,colors[i]);
      text(s,x,-2.25);
      text(String(+n.toFixed(4)),x,h-1.24);
    });
    text(unit,0,2.94,'#87ead9');
    finish(desc,...labels.map((s,i)=>[colors[i],s]));
  }
  if(['complex','multi','mechanism'].includes(a.topic)){
    lab.Advanced.draw({key,a,j,scene,columns,finish,tag,text,arrow,line,path,ball,blue,gold,mint,red,white,slate});
  }else if(key==='leach'){
    columns(['Zn','Fe','Cu'],[[10,2,1],[9,2,1],[1,0,0]][j],'元素量 / mol',10,'原料分成滤液与滤渣两支。依次核对每种金属的去向。');
  }else if(key==='windowPH'){
    const pH=[2,3,4,5.5][j],pos=n=>n*1.32-4.62;
    [[0,3,red],[3,5,mint],[5,7,gold]].forEach(([s,e,c])=>line(pos(s),0,pos(e),0,c,.18));
    for(let i=0;i<=7;i++){
      line(pos(i),-.12,pos(i),-.42,white,.029);
      text(String(i),pos(i),-.81);
    }
    text('铁超标',pos(1.5),-1.65);text('可选区',pos(4),-1.65);text('铜达饱和或析出',pos(6.3),-1.65);
    arrow(pos(pH),1.12,pos(pH),.28,white);text(a.stages[j],pos(pH),1.62);
    text('铁残量 p 值  '+value,0,2.6,'#9cf3df');
    finish('横向为 pH。右区从铜的起沉点算起，锌约在 pH 6.52 达饱和。',[red,'铁超标'],[mint,'可用范围'],[gold,'铜达饱和或析出']);
  }else if(key==='cement'){
    const x=[0,.5,1,1.2][j],react=Math.min(1,x);
    columns(['新增 Zn²⁺','剩余 Cu²⁺','铜固体','剩余锌粉'],[react,1-react,react,x-react],'变化与余量 / mol',1,'第一柱是液相新增锌，须再加原有的 9 mol 才是总量。');
  }else if(key==='hydrate'){
    const x=[0,3,5,6][j];
    columns(['溶剂水','溶解盐','晶体'],[3130-126*x,1610-161*x,287*x],'质量 / g',3130,'假设析出量不同，三项总质量始终为 4740 g。');
  }else if(key==='loop'){
    const z=10*.4**(j+1);
    columns(['累计产品','累计排出','本轮回流'],[value,10-value-z,z],'锌 / mol',10,'回流会进入下轮，产品与排出量不再进入。');
  }else if(key==='seal'){
    cup(2.05,1.55,2.3);
    tube(-2.05,-.67,1.23,3.2,glass,.22);tube(-2.05,1,1.24,.26,slate);
    path([[-2.05,.54],[-2.05,2.22],[-.36,2.22]]);
    path([[j===1?.36:-.36,2.22],[2.05,2.22],[2.05,-.49*value]]);
    if(j===1){arrow(0,2.22,0,2.93,red);text('接头缺口',0,3.38,'#ffbb91')}
    if(j===2)for(let i=0;i<4;i++)ball(2+.12*(i%2),-.8+.21*i,.073,mint,.1);
    text('空气',-2.05,-.7);text('水面',3.28,.23);text(a.stages[j],0,-2.98);
    finish('仅为微压气路示意。浸深向下为正。',[glass,'导管'],[blue,'水'],[j===1?red:mint,j===1?'漏气':'观察出口']);
  }else if(key==='wash'){
    cup(0,2,2.35);tube(0,2.05,2.07,.28,slate);
    const inY=j===2?-1.45:1.05,outY=j===0?-1.45:1.05;
    path([[-3.7,2.8],[-.91,2.8],[-.91,inY]],mint,.095);
    path([[.91,outY],[.91,2.8],[3.7,2.8]],gold,.095);
    arrow(-3.9,2.8,-2.5,2.8,mint);arrow(2.6,2.8,4,2.8,gold);
    text('进',-3.25,2.18);text('出',3.25,2.18);
    if(j===2)for(let i=0;i<7;i++)ball(-.91+.15*Math.sin(i*4),-1.4+.21*i,.08,white,.16);
    if(j===1)arrow(-.65,.86,.65,.86,white);
    if(!j)arrow(.91,-.5,.91,.68,red);
    text(a.stages[j],0,-2.92);
    finish('观察两管内端相对液面的位置。箭头表示气流或压液趋势。',[mint,'入口'],[gold,'出口'],[blue,'洗液']);
  }else if(key==='distill'){
    const y=1.34;
    const globe=ball(-2.78,-.99,1.29,glass);
    globe.material.transparent=true;globe.material.opacity=.23;globe.material.depthWrite=false;
    tube(-2.78,-1.27,1,.66,blue,.62,1.18);
    tube(-2.78,1,.31,2.7,glass,.34);
    const tip=y+.66*value;
    line(-2.78,tip,-2.78,3.18,white,.062);
    ball(-2.78,tip,.175,red);
    const jacket=pts=>{
      const [u,v]=pts.map(q=>V(...q,0)),axis=v.clone().sub(u);
      const shell=new T.Mesh(new T.CylinderGeometry(.43,.43,axis.length(),32),new T.MeshStandardMaterial({color:blue,transparent:true,opacity:.35,depthWrite:false}));
      shell.position.copy(u).lerp(v,.5);shell.quaternion.setFromUnitVectors(V(0,1,0),axis.normalize());scene.add(shell);
    };
    jacket([[-1.48,.91],[2.1,-.27]]);
    path([[-2.78,y],[2.95,-.55],[2.95,-1.12]],gold,.086);
    line(-1.09,.84,-1.09,1.82,blue,.092);line(1.66,-.18,1.66,-1.22,blue,.092);
    arrow(1.66,-1.61,1.66,-.65,mint);arrow(-1.09,1.36,-1.09,2.15,mint);
    text('出水',-.65,2.59);text('进水',1.51,-2.03);text('测温泡',-4.01,tip);tube(-2.78,2.43,.33,.16,slate);
    tube(2.95,-1.89,.7,1.45,glass,.25);tube(2.95,-2.34,.65,.5,blue,.55);
    text('通大气',3.53,-3.04);
    finish('仅示测温位置与冷却方向。装置非密闭，示意省略支架等部件。',[red,'测温泡'],[gold,'蒸气通道'],[mint,'冷却水方向']);
  }else if(key==='flask'){
    const h=[.62,1,1.38,1][j];
    tube(0,-1,1.72,3.1,glass,.18,.43);tube(0,1.8,.43,2.5,glass,.25);
    tube(0,-1,1.65,2.94,blue,.62,.38);tube(0,(h+.47)/2,.36,Math.max(.02,h-.47),blue,.72);
    line(-.5,1,.5,1,gold,.04,.46);line(.55,1,1.56,1,gold,.024);
    text('刻线',2.2,1);arrow(-2.14,h,-.53,h,mint);text('液面',-2.77,h);
    text(a.stages[j],0,-3.14);
    finish('仅显示示意液面高度。真实读数要平视凹液面最低点，不能用单条刻线外推。',[gold,'标线'],[mint,'液面'],[blue,'溶液']);
  }else if(key==='separate'){
    tube(0,1.04,1.06,2.5,glass,.2);tube(0,-.67,.12,.94,glass,.22,1.06);
    tube(0,2.58,.3,.58,glass,.45);if(!j)tube(0,2.87,.36,.36,slate);
    if(!j)tube(0,.23,1,.87,blue,.7);
    tube(0,!j?1.17:j===1?.3:.216,1,j===2?.832:1,gold,.7);
    if(j===0)tube(0,-.67,.1,.9,blue,.66,.99);else tube(0,-.67,.1,.9,gold,.7,.99);
    line(0,-1.11,0,-1.9,glass,.073);line(-.49,-1.3,.49,-1.3,slate,.13);
    tube(0,-2.76,1.23,1.59,glass,.23);
    if(j>0)tube(0,-3,1.16,1.01,blue,.75);if(j===2)tube(0,-2.41,1.16,.17,gold,.75);
    text(j?'上口通气':'上口封闭',1.81,2.76);text('活塞',1.52,-1.3);text(value+' mL',2.43,-2.86);
    finish('只看分层、通气与界面。液层厚度不按体积标定。',[gold,'有机相'],[blue,'水相'],[slate,'塞与活塞']);
  }else if(key==='mixture'){
    columns(['OH⁻','CO₃²⁻','HCO₃⁻','CO₂'],[[.5,1,0,0],[0,0,1,0],[0,0,0,1]][j],'形式量 / mmol',1,'忽略水解，CO₂ 按累计生成当量计。');
  }else if(key==='wetgas'){
    const inner=[.81,0,-.81][j];
    tube(0,-1.1,2.7,2.2,blue,.22);tube(0,0,2.74,.045,blue,.33);
    tube(0,.55,1,4.36,glass,.23);tube(0,2.72,1,.11,glass,.55);
    tube(0,(-1.63+inner)/2,.97,1.63+inner,blue,.75);
    line(-1,inner,1,inner,mint,.052,1);line(1,0,2.75,0,white,.04,1);
    text('湿气体',0,1.87);text('外',3.17,0);text('内',-1.47,inner);
    text(a.stages[j]+' · '+value+' kPa',0,-2.89);
    finish('液面高度差放大。内外两段标线分别对应管内与槽中液面。',[blue,'水'],[mint,'内液面'],[white,'外液面']);
  }else if(key==='rateset'){
    columns(['A 无催化剂','B 有催化剂','C 有催化剂','D 无催化剂'],[80,25,40,50],'用时 / s',80,'同温比较 A 与 C，B 与 D。图中上方标记当前组。');
    arrow((j-1.5)*2.4,3.9,(j-1.5)*2.4,3.26,mint);
  }else if(key==='assay'){
    for(let i=0;i<4;i++){
      const x=(i-1.5)*2.14;
      tube(x,0,.76,3.94,glass,.2);tube(x,-.3,.69,3.25,0xc43124,.12+1.9*a.outs[i]);
      text(a.stages[i],x,-2.5);text(''+a.outs[i],x,2.41);
    }
    const x=(j-1.5)*2.14;line(x-.73,-2.97,x+.73,-2.97,mint,.055);
    finish('色深为示意，使用吸光度数值插值。绿色短线指示选中液。',[red,'显色液'],[mint,'当前样品']);
  }else if(key==='heatlab'){
    columns(['溶液吸热','容器吸热','散热修正'],[2508,j?192:0,j===2?135:0],'吸热及修正 / J',2508,'用测得温升计算前两项，第三项为溶液与容器共同的散热修正。');
  }else throw Error('Missing case '+key);
 }
 lab.CaseScenes={draw};
})(window.ChemLab);
