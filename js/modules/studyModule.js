(function(lab){
 'use strict';
 const {units,records}=lab.Courses,$=id=>document.getElementById(id);
 const lower='₀₁₂₃₄₅₆₇₈₉',upper='⁰¹²³⁴⁵⁶⁷⁸⁹';
 function species(s){
  const formula=s.replace(/^\d+/,''),count={};
  const raw=formula.replace(/[₀-₉]/g,c=>lower.indexOf(c)).replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]*)([⁺⁻])$/,(_,n,sign)=>{
   count['电荷']=(sign==='⁺'?1:-1)*(Number([...n].map(c=>upper.indexOf(c)).join(''))||1);return '';
  });
  if(!/^(?:[A-Z][a-z]?\d*)+$/.test(raw))throw Error('Unexpected species '+s);
  for(const [,el,n] of raw.matchAll(/([A-Z][a-z]?)(\d*)/g))count[el]=(count[el]||0)+Number(n||1);
  return {formula,count,solution:parseInt(s,10)||1};
 }
 function parse(eq){
  const halves=eq.split(' → ').map(a=>a.split(' + ').map(species)),list=halves.flat();
  const labels=[...new Set(list.flatMap(p=>Object.keys(p.count)))].sort((a,b)=>Number(a==='电荷')-Number(b==='电荷'));
  return {list,labels,split:halves[0].length};
 }
 function tally(spec,values){
  const gcd=(a,b)=>b?gcd(b,a%b):a;
  const lines=spec.labels.map(el=>{
   const sums=[0,0];
   spec.list.forEach((sp,i)=>sums[Number(i>=spec.split)]+=values[i]*(sp.count[el]||0));
   return {el,l:sums[0],r:sums[1]};
  });
  const ok=lines.every(z=>z.l===z.r)&&values.length===spec.list.length&&values.every(n=>Number.isInteger(n)&&n>0);
  return {lines,ok,minimal:ok&&values.reduce(gcd)===1};
 }
 const drill={inspect:'N₂ + 3H₂ → 2NH₃',parity:'4Fe + 3O₂ → 2Fe₂O₃',algebra:'C₃H₈ + 5O₂ → 3CO₂ + 4H₂O',valence:'2Fe³⁺ + Fe → 3Fe²⁺',half:'2Fe³⁺ + Cu → 2Fe²⁺ + Cu²⁺'};
 lab.Accounting={parse,tally,drill};
 const format=n=>String(+n.toFixed(4));
 function plot(a,j,lines){
  const chart=$('cxChart'),{ctx:g,w,h}=lab.ChartUtils.setupHiDPICanvas(chart,335,164);
  g.font='12px "Microsoft YaHei UI",sans-serif';g.fillStyle='#d7e8f5';g.textAlign='center';
  if(lab.Advanced.plot(a,j,g,w,h,chart))return;
  if(lines){
   const max=Math.max(1,...lines.flatMap(z=>[Math.abs(z.l),Math.abs(z.r)])),mid=w/2;
   g.fillText('左侧',w/4,18);g.fillText('右侧',3*w/4,18);
   lines.forEach(({el,l,r},i)=>{
    const y=28+(i+.5)*(h-35)/lines.length;
    g.fillStyle=l===r?'#79edcf':'#ffcf80';g.fillText(el,mid,y+4);
    for(const [side,n] of [[-1,l],[1,r]]){
     g.fillStyle=side<0?'#50c5f4':'#e7ac54';
     g.fillRect(mid+side*24,y-5,side*Math.abs(n)/max*(mid-65),10);
     g.fillStyle='#fff';g.fillText(n,mid+side*(mid-21),y+4);
    }
   });
   chart.setAttribute('aria-label',lines.map(z=>z.el+' 左 '+z.l+' 右 '+z.r).join('，'));return;
  }
  const {vals,outs}=a,lo=Math.min(...outs,0),hi=Math.max(...outs,0);
  const y=n=>h-34-(n-lo)*(h-69)/(hi-lo),width=(w-20)/vals.length;
  g.fillStyle='#607b95';g.fillRect(8,y(0),w-16,1);
  outs.forEach((n,k)=>{
   const x=10+width*(k+.5),base=y(0),b=y(n);
   g.fillStyle=j===k?'#79ead6':'#426887';
   g.fillRect(x-width*.27,Math.min(base,b),width*.54,Math.max(1,Math.abs(b-base)));
   g.fillStyle=j===k?'#9df8eb':'#deebfa';
   g.fillText(format(n),x,b+(n<0?15:-8),width-2);
   g.fillText(a.stages?.[k]||format(vals[k]),x,h-8,width-1);
  });
  chart.setAttribute('aria-label',a.y+'。'+vals.map((n,k)=>(a.stages?.[k]||format(n))+' 对应 '+format(outs[k])).join('，'));
 }
 Object.keys(units).forEach((id,pos)=>{
  const keys=Object.keys(records).filter(k=>records[k].topic===id),balance=id==='balance';
  let key=keys[0],host,ui,j,values,spec,trial=false;
  const remember={};
  function refresh(){
   const a=records[key],result=balance?tally(spec,values):null;
   let caption;
   if(balance){
    const {lines,ok,minimal}=result;
    const label=lines.filter(z=>z.l!==z.r).map(z=>z.el+' 差 '+Math.abs(z.l-z.r)).join('，');
    caption=minimal?'守恒且为最简整数比':ok?'守恒，请约去公因数':'尚未配平 · '+label;
    $('cxEq').textContent=spec.list.map((z,i)=>(i===0?'':i===spec.split?' → ':' + ')+(values[i]===1?'':values[i])+z.formula).join('');
    $('cxBalance').querySelectorAll('output').forEach((o,i)=>o.value=values[i]);
    $('cxRows').innerHTML=lines.map(z=>'<tr><th>'+z.el+'</th><td>'+z.l+'</td><td>'+z.r+'</td><td>'+(z.l===z.r?'相等':'复查')+'</td></tr>').join('');
   }else{
    caption=a.y+'　'+format(a.outs[j]);
    $('cxVal').textContent=format(a.vals[j]);
    $('cxSlider').setAttribute('aria-valuetext',a.x+' '+format(a.vals[j]));
   }
   if(a.task)caption=lab.Casework.show(a,j);
   if(a.topic==="multi")lab.Advanced.equation(key,j);
   $('cxNow').textContent=caption;
   const info=lab.StudyModels.draw(host,key,j,a,result);
   ui.setLegend(info.legend);
   $('cxNote').textContent=info.note;
   ui.setHeader(units[id]+' · '+a.title+(trial?' · 练习':''),a.task?caption+'　'+a.hints[j]:caption+(balance?'':'　·　'+info.note.split('。')[0]));
   plot(a,j,result?.lines);
  }
  function build(){
   const a=records[key];j=remember[key]??0;
   const k=keys.indexOf(key),dest=k===keys.length-1?Object.keys(units)[pos+1]||'orbitals':id;
   const destKey=dest===id?keys[k+1]:Object.keys(records).find(n=>records[n].topic===dest);
   const panel=ui.getPanelMount();
   panel.innerHTML=`<div class="segmented cxTabs">${keys.map(n=>'<button data-sub="'+n+'" class="'+(key===n?'is-active':'')+'" aria-pressed="'+(n===key)+'">'+records[n].title+'</button>').join('')}</div>
    <section class="panel-section"><h2>${balance?'系数工作台':a.task?'情境对照':'读数与关系'}</h2>
    <div id="cxEq" class="equation-box">${a.eq}</div><p id="cxNow" role="status"></p>
    ${balance?'<div id="cxBalance"></div><div id="cxTools"><button id="cxReset">重置</button><button id="cxHint">提示一步</button><button id="cxDemo">核对全式</button><button id="cxSwap">换题练习</button></div><p id="cxPrompt"></p><table id="cxTable"><thead><tr><th>守恒项</th><th>左</th><th>右</th><th>判定</th></tr></thead><tbody id="cxRows"></tbody></table>':a.task?lab.Casework.markup(a):'<p class="plot-note">横轴为 '+a.x+'，纵轴为 '+a.y+'。各档为离散样本。</p>'}
    <canvas id="cxChart" class="chart-canvas" height="164" role="img"></canvas>
    <p class="plot-note" id="cxNote"></p></section>
    <section class="panel-section"><h2>推理与适用条件</h2>
    ${a.task?'<details class="case-sol"><summary>查看本课解析</summary><p>'+a.row.slice(3,6).join('</p><p>')+'</p></details>':ui.renderTeachCard({coreConclusion:a.row[3],microTheory:a.row[4],examAndApp:a.row[5]})}</section><div id="cxBridge"></div>`;
   panel.querySelectorAll('[data-sub]').forEach(btn=>btn.onclick=()=>{key=btn.dataset.sub;trial=false;build();$('sidePanel').scrollTop=0});
   if(balance){
    spec=parse(trial?drill[key]:a.eq);values=spec.list.map(()=>1);
    $('cxPrompt').textContent=trial?'独立练习 · 按所给物种配平。六步提示对应主例题。':a.x+'。只改系数，先自行尝试。';
    $('cxBalance').innerHTML=spec.list.map((z,i)=>`<div><span>${i<spec.split?'左':'右'} · ${z.formula}</span><button data-i="${i}" data-d="-1" aria-label="减少${z.formula}">−</button><output>1</output><button data-i="${i}" data-d="1" aria-label="增加${z.formula}">+</button></div>`).join('');
    $('cxBalance').onclick=e=>{
     if(!e.target.matches('button'))return;
     const i=+e.target.dataset.i;
     values[i]=Math.max(1,Math.min(24,values[i]+Number(e.target.dataset.d)));refresh();
    };
    $('cxReset').onclick=()=>{values.fill(1);refresh()};
    $('cxDemo').onclick=()=>{values=spec.list.map(z=>z.solution);refresh()};
    $('cxHint').onclick=()=>{
     const i=spec.list.findIndex((z,i)=>values[i]!==z.solution);
     if(i>=0){values[i]=spec.list[i].solution;refresh()}
    };
    $('cxSwap').textContent=trial?'返回例题':'换题练习';
    $('cxSwap').onclick=()=>{trial=!trial;build()};
    ui.setDock('<div class="dock-row"><span class="dock-tour-label">左侧与右侧逐项对照</span><button class="dock-step-btn" id="cxEdit">调整系数</button></div>');
    $('cxEdit').onclick=()=>{if(!ui.isPanelOpen())$('btnTogglePanel').click();$('cxBalance').scrollIntoView({block:'nearest'})};
   }else{
    ui.setDock(`<div class="dock-row ${a.task?'case-dock':''}"><span>${a.task?'切换情境':a.x}</span><input type="range" id="cxSlider" aria-label="${a.x}" min="0" max="${a.vals.length-1}" value="${j}" step="1"><output class="dock-val" id="cxVal"></output></div>`);
    $('cxSlider').oninput=e=>{remember[key]=j=+e.target.value;refresh()};
   }
   if(a.task)lab.Casework.bind(key,a);
   if(a.topic==="multi")lab.Advanced.trial(key,a);
   ui.renderBridgeButton('cxBridge',{topic:dest,options:{subMode:destKey||'atomic'},label:'下一课 · '+(destKey?records[destKey].title:'原子轨道')});
   host.controller.setDefaultState(.17,1.4,13,[0,0,0]);host.controller.reset();refresh();
  }
  lab.Platform.registerModule({
   id,mount(h,u,opt){host=h;ui=u;trial=false;if(keys.includes(opt?.subMode))key=opt.subMode;build()},
   resize(){if($('cxChart'))plot(records[key],j,balance?tally(spec,values).lines:null)},
   unmount(){ui=null;host=null}
  });
 });
})(window.ChemLab);
