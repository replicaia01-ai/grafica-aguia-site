document.documentElement.classList.add("js");

// Load with defer. One picture and one .other button per choice, in order.
// Keep focus on the labels. The prints can move without reordering the DOM.
(() => {
  if (customElements.get('taste-fan')) return;

  class TasteFan extends HTMLElement {
    connectedCallback() {
      const root = this.parentElement, reduce = matchMedia('(prefers-reduced-motion: reduce)');
      const abort = new AbortController(), options = {signal:abort.signal};
      const flight = new Map(), css = el => getComputedStyle(el);
      let cards, buttons, slots, index;
      function settle() {
        for (const a of flight.values()) a.cancel();
        flight.clear();
      }
      const sync = () => {
        const prints = [...this.children];
        const keys = [...root.querySelectorAll(':scope > .other button')];
        if (cards && cards.length === prints.length && buttons.length === keys.length &&
            prints.every((p,i) => p === cards[i] && keys[i] === buttons[i])) return;
        settle();
        cards = prints;
        buttons = keys;
        slots = null;
        if (cards.length < 2 || cards.length > 6 || buttons.length !== cards.length) return;
        slots = cards.map(p => css(p).getPropertyValue('--ts-slot').trim() || 'none');
        index = buttons.findIndex(b => b.ariaPressed === 'true');
        if (index < 0) index = cards.length - 1;
        slots[cards.length - 1] = slots[index];
        slots[index] = 'none';
        cards.forEach((card,i) => {
          card.style.setProperty('--ts-at',slots[i]);
          card.style.zIndex = i === index ? 1 : 0;
          card.style.cursor = i === index ? '' : 'pointer';
          buttons[i].ariaPressed = String(i === index);
        });
      };
      this.choose = (next, immediate = false) => {
        if (!slots || !Number.isInteger(next) || !buttons[next] || buttons[next].matches(':disabled,[aria-disabled=true]') || next === index) return;
        const previous = index, side = slots[next].includes('(-') ? -1 : 1;
        const animate = !immediate && !reduce.matches && cards[next].animate;
        // Read the whole exchange before cancelling it. A fast third choice
        // sends the first print home, behind both prints still in play.
        const interrupted = animate && [...flight.values()].some(a => a.playState !== 'finished');
        const from = animate && cards.map((card,i) => {
          if (i !== next && i !== previous && !(interrupted && flight.has(card))) return;
          return css(card).transform;
        });
        settle();
        slots[previous] = slots[next];
        slots[next] = 'none';
        index = next;
        for (const i of [next,previous]) {
          const card = cards[i], front = i === next;
          card.style.setProperty('--ts-at',slots[i]);
          card.style.zIndex = front ? 1 : 0;
          card.style.cursor = front ? '' : 'pointer';
          buttons[i].ariaPressed = String(front);
        }
        if (animate) {
          const ease = 'cubic-bezier(.23,1,.32,1)';
          const to = from.map((point,i) => point && css(cards[i]).transform);
          // If the prints are already apart, settle directly instead of
          // throwing them across the stack a second time.
          from.forEach((point,i) => {
            if (!point) return;
            const card = cards[i], front = i === next;
            if (interrupted) {
              if (point !== to[i]) flight.set(card,card.animate(
                [{transform:point},{transform:to[i]}],{duration:160,easing:ease}
              ));
              return;
            }
            // Separate the two prints before exchanging their depth.
            const sign = front ? side : -side;
            const out = 'translateX('+sign*24+'cqi) rotateY('+sign*42+'deg) scale(.8)';
            const start = front ? 2 : 3;
            flight.set(card,card.animate([
              {transform:point,zIndex:start,easing:ease},
              {transform:out,zIndex:start,offset:.34},
              {transform:out,zIndex:front?3:2,offset:.35,easing:ease},
              {transform:to[i],zIndex:front?3:2}
            ],280));
          });
        }
        this.dispatchEvent(new CustomEvent('fanchange',{bubbles:true,detail:{index}}));
      };
      root.addEventListener('click',e => {
        const button = buttons.findIndex(b => b.contains(e.target));
        if (button >= 0) this.choose(button,e.isTrusted && !e.detail);
        else if (slots) {
          const i = cards.findIndex(c => c.contains(e.target));
          if (i >= 0 && i !== index) buttons[i].click();
        }
      },options);
      reduce.addEventListener('change',settle,options);
      const observer = new MutationObserver(sync);
      observer.observe(root,{childList:true,subtree:true});
      const size = new ResizeObserver(settle);
      size.observe(this);
      this.release = () => { settle(); observer.disconnect(); size.disconnect(); abort.abort(); };
      sync();
    }
    disconnectedCallback() { this.release(); this.release = this.choose = null; }
    select(i) { this.choose?.(i); }
  }

  customElements.define('taste-fan',TasteFan);
})();

