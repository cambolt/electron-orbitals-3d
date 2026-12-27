(function(lab){
 'use strict';
 const storageKey='chemLab.progress.v1', intervals=[1,3,7,14,30];
 const blank=()=>({version:1,lessons:{},errors:{},writing:{},attempts:{}});
 const day=(time=Date.now())=>{
   const d=new Date(time);
   return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);
 };
 const date=n=>new Date(n*86400000).toISOString().slice(0,10);
 const read=id=>document.getElementById(id);
 const groups=lab.Lessons.groups, valid=(t,k)=>Object.hasOwn(groups,t)&&groups[t].includes(k);
 function validItem(t,kind,index){
   if(!Object.hasOwn(groups,t))return false;
   if(kind==='variant')return Object.hasOwn(lab.PathData.variants,index)&&lab.PathData.variants[index].topic===t;
   if(kind==='tier'||kind==='pair')return /^[012]$/.test(index);
   return valid(t,index)&&(kind==='lesson'||(kind==='number'&&!!lab.Courses.records[index]?.task));
 }
 function validate(raw){
   const d=JSON.parse(raw);
   const count=n=>Number.isSafeInteger(n)&&n>=0&&n<1e8;
   const text=s=>typeof s==='string'&&s.length<=4000;
   const check=x=>{if(!x)throw Error('无效档案')};
   check(d.version===1);
   for(const part of [d,d.lessons,d.errors,d.writing])check(part&&Object.getPrototypeOf(part)===Object.prototype);
   // Keep legacy totals without inferring past answers.
   if(!Object.hasOwn(d,'attempts'))d.attempts={};
   check(d.attempts&&Object.getPrototypeOf(d.attempts)===Object.prototype);
   for(const [id,a] of Object.entries(d.attempts)){
     const [t,kind,index,...rest]=id.split('/');
     check(typeof index==='string'&&!rest.length&&validItem(t,kind,index)&&count(a.total)&&a.total>0&&count(a.correct)&&a.correct<=a.total);
     check(typeof a.first==='boolean'&&(a.first?a.correct>0:a.correct<a.total));
   }
   for(const [k,r] of Object.entries(d.lessons)){
     check(valid(r.topic,k)&&[r.mask,r.total,r.correct,r.last].every(count)&&r.mask<=63&&r.correct<=r.total);
   }
   for(const [id,r] of Object.entries(d.errors)){
     check(valid(r.topic,r.key)&&id===[r.topic,r.kind,r.index].join('/'));
     check(['string','number'].includes(typeof r.index)&&validItem(r.topic,r.kind,r.index));
     if(r.kind==='variant')check(lab.PathData.variants[r.index].key===r.key&&Object.hasOwn(d.attempts,id));
     else check(['tier','pair'].includes(r.kind)?[0,1,2].includes(r.index):r.index===r.key);
     check([r.code,r.question,r.explain].every(text)&&typeof r.fixed==='boolean'&&[r.tries,r.stage,r.due].every(count)&&r.stage<intervals.length);
   }
   for(const t of Object.keys(groups)){
     const rows=groups[t].map(k=>d.lessons[k]).filter(Boolean);
     const items=Object.entries(d.attempts).filter(([id])=>id.startsWith(t+'/')).map(([,a])=>a);
     for(const f of [a=>a.correct,a=>a.total-a.correct]){
       check(items.reduce((n,a)=>n+f(a),0)<=rows.reduce((n,a)=>n+f(a),0));
     }
   }
   for(const [id,v] of Object.entries(d.writing)){
     const [type,k,i]=id.split('/');
     check(['0','1'].includes(i)&&id===[type,k,i].join('/')&&Object.hasOwn(lab.Rubrics[type]||{},k)&&['cross','short'].includes(type));
     check(text(v.text)&&count(v.bits)&&v.bits<4);
   }
   return d;
 }
 let state=blank(),snapshot=null,warning='',blocked=false;
 try{
   snapshot=localStorage.getItem(storageKey);
   if(snapshot!==null)state=validate(snapshot);
 }catch{warning='档案不可用，当前仅临时记录。请先导出备份。';blocked=true}
 function save(){
   if(blocked)return;
   try{
     if(localStorage.getItem(storageKey)!==snapshot){
       warning='其他标签页已更新档案。当前改动未保存，请先导出再刷新。';blocked=true;
     }else{
       const raw=JSON.stringify(state);
       localStorage.setItem(storageKey,raw);snapshot=raw;warning='';
     }
   }catch{warning='存储受限，最新记录未保存，请导出备份。'}
   badge();
 }
 const pending=()=>Object.values(state.errors).filter(r=>r.due<=day());
 function badge(){
   read('openArchive').textContent=warning?'档案 · 未保存':'学习档案 · 今日 '+pending().length;
   read('openArchive').title=warning||'打开学习档案与到期复习';
 }
 const status=()=>warning||'本机浏览器保存 · 同一浏览器和网址共用一份档案';
 function mark(t,k,i,ok,id){
   if(document.body.classList.contains('on-board'))return;
   const l=state.lessons[k]??={topic:t,total:0,correct:0,mask:0,last:day()};
   l.last=day();
   if(i!==null)l.mask|=1<<i;
   else{
     const a=state.attempts[id]??={first:ok,correct:0,total:0};
     a.total++;l.total++;
     if(ok){a.correct++;l.correct++}
   }
   save();
 }
 function record(r,prev){
   if(r){
     const today=day(),advance=r.fixed&&prev?.fixed;
     r.stage=advance?Math.min(intervals.length-1,prev.stage+Number(today>=prev.due)):0;
     r.due=advance&&today<prev.due?prev.due:today+(r.fixed?intervals[r.stage]:0);
     state.errors[[r.topic,r.kind,r.index].join('/')]=r;
   }
 }
 function download(name,src,type){
   const a=document.createElement('a'),url=URL.createObjectURL(new Blob([src],{type}));
   a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 function rubric(type,key,i,detail,field,onChange){
   const [first,second,sample]=lab.Rubrics[type][key][i];
   const box=document.createElement('div');box.className='scale-card';
   const id=[type,key,i].join('/');
   const example=document.createElement('p');
   example.textContent='模拟作答 · 1 / 2 分　“'+sample+'”　已体现第 1 点。还应补充第 2 点。';
   const output=document.createElement('strong');
   const saved=state.writing[id]||{text:'',bits:0};
   const checks=[first,second].map((point,j)=>{
     const row=document.createElement('label'),input=document.createElement('input');
     input.type='checkbox';input.checked=!!(saved.bits&(1<<j));
     if(field)row.append(input);
     row.append((j+1)+'　'+point+'（1 分）');box.append(row);return input;
   });
   box.append(example);detail.append(box);
   if(!field)return;
   field.maxLength=4000;field.value=saved.text;
   box.append(output);
   function update(store){
     const has=!!field.value.trim();
     checks.forEach(c=>c.disabled=!has);
     const bits=Number(checks[0].checked)+2*Number(checks[1].checked);
     output.textContent=has?'自评 '+checks.filter(c=>c.checked).length+' / 2 分 · 按点勾选，等价论证可得分':'先写作答，再逐点自评';
     if(store){
       if(field.value)state.writing[id]={text:field.value,bits};
       else delete state.writing[id];
       save();
     }
     onChange?.(bits===3);
   }
   checks.forEach(c=>c.onchange=()=>update(true));
   field.addEventListener('input',()=>{checks.forEach(c=>c.checked=false);update(true)});
   update(false);
 }
 function archive(ui){
   const {make,button,body,openBook,titles,jump,review,retry}=ui;
   openBook('学习档案',status());
   const lessons=Object.entries(state.lessons).sort((a,b)=>b[1].last-a[1].last);
   const due=pending().sort((a,b)=>a.due-b.due),all=Object.values(state.errors);
   const rows=lessons.map(x=>x[1]),total=rows.reduce((s,l)=>s+l.total,0);
   const metrics=make('div',undefined,'archive-stats');
   for(const [name,value] of [['浏览课次',rows.filter(l=>l.mask).length+' / '+Object.keys(lab.Lessons.lessons).length],['六步已看',rows.filter(x=>x.mask===63).length+' 课'],['客观题答对',rows.reduce((s,l)=>s+l.correct,0)+' / '+total],['待订正或到期',due.length+' 题']]){
     const item=make('div');item.append(make('small',name),make('strong',value));metrics.append(item);
   }
   const actions=make('div',undefined,'book-controls');
   const next=button('开始复习',()=>retry(due[0]),'ink');next.disabled=!due.length;
   const future=all.filter(r=>r.due>day()).sort((a,b)=>a.due-b.due)[0];
   actions.append(next,button('学习地图',ui.openMap),button('全部错题 · '+all.length,review),make('span',future?'下次到期 '+date(future.due):''));
   body.append(metrics,actions,make('p','答错当天订正。答对后依次间隔 1、3、7、14、30 天，到期答对再延长，之后每 30 天复习。提前练习不顺延，答错从当天重来。按本机日历计算。','book-note'));
   const controls=make('details'),tools=make('div',undefined,'book-controls'),notice=make('output');
   controls.append(make('summary','备份、恢复与清除'),make('p','JSON 备份含个人作答。换设备、换端口或清理浏览器前请先导出。恢复将替换整份档案。请勿在共用设备上填写个人信息。课堂重复测量仅本页暂存。'));
   const file=make('input');file.type='file';file.accept='.json';file.hidden=true;
   function replace(d){
     try{
       if(localStorage.getItem(storageKey)!==snapshot)throw Error();
       if(d)localStorage.setItem(storageKey,JSON.stringify(d));else localStorage.removeItem(storageKey);
       location.reload();
     }catch{notice.textContent='未改写档案。请检查存储权限或刷新后再试。'}
   }
   file.onchange=async()=>{
     const f=file.files[0];file.value='';if(!f)return;
     try{
       if(f.size>5000000)throw Error();
       const d=validate(await f.text());
       if(confirm('用备份中的 '+Object.keys(d.lessons).length+' 课记录替换现有档案并刷新？'))replace(d);
     }catch{notice.textContent='文件格式或版本不符，请选择本应用导出的档案。'}
   };
   tools.append(button('导出档案',()=>download('化学学习档案-'+date(day())+'.json',JSON.stringify(state),'application/json')),button('恢复备份',()=>file.click()),file,
     button('清除本机档案',()=>{if(confirm('清除本机全部学习记录、草稿和错题并刷新？此操作无法撤销。'))replace(null)}));
   controls.append(tools,notice);body.append(controls);
   const select=make('select'),list=make('div'),filters=make('div',undefined,'book-controls');
   select.setAttribute('aria-label','档案专题');
   for(const [t,title] of Object.entries({'': '全部专题',...titles})){
     const o=make('option',title);o.value=t;select.append(o);
   }
   const headings=['课次记录','开放题','复习计划'];let show=0;
   function paint(){
     list.replaceChildren();
     const t=select.value;
     [...filters.querySelectorAll('button')].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===show)));
     function row(meta,name,details,label,act){
       const a=make('article');
       a.append(make('small',meta),make('h3',name),make('p',details),button(label,act));list.append(a);
     }
     if(!show){
       for(const [k,l] of lessons){
         if(t&&l.topic!==t)continue;
         const m=['提问','观察','证据','解释','辨析','自测'].filter((_,i)=>l.mask&(1<<i));
         row(titles[l.topic]+' · '+date(l.last),lab.Lessons.lessons[k][0],(m.length?'看过 '+m.join('、'):'尚未浏览六步')+'　客观题答对 '+l.correct+' / '+l.total+' 次','回到本课',()=>jump(l.topic,k));
       }
     }else if(show===1){
       for(const [id,v] of Object.entries(state.writing)){
         const [type,k,i]=id.split('/'),cross=type==='cross',topic=cross?k:lab.Courses.records[k].topic;
         if(t&&topic!==t)continue;
         const q=(cross?lab.Fieldbook.cases[k].items:lab.Courses.records[k].task.open)[i][0];
         row(titles[topic]+' · 自评 '+[0,1,1,2][v.bits]+' / 2 分',q,v.text,'继续作答',()=>ui.write(topic,cross?groups[k][0]:k,cross,+i));
       }
     }else for(const r of all.sort((a,b)=>a.due-b.due)){
       if(t&&r.topic!==t)continue;
       row(titles[r.topic]+' · '+date(r.due),r.question,r.fixed?'复习间隔 '+intervals[r.stage]+' 天':'待订正',r.due<=day()?'现在复习':'提前练习',()=>retry(r));
     }
     if(!list.children.length)list.append(make('p','暂无对应记录。完成本课学习后再来查看。','signal'));
   }
   select.onchange=paint;
   filters.append(select,...headings.map((h,i)=>button(h,()=>{show=i;paint()})));
   body.append(filters,make('p','看过步骤不代表掌握。客观题按作答次数统计，含重复练习，开放题单独自评。','book-note'),list);paint();
 }
 const ledger=new Map(Object.entries(state.errors));
 badge();
 window.addEventListener('pageshow',badge);
 document.addEventListener('visibilitychange',badge);
 lab.Portfolio={ledger,status,mark,record,rubric,download,archive,
   hasAttempt:id=>Object.hasOwn(state.attempts,id),
   evidence(t){
     const rows=groups[t].map(k=>state.lessons[k]).filter(Boolean);
     const items=Object.entries(state.attempts).filter(([id])=>id.startsWith(t+'/'));
     const attempts=rows.reduce((n,l)=>n+l.total,0);
     const essays=Object.entries(state.writing).filter(([id,v])=>{
       const [type,k]=id.split('/');
       return v.text.trim()&&(type==='cross'?t===k:groups[t].includes(k));
     });
     const errors=Object.values(state.errors).filter(r=>r.topic===t).sort((a,b)=>Number(a.fixed)-Number(b.fixed)||a.due-b.due);
     const due=errors.filter(r=>r.due<=day());
     const fresh=items.filter(([id,a])=>id.includes('/variant/')&&a.first).length;
     const first=items.filter(([,a])=>a.first).length;
     const legacy=Math.max(0,attempts-items.reduce((n,[,a])=>n+a.total,0));
     const label=errors.some(r=>!r.fixed)?'待订正':due.length?'到期复习':fresh?'新题首答正确':
       attempts||essays.length||errors.length?'证据不足':'未作答';
     return {label,errors,due,attempts,legacy,first,fresh,unique:items.length,visited:rows.filter(l=>l.mask).length,
       essays:essays.length,points:essays.reduce((n,[,v])=>n+[0,1,1,2][v.bits],0)};
   },
   schedule:r=>(r.due<=day()?'今日复习':'下次复习 '+date(r.due)),
   clear(){ledger.clear();state.errors={};save()},
   remove(type,k){for(const i of [0,1])delete state.writing[[type,k,i].join('/')];save()}};
})(window.ChemLab);

