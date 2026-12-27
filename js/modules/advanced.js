(function(lab){
 'use strict';
 const el=id=>document.getElementById(id);
 const pairs=[[1,1],[1,2],[2,1],[2,2]];
 const schemes={
  carbonMix:[pairs,([u,v])=>[2*u+v,u+v,2*u,v]],
  oxideMix:[[0,1,2,4],x=>[2,2+x,4-x,x,2+x]],
  electronMix:[[[1,1],[1,3],[3,1],[2,2]],([a,b])=>[(3*a+b)/2,a+b,4*a+2*b,(3*a+b)/2,a,b,2*a+b]],
  ratioMix:[[[1,1],[2,1],[1,2],[2,2]],([a,b])=>[a+b,a+2*b,a,b,a+2*b]]
 };
 function values(key,j){const [args,solve]=schemes[key];return solve(args[j])}
 const gcd=(a,b)=>b?gcd(b,a%b):a;
 function formula(spec,v){
   const side=(left,right)=>spec.list.slice(left,right).map((x,i)=>v[left+i]?(v[left+i]===1?'':v[left+i])+x.formula:'').filter(Boolean).join(' + ');
   return side(0,spec.split)+' → '+side(spec.split);
 }
 const parse=k=>lab.Accounting.parse(lab.Courses.records[k].eq);
 function equation(k,j){
   const coef=values(k,j);
   el('cxEq').textContent=formula(parse(k),coef);
   el('cxEq').dataset.coef=coef.join(',');
 }
 function trial(k,a){
   const spec=parse(k),area=document.createElement('form');
   area.className='trial';area.noValidate=true;
   area.innerHTML='<strong>自由试配 · '+a.eq+'</strong><p>所有物种都出现。填写 1 至 999 的整数，尝试一种不同的产物比。</p>'+
    spec.list.map((s,i)=>'<label>'+(i<spec.split?'左 ':'右 ')+s.formula+'<input inputmode="numeric" maxlength="3" value="1"></label>').join('')+
    '<div><button>检验这组系数</button></div><output role="status"></output>';
   el('cxNote').after(area);
   const out=area.querySelector('output');
   area.oninput=()=>{out.textContent='';delete out.dataset.state};
   area.onsubmit=e=>{
     e.preventDefault();
     const raw=Array.from(area.querySelectorAll('input'),n=>n.value.trim());
     const tell=(type,s)=>{out.dataset.state=type;out.textContent=s};
     if(raw.some(t=>!(/^[1-9][0-9]{0,2}$/).test(t)))return tell('invalid','请将各项填为 1 至 999 的整数。系数为 0 表示删项，不符合本练习条件。');
     const v=raw.map(Number),check=lab.Accounting.tally(spec,v);
     if(!check.ok)return tell('imbalance','尚未守恒。'+check.lines.filter(z=>z.l!==z.r).map(z=>z.el+' 左 '+z.l+'、右 '+z.r).join('。'));
     const n=v.reduce(gcd),reduced=v.map(x=>x/n);
     const match=schemes[k][0].findIndex((_,i)=>{const u=values(k,i);return u.every((x,t)=>x*v[0]===v[t]*u[0])});
     const note=match<0?'这组比例不同于所有示例。':'与第 '+(match+1)+' 档的比例相同。';
     tell(n>1?'multiple':'primitive',(n>1?'守恒，整体除以 '+n+'。':'守恒且最简。')+note+' '+formula(spec,reduced)+'。只验证计量，不判定实验可行性。');
   };
 }
 function draw(d){
   const {key:k,a,j,scene,columns,finish,text,arrow,ball,line,path,blue,gold,mint,red,white,slate}=d;
   const round=x=>+x.toFixed(4);
   if(k==='freeIon'||k==='ligandPH'){
     const acid=k==='ligandPH',total=acid?a.outs[j]:100-a.outs[j],free=acid?10:total/[1,2,5,17][j];
     const labels=['游离 M⁺','配位态 M'],nums=[free,total-free];
     if(!acid){labels.push('沉淀态 M');nums.push(100-total)}
     columns(labels,nums,acid?'溶解态 / (μmol/L)':'金属量 / μmol',acid?10:100,acid?'仅比较液相。固定 X⁻ 且固体足量时游离金属不变。':'三柱合计 100 μmol。假定 L 和 X⁻ 的游离浓度由外部维持。');
   }else if(k==='dissolveMX'){
     const s=a.outs[j],free=s/((j+1)**2);
     columns(['游离 M⁺','配位态 M','游离 X⁻'],[free,s-free,s],'浓度 / (μmol/L)',40,'前两柱之和等于第三柱，前两柱分别代表金属的两种形态。');
   }else if(k==='selectMX'){
     const log=x=>Math.log10(x)*1.6;
     for(let t=-1;t<=1;t++){
       line(-3.4,t*1.6,3.4,t*1.6,slate,.025);text(String(10**t),-3.94,t*1.6);
     }
     const p=log(a.outs[j]);
     for(const [x,y,n,c] of [[-1.4,p,'MX',mint],[1.4,0,'NX',gold]]){
       ball(x,y,.18,c);text(n+'  '+(x<0?a.outs[j]:1),x,y+.54);
     }
     text('临界浓度 / (μmol/L)',0,3);text('对数刻度 · 低者先饱和',0,-2.57);
     finish('纵向每格相差十倍。比较点位高度，数值越低，达到饱和所需的游离 X⁻ 越少。',[mint,'MX'],[gold,'NX']);
   }else if(a.topic==='multi'){
     const spec=parse(k),v=values(k,j),n=v.reduce(gcd),check=lab.Accounting.tally(spec,v);
     if(check.lines.some(z=>z.l!==z.r))throw Error('Invalid equation '+k);
     scene.userData.coef=v;
     const range=Math.max(...v);
     const dx=9/v.length;
     v.forEach((num,i)=>{
       const x=(i-(v.length-1)/2)*dx,c=i<spec.split?blue:gold;
       const y=-1.7+num/range*3;
       if(num)line(x,-1.7,x,y,c,.19);
       text(String(num),x,y+.43);text(spec.list[i].formula,x,-2.22);
     });
     line(-4.6,-1.72,4.6,-1.72,slate,.03);
     text(v.includes(0)?'边界 · 零系数项省略':n>1?'可约去 '+n:'守恒 · 最简整数比',0,2.67);
     finish('各柱为当前档的式前系数。'+check.lines.map(z=>z.el+' '+z.l+' = '+z.r).join('，')+'。自由试配独立于示例档。',[blue,'反应物'],[gold,'生成物']);
   }else if(k==='halfTime'||k==='energyPath'){
     const time=k==='halfTime',max=time?80:90,low=time?0:-30;
     const px=x=>-3.7+7.4*x,py=y=>-1.95+3.9*(y-low)/(max-low);
     const loc=(x,y)=>[px(x),py(y)];
     for(const v of time?[0,40,80]:[-30,0,45,90]){
       line(-3.75,py(v),3.75,py(v),slate,.022);text(String(v),-4.28,py(v));
     }
     const trace=(fn,col)=>path(Array.from({length:73},(_,i)=>loc(i/72,fn(i/72))),col,.04);
     if(!time)trace(x=>curve(x,[0,90,-30]),gold);
     trace(x=>time?80*2**(-3*x):curve(x,a.outs),mint);
     a.outs.forEach((v,i)=>{
       const t=i/(a.outs.length-1);
       ball(px(t),py(v),i===j?.17:.09,i===j?white:mint);
       text(time?String(i*10):a.stages[i],px(t),-2.4);
     });
     if(time){
       const t=j/3,c=a.outs[j],s=-3*Math.LN2*c;
       line(...loc(0,80),...loc(1,10),blue,.026);
       const tangent=x=>loc(x,c+s*(x-t));
       line(...tangent(Math.max(0,t-.2)),...tangent(Math.min(1,t+.2)),gold,.05);
     }
     text(time?'[A] / (mmol/L)':'相对焓 / (kJ/mol)',0,2.71);text(time?'时间 / s':'反应坐标',0,-3.07);
     finish(time?'蓝色割线对应 0 至 30 s 的平均消耗速率 2.33 mmol/(L·s)。金线为切线。当前消耗速率约 '+round(Math.LN2/10*a.outs[j])+' mmol/(L·s)。':'两条路径起点和终点相同，横向间距无时间意义。局部焓垒从相邻谷底量起。',[mint,time?'浓度曲线':'催化路径'],[gold,time?'切线':'直接路径'],[white,'选中点'],...(time?[[blue,'割线']]:[]));
   }else{
     const order=k==='initialLaw',r=[[1,1],[2,1],[1,2],[2,2]][j];
     columns(order?['A 浓度比','B 浓度比','初速比']:['NO₂ 浓度比','CO 浓度比','速率比'],[...r,a.outs[j]/a.outs[0]],'相对基准组 / 倍',order?8:4,'各柱均除以各自的第一组数值。面板横轴为独立实验组，不能当作时间。');
   }
 }
 function curve(x,v){
   const u=x*(v.length-1),i=Math.min(Math.floor(u),v.length-2),t=u-i;
   return v[i]+(v[i+1]-v[i])*t*t*(3-2*t);
 }
 function plot(a,j,g,w,h,chart){
   if(a!==lab.Courses.records.halfTime&&a!==lab.Courses.records.energyPath)return false;
   const time=a===lab.Courses.records.halfTime;
   const x=t=>32+(w-48)*t,y=n=>h-35-(h-65)*(n+(time?0:30))/(time?80:120);
   const trace=(fn,color)=>{
     g.strokeStyle=color;g.lineWidth=2;g.beginPath();
     for(let i=0;i<=120;i++)g.lineTo(x(i/120),y(fn(i/120)));
     g.stroke();
   };
   g.fillStyle='#ceebf5';
   for(const n of time?[0,40,80]:[-30,0,45,90]){
     g.fillText(n,15,y(n)+4);g.fillRect(32,y(n),w-48,.5)
   }
   if(!time)trace(t=>curve(t,[0,90,-30]),'#f9ae50');
   trace(t=>time?80*2**(-3*t):curve(t,a.outs),'#42e2c2');
   if(time){
     const t=j/3,c=a.outs[j],s=-3*Math.LN2*c;
     trace(t=>80-70*t,'#4ebdea');
     const ends=[Math.max(t-.2,0),Math.min(t+.2,1)];
     g.strokeStyle='#f9ae50';g.beginPath();
     for(const v of ends)g.lineTo(x(v),y(c+s*(v-t)));
     g.stroke();
   }
   g.fillText(a.y,w/2,14);
   a.outs.forEach((n,i)=>{
     const X=x(i/(a.outs.length-1));
     g.fillStyle=i===j?'#fff':'#81c8ce';
     g.beginPath();g.arc(X,y(n),i===j?5:3,0,Math.PI*2);g.fill();
     g.fillText(a.stages[i],X,h-13,32);
   });
   chart.setAttribute('aria-label',a.y+'。'+a.stages.map((s,i)=>s+' '+a.outs[i]).join('，')+(time?'':'。直接路径峰顶 90，横轴为反应坐标。'));
   return true;
 }
 lab.Advanced={draw,plot,equation,trial};
})(window.ChemLab);
