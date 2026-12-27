(function(lab){
 'use strict';
 const levels=['基础','迁移','综合'],cart=[],bank=[];
 let title='化学分层练习',note='写出判断依据，计算结果请标明单位。';
 function build(titles){
   if(bank.length)return;
   for(const [topic,rows] of Object.entries(lab.Training.bank)){
     const name=titles[topic];
     rows.slice(2).forEach(([q,right,wrong,why],i)=>{
       const reverse=(bank.length+topic.length)%2;
       const choices=reverse?[wrong,right]:[right,wrong];
       bank.push({topic,name,i,q,points:2,lines:['A　'+choices[0],'B　'+choices[1]],key:[(reverse?'B':'A')+'　'+right+'。'+why]});
     });
     const ds=lab.Fieldbook.series[topic],task=lab.Fieldbook.cases[topic];
     const lines=[ds.name+' · '+ds.kind+'（'+ds.unit+'）',
       ds.records.map(([v,u],j)=>'ABC'[j]+'　'+v+' ± '+u).join('　　 '),
       '± 沿用各文献标示范围，不等同于重复测量。附加条件为题设。'];
     const key=[];
     task.items.forEach(([q,a],j)=>{
       const [p1,p2,example]=lab.Rubrics.cross[topic][j];
       lines.push('（'+(j+1)+'）'+q);
       key.push('（'+(j+1)+'）'+a,'各 1 分　'+p1+' / '+p2,'模拟 1 分答案　'+example+'　还需补充第 2 点。');
     });
     bank.push({topic,name,i:2,points:4,q:task.title,lines,key,source:ds.url});
   }
 }
 function sheet(entries,teacher,tag){
   const doc=document.implementation.createHTMLDocument(title);
   doc.documentElement.lang='zh-CN';
   const add=(parent,tag,value,cls)=>{
     const el=doc.createElement(tag);el.textContent=value||'';if(cls)el.className=cls;parent.append(el);return el;
   };
   const meta=add(doc.head,'meta');meta.name='viewport';meta.content='width=device-width,initial-scale=1';
   add(doc.head,'style','@page{size:A4;margin:16mm}*{box-sizing:border-box}body{font:16px/1.65 system-ui,"Microsoft YaHei",sans-serif;color:#123650;max-width:800px;margin:30px auto;padding:0 16px;overflow-wrap:anywhere}article{break-inside:avoid;padding:15px 0;border-top:1px solid #b8cecf}small,a{color:#006b70;font-weight:700}h1,h2,p{margin:5px 0}h2{font-size:1.1em}header{margin-bottom:18px}aside{color:#005d58;border-left:3px solid #008480;padding-left:10px;margin-top:10px}.space{height:54px;border-bottom:1px dotted #b8cecf}@media print{body{margin:0;padding:0;font-size:10.5pt}article{padding:3mm 0}.space{height:16mm}}');
   const h=add(doc.body,'header');
   add(h,'small','高中化学 3D 实验室　/　'+tag+'　·　'+(teacher?'教师讲评':'学生作业'));
   add(h,'h1',title);
   add(h,'p',entries.length+' 题　共 '+sum(entries)+' 分　'+(teacher?'开放题接受等价论证。':'班级 __________　姓名 __________'));
   add(h,'p',note);
   entries.forEach((r,j)=>{
     const row=add(doc.body,'article');
     add(row,'small',r.name+'　·　'+levels[r.i]+'　/　'+r.points+' 分');
     add(row,'h2',(j+1)+'. '+r.q);
     r.lines.forEach((line,k)=>{
       add(row,'p',line);
       if(!teacher&&r.source&&k>=3)add(row,'div','','space');
     });
     if(r.source)add(row,'a','数据来源 · NIST Chemistry WebBook').href=r.source;
     if(teacher){
       const aside=add(row,'aside');
       r.key.forEach(s=>add(aside,'p',s));
     }else if(!r.source)add(row,'p','选择 ______　依据 __________________________________________');
   });
   return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'+doc.head.innerHTML+'</head>'+doc.body.outerHTML+'</html>';
 }
 const sum=rows=>rows.reduce((s,r)=>s+r.points,0);
 function open({body,make,button,openBook,titles},current){
   build(titles);
   openBook('教师组卷','28 专题 · 84 道分层选择 · 28 组数据论证');
   const tools=()=>make('div',undefined,'book-controls');
   const filters=tools(),fields=make('div',undefined,'paper-fields'),group=make('div',undefined,'book-grid'),
     source=make('div'),list=make('div'),tray=make('div'),selected=make('div'),exports=tools(),stats=make('h3'),status=make('output');
   const options=(label,pairs)=>{
     const select=make('select');
     select.setAttribute('aria-label',label);
     for(const [id,name] of pairs){const o=make('option',name);o.value=id;select.append(o)}
     return select;
   };
   const topic=options('出题范围',[['','全部专题'],...Object.entries(titles)]);topic.value=current;
   const level=options('筛选难度',[['','全部难度'],...levels.map((n,i)=>[i,n])]);
   const kind=options('导出版本',[['student','学生版 · 不含答案'],['teacher','教师版 · 含评分']]);
   const search=make('input');search.placeholder='按题干或知识点检索';search.setAttribute('aria-label','检索题库');search.type='search';
   for(const [name,value,len,set] of [['试卷标题',title,46,v=>title=v],['作业要求',note,140,v=>note=v]]){
     const label=make('label',name),input=make('input');input.value=value;input.maxLength=len;input.oninput=()=>set(input.value);label.append(input);fields.append(label);
   }
   function matches(){
     return bank.filter(r=>(!topic.value||r.topic===topic.value)&&(level.value===''||+level.value===r.i)&&[r.name,r.q,...r.lines].join('').toLowerCase().includes(search.value.trim().toLowerCase()));
   }
   function add(rows){for(const r of rows)if(!cart.includes(r))cart.push(r);draw()}
   function move(j,k){const [r]=cart.splice(j,1);cart.splice(k,0,r);draw()}
   function exportFile(i,preview){
     const entries=cart.filter(r=>i===null||i===r.i);
     const teacher=kind.value==='teacher',tag=i===null?'自选卷':levels[i]+'作业';
     const html=sheet(entries,teacher,tag),label=tag+' · '+(teacher?'教师版':'学生版');
     if(preview){
       const frame=make('iframe');frame.title=label;frame.srcdoc=html;frame.className='paper-preview';
       const area=make('div',undefined,'paper-area');
       const back=button('返回组卷',()=>{area.remove();editor.hidden=false;backTo.focus()});
       const bar=tools(),print=button('打印 / 保存 PDF',()=>frame.contentWindow.print(),'ink');
       print.disabled=true;frame.onload=()=>print.disabled=false;
       bar.append(back,print,make('strong',label));area.append(bar,frame);editor.hidden=true;body.append(area);back.focus();
     }else{
       lab.Portfolio.download((title.trim()||'化学')+'-'+label+'.html',html,'text/html;charset=utf-8');
       status.textContent='已生成 '+label+'，共 '+entries.length+' 题。打开文件即可离线阅读或打印。';
     }
   }
   const backTo=button('预览与打印',()=>exportFile(null,true));
   const save=button('导出整卷',()=>exportFile(null,false),'ink');
   const separate=levels.map((n,i)=>button(n+'作业',()=>exportFile(i,false)));
   const addAll=button('加入筛选结果',()=>add(matches()),'ink');
   function draw(){
     status.textContent='';
     const rows=matches();addAll.textContent='加入筛选结果 · '+rows.filter(r=>!cart.includes(r)).length;addAll.disabled=rows.every(r=>cart.includes(r));
     list.replaceChildren();selected.replaceChildren();
     for(const r of rows){
       const row=make('article'),btn=button(cart.includes(r)?'已选':'加入',()=>add([r]));
       btn.disabled=cart.includes(r);
       const detail=make('details');detail.append(make('summary',r.q),...r.lines.map(line=>make('p',line)));
       row.append(make('small',r.name+' · '+levels[r.i]+' · '+(r.source?'论证':'选择')+' '+r.points+' 分'),detail,btn);list.append(row);
     }
     if(!rows.length)list.append(make('p','没有匹配的题目，试试更换专题或关键词。'));
     stats.textContent='已选 '+cart.length+' 题　共 '+sum(cart)+' 分';
     if(!cart.length)selected.append(make('p','从题库加入题目，或一键加入当前专题的三档作业。','book-note'));
     cart.forEach((r,j)=>{
       const row=make('article'),bar=tools(),up=button('上移',()=>move(j,j-1)),down=button('下移',()=>move(j,j+1));
       up.disabled=!j;down.disabled=j===cart.length-1;
       bar.append(up,down,button('移除',()=>{cart.splice(j,1);draw()}));
       row.append(make('small',(j+1)+'　'+r.name+' · '+levels[r.i]+' · '+r.points+' 分'),make('p',r.q),bar);selected.append(row);
     });
     backTo.disabled=save.disabled=!cart.length;
     separate.forEach((b,i)=>{const n=cart.filter(r=>r.i===i).length;b.textContent=levels[i]+'作业 · '+n;b.disabled=!n});
   }
   const editor=make('div');
   topic.onchange=level.onchange=search.oninput=draw;
   filters.append(topic,level,addAll,button('清空选题',()=>{if(cart.length&&confirm('清空当前试卷的所有选题？')){cart.length=0;draw()}}));
   exports.append(kind,backTo,save,...separate);
   kind.onchange=()=>status.textContent='';
   source.append(make('h3','题库 · 点题干看材料'),list);tray.append(stats,selected);
   list.className=selected.className='paper-scroll';
   status.setAttribute('role','status');
   group.append(source,tray);
   editor.append(fields,filters,search,group,exports,status,make('p','分层导出仅包含已选的对应难度题目。文件为可打印的独立 HTML，试卷选择仅在本页保留。','book-note'));
   body.append(editor);draw();
 }
 lab.Composer={open};
})(window.ChemLab);