(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  let lang = 'pt';
  try { if (localStorage.getItem('ga-lang') === 'en' || location.hash === '#en') lang = 'en'; } catch (e) {}
  const T = (pt, en) => lang === 'en' ? en : pt;

  /* guarda os textos originais antes de qualquer transformação */
  $$('[data-en]').forEach(el => { el.dataset.pt = el.innerHTML; });
  $$('[data-en-ph]').forEach(el => { el.dataset.ptPh = el.placeholder; });
  $$('[data-en-aria]').forEach(el => { el.dataset.ptAria = el.getAttribute('aria-label') || ''; });
  $$('[data-en-alt]').forEach(el => { el.dataset.ptAlt = el.alt; });

  /* menu */
  const btn = $('#menuBtn'), dr = $('#drawer'), menuTxt = $('#menuTxt');
  const setMenu = open => { btn.setAttribute('aria-expanded', open); dr.classList.toggle('open', open); dr.setAttribute('aria-hidden', !open); menuTxt.textContent = open ? T('Fechar', 'Close') : 'Menu'; frame(); };
  btn.addEventListener('click', () => setMenu(btn.getAttribute('aria-expanded') !== 'true'));
  dr.querySelectorAll('a').forEach((a, i) => { a.style.transitionDelay = (i * 50 + 80) + 'ms'; a.addEventListener('click', () => setMenu(false)); });
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* linhas da hero */
  const mk = (box, n, f) => { for (let i = 0; i < n; i++) { const el = document.createElement('i'); f(el, i); el.style.animationDelay = (i * .25) + 's'; box.appendChild(el); } };
  mk($('.lines.l'), 20, (el, i) => { el.style.width = (60 + i * 10) + 'px'; el.style.height = (22 + i * 3) + '%'; el.style.setProperty('--t', 'translateY(-50%)'); el.style.transform = 'translateY(-50%)'; el.style.transformOrigin = 'left center'; });
  mk($('.lines.r'), 20, (el, i) => { el.style.width = (60 + i * 10) + 'px'; el.style.height = (22 + i * 3) + '%'; el.style.setProperty('--t', 'translateY(-50%)'); el.style.transform = 'translateY(-50%)'; el.style.transformOrigin = 'right center'; });
  mk($('.lines.t'), 20, (el, i) => { el.style.height = (40 + i * 8) + 'px'; el.style.width = (30 + i * 4) + '%'; el.style.setProperty('--t', 'translateX(-50%)'); el.style.transform = 'translateX(-50%)'; el.style.transformOrigin = 'center top'; });

  /* luz do cursor na hero */
  const hero = $('#hero');
  if (!reduce) hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); hero.style.setProperty('--mx', (e.clientX - r.left) + 'px'); hero.style.setProperty('--my', (e.clientY - r.top) + 'px'); });

  /* letreiros */
  const fillTrack = (el, items) => { const row = items.map(t => `<span>${t}</span>`).join(''); el.innerHTML = row.repeat(4); };
  const tracks = () => {
    fillTrack($('#tk'), T(['Livros de arte', 'Cardápios', 'Caixas especiais', 'Corte a laser', 'Convites', 'Papelaria corporativa', 'Hotstamping', 'Serigrafia', 'Tipografia tradicional', 'Encadernação artesanal'],
                          ['Art books', 'Menus', 'Luxury boxes', 'Laser cutting', 'Invitations', 'Corporate stationery', 'Gold foil', 'Screen printing', 'Letterpress', 'Handcrafted binding']));
    fillTrack($('#tr'), T([
      '“Carinho e cuidado com o material”<em>Marcelo</em>', '“Impecáveis”<em>Ana</em>', '“Serviço ficou impecável”<em>Thay</em>',
      '“Trabalhos gráficos perfeitos”<em>Ricardo</em>', '“Preços super competitivos”<em>Google</em>', '“Uma gráfica show”<em>Luiz H.</em>'], [
      '“Care with every material”<em>Marcelo</em>', '“Flawless”<em>Ana</em>', '“The work came out flawless”<em>Thay</em>',
      '“Perfect print work”<em>Ricardo</em>', '“Super competitive prices”<em>Google</em>', '“A great print shop”<em>Luiz H.</em>']));
  };

  /* palavras entrando uma a uma */
  const splitWords = el => { el.innerHTML = el.textContent.trim().split(/\s+/).map((w, i) => `<span class="w" style="transition-delay:${i * 70}ms">${w}</span>`).join(' '); };

  /* odômetro */
  $$('.odo').forEach(el => {
    const digits = el.dataset.to.split('');
    el.innerHTML = digits.map(() => `<span class="reel">${[...Array(10).keys()].map(n => `<span>${n}</span>`).join('')}</span>`).join('') + (el.closest('.story') ? '<span class="plus">+</span>' : '');
  });
  const runOdo = el => el.querySelectorAll('.reel').forEach((r, i) => { r.style.transitionDelay = (i * 150) + 'ms'; r.style.transform = `translateY(-${el.dataset.to[i]}em)`; });

  /* texto que preenche */
  const fill = $('#fill'); let fw = [];
  const buildFill = () => { fill.innerHTML = fill.textContent.trim().split(/\s+/).map(w => `<span class="f">${w}</span>`).join(' '); fw = [...fill.querySelectorAll('.f')]; };

  /* idioma */
  const names = ['Cartões', 'Catálogos', 'Caixas', 'Projetos especiais', 'Cardápios', 'Livros'];
  const namesEn = { 'Livros para TCC': 'thesis books', 'Sacolas e papel de seda personalizados': 'custom bags and tissue paper', 'Papelaria corporativa completa': 'complete corporate stationery', 'Adesivos em papel e vinil': 'paper and vinyl stickers', 'Banners e comunicação visual': 'banners and visual communication', 'Displays com QR Code em madeira, acrílico e PVC': 'QR code displays in wood, acrylic and PVC', 'Papel personalizado para frituras e gordura': 'custom grease-proof paper for fried foods', 'DTF UV e DTF têxtil': 'UV DTF and textile DTF', 'Caixas': 'boxes', 'Projetos especiais': 'special projects', 'Cartões': 'cards', 'Catálogos': 'catalogs', 'Cardápios': 'menus', 'Livros': 'books', 'Convites': 'invitations', 'Outro material': 'something else' };
  let curPiece = 5;
  function applyLang(first) {
    document.documentElement.lang = T('pt-BR', 'en');
    document.title = T('Gráfica Águia · Impressão de alto padrão em São Paulo', 'Gráfica Águia · High-end printing in São Paulo');
    $$('[data-en]').forEach(el => { el.innerHTML = lang === 'en' ? el.dataset.en : el.dataset.pt; });
    $$('[data-en-ph]').forEach(el => { el.placeholder = lang === 'en' ? el.dataset.enPh : el.dataset.ptPh; });
    $$('[data-en-aria]').forEach(el => { el.setAttribute('aria-label', lang === 'en' ? el.dataset.enAria : el.dataset.ptAria); });
    $$('[data-en-alt]').forEach(el => { el.alt = lang === 'en' ? el.dataset.enAlt : el.dataset.ptAlt; });
    $('#langBtn').textContent = T('EN', 'PT');
    $('#langBtn').setAttribute('aria-label', T('Ver o site em inglês', 'Ver o site em português'));
    menuTxt.textContent = btn.getAttribute('aria-expanded') === 'true' ? T('Fechar', 'Close') : 'Menu';
    $$('.split, .split-w').forEach(el => { splitWords(el); if (!first) el.classList.add('on'); });
    buildFill(); tracks();
    if (!first) { const keep = tipo.value; setPiece(curPiece); tipo.value = keep; render(); drawCap(); frame(); setPaused(document.documentElement.classList.contains('paused')); }
  }
  $('#langBtn').addEventListener('click', () => {
    lang = lang === 'en' ? 'pt' : 'en';
    try { localStorage.setItem('ga-lang', lang); } catch (e) {}
    applyLang(false);
  });
  applyLang(true);

  /* aparecer ao rolar */
  const targets = $$('.rv, .split, .split-w, .odo');
  if (reduce || !('IntersectionObserver' in window)) { targets.forEach(el => { el.classList.add('on'); if (el.classList.contains('odo')) runOdo(el); }); }
  else {
    const io = new IntersectionObserver(es => es.forEach(x => { if (!x.isIntersecting) return; x.target.classList.add('on'); if (x.target.classList.contains('odo')) runOdo(x.target); io.unobserve(x.target); }), { threshold: .2, rootMargin: '0px 0px -6% 0px' });
    targets.forEach(el => io.observe(el));
  }

  /* rolagem: cartas e preenchimento */
  const cards = $$('.card');
  const clamp = v => Math.max(0, Math.min(1, v));
  let ticking = false;
  const pending = new Set(targets);
  function sweep(){ const vh=innerHeight; for (const el of pending){ const r=el.getBoundingClientRect(); if (r.top < vh*0.92 && r.bottom > -vh) { el.classList.add('on'); if (el.classList.contains('odo')) runOdo(el); pending.delete(el);} } }
  function frame() {
    ticking = false;
    const vh = innerHeight;
    if (!reduce) {
      cards.forEach((c, i) => {
        const next = cards[i + 1]; if (!next) return;
        const r = c.getBoundingClientRect(), nr = next.getBoundingClientRect();
        const p = clamp((r.bottom - nr.top) / r.height);
        c.style.transform = `scale(${1 - p * .06})`;
        c.querySelector('.shade').style.opacity = p * .18;
      });
    }
    sweep();
    const st = document.getElementById('historia').getBoundingClientRect().top, vt = document.getElementById('visita').getBoundingClientRect().top;
    const lx = document.getElementById('acabamentos').getBoundingClientRect();
    document.getElementById('nav').classList.toggle('scrolled', scrollY > 40);
    document.getElementById('nav').classList.toggle('dark', ((st < 40 && vt > 40) || (lx.top < 40 && lx.bottom > 40)) && !dr.classList.contains('open'));
    const fr = fill.getBoundingClientRect();
    const fp = reduce ? 1 : clamp((vh * .85 - fr.top) / (fr.height + vh * .45));
    const k = fp * (fw.length + 3);
    fw.forEach((w, i) => { w.classList.toggle('done', i < k - 3); w.classList.toggle('near', i >= k - 3 && i < k); });
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
  addEventListener('resize', frame);
  addEventListener('load', frame);
  setTimeout(frame, 600);

  /* comparação tela × papel */
  const paperEl = $('#paper'), rng = $('#rng'), bS = $('#bScreen'), bP = $('#bPaper'), cap = $('#cmpCap'), stage = $('#stage');
  let cur = 0, anim = 0;
  function drawCap() {
    cap.textContent = cur >= 50
      ? T('No papel, as cores são formadas por tinta; por isso, o arquivo é ajustado antes da impressão.', 'On paper, colors are made of ink; therefore, the file is adjusted before printing.')
      : T('Na tela, as cores são formadas por luz e tendem a parecer mais vivas.', 'On screen, colors are made of light and tend to look more vivid.');
  }
  const draw = v => {
    cur = v; const r = v * .75;
    paperEl.style.webkitClipPath = paperEl.style.clipPath = `circle(${r}% at 50% 50%)`;
    rng.value = Math.round(v);
    const onP = v >= 50; bS.setAttribute('aria-pressed', !onP); bP.setAttribute('aria-pressed', onP);
    drawCap();
  };
  const go = to => {
    cancelAnimationFrame(anim);
    if (reduce) return draw(to);
    const from = cur, t0 = performance.now(), d = 900;
    const step = t => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); draw(from + (to - from) * e); if (k < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  };
  bS.addEventListener('click', () => go(0));
  bP.addEventListener('click', () => go(100));
  rng.addEventListener('input', () => { cancelAnimationFrame(anim); draw(+rng.value); });
  let drag = null;
  stage.addEventListener('pointerdown', e => { drag = { x: e.clientX, v: cur, moved: false }; });
  addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 6) { drag.moved = true; cancelAnimationFrame(anim); draw(Math.max(0, Math.min(100, drag.v + dx / stage.clientWidth * 140))); } });
  addEventListener('pointerup', () => { if (drag && !drag.moved) go(cur >= 50 ? 0 : 100); drag = null; });
  addEventListener('pointercancel', () => { drag = null; });
  draw(0);
  let shown = false;
  addEventListener('scroll', () => { if (shown) return; const r = stage.getBoundingClientRect(); if (r.top < innerHeight * .6 && r.bottom > 0) { shown = true; setTimeout(() => go(100), 300); } }, { passive: true });

  /* peças + orçamento */
  const fan = $('taste-fan'), tipo = $('#tipo'), pieces = [...fan.children], echo = $('#echo');
  const v = id => document.getElementById(id).value.trim(), msg = $('#msg');
  function render() {
    const piece = lang === 'en' ? (namesEn[tipo.value] || tipo.value) : tipo.value;
    const lines = [T('Prezados, gostaria de solicitar um orçamento.', 'Dear Gráfica Águia team, I would like to request a quote.'), '', T('Produto: ', 'Product: ') + piece];
    if (v('qtd')) lines.push(T('Quantidade: ', 'Quantity: ') + v('qtd'));
    if (v('tam')) lines.push(T('Tamanho: ', 'Size: ') + v('tam'));
    if (v('prazo')) lines.push(T('Prazo: ', 'Deadline: ') + v('prazo'));
    if (v('obs')) lines.push(T('Detalhes: ', 'Details: ') + v('obs'));
    msg.textContent = lines.join('\n');
    $('#wa').href = 'https://wa.me/5511994867151?text=' + encodeURIComponent(msg.textContent);
  }
  function setPiece(i) {
    curPiece = i; const n = names[i];
    const label = T('Solicitar orçamento de ' + n.toLowerCase(), 'Request a quote for ' + namesEn[n]);
    for (const id of ['cta', 'cta2']) document.getElementById(id).textContent = label;
    tipo.value = n; render();
    echo.innerHTML = ''; const c = pieces[i].cloneNode(true); c.removeAttribute('loading'); c.removeAttribute('role'); c.classList.remove('piece'); echo.appendChild(c); if (c.tagName === 'VIDEO') { c.muted = true; c.play && c.play().catch(() => {}); }
  }
  fan.addEventListener('fanchange', e => setPiece(e.detail.index));
  tipo.addEventListener('change', () => { const i = names.indexOf(tipo.value); if (i >= 0) fan.select(i); else render(); });
  $('#f').addEventListener('input', render);
  $$('.more-t').forEach(t => t.addEventListener('click', () => {
    tipo.value = t.dataset.tipo; render();
    document.getElementById('orcamento').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    setTimeout(() => tipo.focus({ preventScroll: true }), reduce ? 0 : 700);
  }));
  $('#copy').addEventListener('click', async e => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText(msg.textContent); b.textContent = T('Mensagem copiada', 'Message copied'); }
    catch (err) { b.textContent = T('Selecione e copie o texto', 'Select and copy the text'); }
    setTimeout(() => b.textContent = T('Copiar mensagem', 'Copy message'), 2200);
  });
  setPiece(5);

  /* dados legais da empresa: preencher aqui */
  const COMPANY = { razao: 'Razão social a informar', cnpj: '61.151.858/0001-41', email: 'e-mail a informar' };
  $$('[data-field]').forEach(el => { el.textContent = COMPANY[el.dataset.field]; if (/informar/.test(COMPANY[el.dataset.field])) el.classList.add('pend'); });

  /* documentos legais em janelas */
  let lastFocus = null;
  const openDoc = id => {
    const d = document.getElementById(id); if (!d || d.tagName !== 'DIALOG') return false;
    $$('dialog[open]').forEach(x => x.close());
    lastFocus = lastFocus || document.activeElement;
    try { d.showModal(); } catch (e) { d.setAttribute('open', ''); }
    d.querySelector('.legal-in').scrollTop = 0; d.querySelector('h2').setAttribute('tabindex', '-1'); d.querySelector('h2').focus();
    return true;
  };
  $$('dialog.legal').forEach(d => {
    d.addEventListener('close', () => { if (location.hash === '#' + d.id) history.replaceState(null, '', location.pathname + location.search); if (lastFocus && !$$('dialog[open]').length) { lastFocus.focus(); lastFocus = null; } });
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.querySelector('[data-close]').addEventListener('click', () => d.close());
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute('href').slice(1);
    if (document.getElementById(id)?.tagName === 'DIALOG') { e.preventDefault(); if (a.closest('.drawer')) setMenu(false); openDoc(id); try { history.replaceState(null, '', '#' + id); } catch (err) {} }
  });
  const fromHash = () => { const id = location.hash.slice(1); if (id) openDoc(id); };
  addEventListener('hashchange', fromHash); fromHash();

  /* pausar animações (WCAG 2.2.2) */
  const pauseBtns = $$('.pause-btn');
  const setPaused = on => {
    document.documentElement.classList.toggle('paused', on);
    pauseBtns.forEach(b => { b.setAttribute('aria-pressed', on); b.textContent = on ? T('Retomar animações', 'Resume animations') : T('Pausar animações', 'Pause animations'); });
    $$('video').forEach(v => { if (on) v.pause(); else v.play && v.play().catch(() => {}); });
  };
  pauseBtns.forEach(b => b.addEventListener('click', () => setPaused(!document.documentElement.classList.contains('paused'))));
  if (reduce) $$('video').forEach(v => { v.removeAttribute('autoplay'); v.pause(); v.controls = true; });

  /* pedido de direitos do titular */
  const dm = $('#d-msg'), dv = id => document.getElementById(id).value.trim();
  const drender = () => {
    dm.textContent = ['Assunto: Pedido LGPD – ' + dv('d-tipo'), '', 'Olá, Gráfica Águia.', 'Com base no art. 18 da LGPD, faço o seguinte pedido: ' + dv('d-tipo').toLowerCase() + '.', '', 'Nome: ' + (dv('d-nome') || '—'), 'Contato usado com a gráfica: ' + (dv('d-contato') || '—')].concat(dv('d-obs') ? ['Detalhes: ' + dv('d-obs')] : []).join('\n');
    const to = /@/.test(COMPANY.email) ? COMPANY.email : '';
    $('#d-mail').href = 'mailto:' + to + '?subject=' + encodeURIComponent('Pedido LGPD – ' + dv('d-tipo')) + '&body=' + encodeURIComponent(dm.textContent.split('\n').slice(2).join('\n'));
  };
  $('#fd').addEventListener('input', drender); drender();
  $('#d-copy').addEventListener('click', async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(dm.textContent); b.textContent = 'Pedido copiado'; } catch (err) { b.textContent = 'Selecione e copie o texto'; } setTimeout(() => b.textContent = 'Copiar pedido', 2200); });
  frame();
})();
