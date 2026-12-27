(function (global) {
  'use strict';

  const ChemLab = (global.ChemLab = global.ChemLab || {});
  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobileViewport = () => window.innerWidth <= 820;

  const registry = new Map();
  let activeModule = null;
  let host = null;
  let panelOpen = true;
  let autoRotate = false;
  let lastLegend = '';
  let lastFrame = performance.now();

  const $ = (id) => document.getElementById(id);

  const uiAPI = {
    setHeader(title, subtitle) {
      const h = $('sceneHeading');
      const s = $('sceneSubtitle');
      if (h && h.textContent !== title) {
        h.textContent = title || '';
        host.requestFit();
      }
      queueMicrotask(() => ChemLab.Lessons.refresh(activeModule.id));
      if (s) s.textContent = subtitle || '';
    },
    setLegend(items) {
      const el = $('stageLegend');
      if (!el) return;
      if (!items || items.length === 0) {
        el.hidden = true;
        return;
      }
      const signature = JSON.stringify(items);
      if (!el.hidden && lastLegend === signature) return;
      lastLegend = signature;
      el.hidden = false;
      el.innerHTML = items.map((it) => {
        return `<span class="legend-item"><i class="swatch" style="background:${it.color};box-shadow:0 0 9px ${it.color}"></i><span>${it.label}</span></span>`;
      }).join('');
      el.scrollLeft = 0;
    },
    setDock(html) {
      const dock = $('stageDock');
      if (!dock) return;
      if (!html) {
        dock.hidden = true;
        dock.innerHTML = '';
        return;
      }
      dock.hidden = false;
      dock.innerHTML = html;
    },
    getPanelMount() {
      return $('panelMount');
    },
    getDockMount() {
      return $('stageDock');
    },
    isPanelOpen() {
      return panelOpen;
    },
    renderTeachCard,
    renderBridgeButton
  };

  function registerModule(mod) {
    if (!mod || !mod.id) return;
    registry.set(mod.id, mod);
  }

  function syncPanelVisibility() {
    const panel = $('sidePanel');
    const btn = $('btnTogglePanel');
    if (panel) panel.classList.toggle('is-collapsed', !panelOpen);
    if (btn) {
      btn.classList.toggle('is-active', panelOpen);
      btn.setAttribute('aria-expanded', String(panelOpen));
    }
    setTimeout(() => {
      if (host) host.resize();
      if (activeModule && activeModule.resize) activeModule.resize();
    }, 30);
  }

  function renderTeachCard(data) {
    if (!data) return '';
    const blocks = [];
    if (data.coreConclusion) {
      blocks.push(`<div class="teach-block"><p class="teach-title">核心结论</p><p>${data.coreConclusion}</p></div>`);
    }
    if (data.microTheory) {
      blocks.push(`<div class="teach-block is-theory"><p class="teach-title">微观机理</p><p>${data.microTheory}</p></div>`);
    }
    if (data.examAndApp) {
      blocks.push(`<div class="teach-block is-exam"><p class="teach-title">易错点与实际应用</p><p>${data.examAndApp}</p></div>`);
    }
    return blocks.length ? `<div class="teach-stack">${blocks.join('')}</div>` : '';
  }

  function renderBridgeButton(containerId, bridge) {
    const container = $(containerId);
    if (!container) return;
    if (!bridge || !bridge.topic) {
      container.innerHTML = '';
      return;
    }
    container.innerHTML = `<button type="button" class="next-bridge"><span>${bridge.label}</span><span>→</span></button>`;
    const btn = container.querySelector('.next-bridge');
    if (btn) {
      btn.addEventListener('click', () => {
        switchTopic(bridge.topic,bridge.options || {});
        if (isMobileViewport()) { panelOpen = false; syncPanelVisibility(); }
        document.querySelector('.topic-tab.is-active').focus({preventScroll:true});
      });
    }
  }

  const nav=document.querySelector('.mode-tabs');
  const existing=Object.fromEntries(Array.from(nav.children,b=>[b.dataset.topic,b.textContent]));
  const extra=Object.keys(ChemLab.Courses.units);
  const titles={...existing,...ChemLab.Courses.units};
  const sets=[Object.keys(existing),extra.slice(0,6),extra.slice(6,12),extra.slice(12)];
  function activateStrip(id){
    if(nav.querySelector('[data-topic="'+id+'"]'))return;
    nav.replaceChildren(...sets.find(group=>group.includes(id)).map(name=>{
      const b=document.createElement('button');
      b.type='button';b.className='topic-tab mode-tab';b.dataset.topic=name;
      b.setAttribute('role','tab');b.textContent=titles[name];
      b.onclick=()=>switchTopic(name);return b;
    }));
    nav.scrollLeft=0;
  }
  function catalog(){
    const dialog=$('catalog'),search=$('catalogSearch'),list=$('catalogList');
    const course=ChemLab.Lessons;
    for(const n of [3,1,2,0]){
      const group=document.createElement('section');
      const h=document.createElement('h3');
      h.textContent=['结构与元素专题','基础与反应原理','结构、有机与实践','综合训练 · 七类原创情境'][n];
      if(n===3)group.dataset.practice='';
      group.append(h);
      sets[n].forEach(id=>{
        const box=document.createElement('div'),heading=document.createElement('h4');
        heading.textContent=titles[id];box.append(heading);
        course.groups[id].forEach(key=>{
          const button=document.createElement('button');
          const label=ChemLab.Courses.records[key]?.title;
          button.textContent=(label?label+' · ':'')+course.lessons[key][0];
          button.dataset.course=key;
          button.dataset.index=(titles[id]+button.textContent+course.lessons[key].join('')+(ChemLab.Courses.records[key]?.stages?.join('')||'')).toLowerCase();
          button.onclick=()=>{
            dialog.close();
            switchTopic(id,course.route(id,key));
            if(isMobileViewport()){panelOpen=false;syncPanelVisibility()}
            nav.querySelector('.is-active').focus({preventScroll:true});
          };
          box.append(button);
        });
        group.append(box);
      });
      list.append(group);
    }
    search.oninput=()=>{
      const term=search.value.trim().toLowerCase();
      for(const b of list.querySelectorAll('button'))b.hidden=!b.dataset.index.includes(term);
      for(const b of list.querySelectorAll('div,section'))b.hidden=!b.querySelector('button:not([hidden])');
      $('catalogEmpty').hidden=!!list.querySelector('button:not([hidden])');
    };
    $('catalogClose').onclick=()=>dialog.close();
    $('catalogOpen').onclick=()=>{
      search.value='';search.oninput();
      list.querySelectorAll('button').forEach(b=>b.classList.toggle('current',b.dataset.course===$('lesson').dataset.lesson));
      dialog.showModal();dialog.scrollTop=0;
    };
  }
  function switchTopic(topicId, options, restoring = false) {
    const next = registry.get(topicId);
    if (!next) return;
    const isSame = activeModule && activeModule.id === topicId;
    if (isSame && !options) return;

    if (activeModule && activeModule.unmount) {
      activeModule.unmount(host, uiAPI);
    }
    host.setClip(false, 100);
    host.clearContent();
    host.setAxesVisible(false);

    activateStrip(topicId);
    activeModule = next;
    lastLegend = '';
    $('sidePanel').scrollTop = 0;
    document.body.dataset.topic = topicId;
    host.requestFit();
    if (location.hash.slice(1).split('/')[0] !== topicId && !restoring) {
      const hash = '#' + topicId;
      if (location.hash) history.pushState(options || null,'',hash);
      else history.replaceState(options || null,'',hash);
    }

    document.querySelectorAll('.topic-tab').forEach((tab) => {
      const on = tab.dataset.topic === topicId;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      if (on) {
        const strip = tab.parentElement;
        const left = tab.getBoundingClientRect().left - strip.getBoundingClientRect().left;
        const center = strip.scrollLeft + left + (tab.offsetWidth-strip.clientWidth)/2;
        strip.scrollTo({left:Math.max(0,center),behavior:prefersReducedMotion?'instant':'smooth'});
      }
    });

    if (activeModule.mount) {
      activeModule.mount(host, uiAPI, options || null);
    }
    if (host) host.resize();
    if (activeModule.resize) activeModule.resize();
  }

  function animate(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    if (activeModule && activeModule.update) {
      activeModule.update(dt, now);
    }
    if (host) host.renderFrame(dt);
    requestAnimationFrame(animate);
  }

  function init() {
    const canvas = $('glCanvas');
    host = new ChemLab.RenderCore.SceneHost(canvas);

    panelOpen = !isMobileViewport();
    syncPanelVisibility();

    document.querySelectorAll('.topic-tab').forEach((tab) => {
      tab.addEventListener('click', () => switchTopic(tab.dataset.topic));
    });

    // A further outward swipe at either boundary must not navigate browser history.
    for (const strip of document.querySelectorAll('.mode-tabs, .stage-legend')) {
      let startX, startY, left;
      strip.addEventListener('touchstart', e => {
        startX=e.touches[0].clientX;
        startY=e.touches[0].clientY;
        left=strip.scrollLeft;
      },{passive:true});
      strip.addEventListener('touchmove', e => {
        if (!e.cancelable || e.touches.length !== 1) return;
        const dx=e.touches[0].clientX-startX;
        if (Math.abs(dx)<=Math.abs(e.touches[0].clientY-startY)) return;
        const end=strip.scrollWidth-strip.clientWidth;
        if ((left<=1 && dx>0) || (left>=end-1 && dx<0)) e.preventDefault();
      },{passive:false});
    }
    const brand = $('brandLink');
    if (brand) {
      brand.addEventListener('click', (e) => {
        e.preventDefault();
        switchTopic('orbitals', {subMode:'atomic',orbitalKey:'dz2'});
        host.controller.reset();
      });
    }

    $('btnResetView').addEventListener('click', () => host.controller.reset());

    $('btnAutoRotate').addEventListener('click', () => {
      autoRotate = !autoRotate;
      host.controller.autoRotate = autoRotate;
      $('btnAutoRotate').classList.toggle('is-active', autoRotate);
      $('btnAutoRotate').setAttribute('aria-pressed', String(autoRotate));
    });

    $('btnTogglePanel').addEventListener('click', () => {
      panelOpen = !panelOpen;
      syncPanelVisibility();
    });

    let lastIsMobile = isMobileViewport();
    window.addEventListener('resize', () => {
      const nowMobile = isMobileViewport();
      if (nowMobile !== lastIsMobile) {
        lastIsMobile = nowMobile;
        panelOpen = !nowMobile;
        syncPanelVisibility();
      }
      host.resize();
      if (activeModule && activeModule.resize) activeModule.resize();
    });

    window.addEventListener('keydown', (e) => {
      if (document.querySelector('dialog[open]'))return;
      if (e.key === 'Escape' && panelOpen && isMobileViewport()) {
        panelOpen=false; syncPanelVisibility(); $('btnTogglePanel').focus();
      }
      if (e.target.closest('input,select,textarea') || (e.key === ' ' && e.target.closest('button,summary'))) return;
      if (e.key === 'r' || e.key === 'R') {
        host.controller.reset();
      } else if (e.key === ' ' && activeModule && activeModule.onSpace) {
        e.preventDefault();
        activeModule.onSpace();
      }
    });

    // 支持 URL hash 直达某个专题（如 #elements / #acidbase / #redox）
    function openRoute(restoring) {
      const [name,key]=location.hash.slice(1).split('/');
      const id=registry.has(name)?name:'orbitals';
      const options=ChemLab.Lessons.route(id,key);
      switchTopic(id,history.state || options,restoring);
    }
    catalog();
    openRoute(false);
    window.addEventListener('popstate', () => openRoute(true));
    const observer = new ResizeObserver(() => host.resize());
    observer.observe($('viewport'));
    document.querySelector('.mode-tabs').addEventListener('keydown',e=>{
      if (!['Home','End','ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      const tabs=Array.from(document.querySelectorAll('.topic-tab'));
      const i=tabs.indexOf(e.target);
      const idx=e.key==='Home'?0:e.key==='End'?tabs.length-1:
        (i+(e.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length;
      tabs[idx].focus({preventScroll:true});
      tabs[idx].click();
    });

    requestAnimationFrame(animate);
  }

  ChemLab.Platform = {
    registerModule,
    switchTopic,
    getHost: () => host,
    topicSets: sets,
    ui: uiAPI
  };

  window.addEventListener('DOMContentLoaded', init);
})(window);
