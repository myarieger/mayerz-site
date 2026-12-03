/* Site Mayerz — formes de décor.
   - Ordinateur : les formes du SVG exporté depuis XD bougent très doucement (enveloppées dans un <g class="fl">).
   - Téléphone  : les VRAIES formes du design web (clonées depuis le SVG) sont reposées, rapetissées, au même endroit
                  (par rapport aux titres) que sur la version web, puis bougent doucement elles aussi.
   - Accueil    : animation d'ouverture du logo (reprise de « Comp 1.mp4 »).
   Le mouvement est désactivé si le visiteur a réduit les animations dans son système (prefers-reduced-motion). */
(function () {
  var REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var MQ = window.matchMedia ? matchMedia('(max-width:860px)') : { matches: false };
  function isMobile() { return MQ.matches; }

  /* petit générateur pseudo-aléatoire stable (même mouvement à chaque visite) */
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function between(a, b) { return a + (b - a) * rnd(); }
  function sign() { return rnd() < .5 ? -1 : 1; }

  var visible = null;
  if ('IntersectionObserver' in window) {
    visible = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('off', !e.isIntersecting); });
    }, { rootMargin: '250px 0px' });
  }
  function watch(el) { if (visible) visible.observe(el); }

  /* ---------- 1. Formes HTML (bulles d'expertises, ronds rouges des titres, cadres de photos…) ---------- */
  /* Une forme collée à une marge de sa section ne doit pas s'en décoller : on bloque le mouvement vers/depuis cette marge */
  function edgeLockHtml(el) {
    var box = el.closest('.page,section,header,footer') || el.parentNode;
    var r = el.getBoundingClientRect(), c = box.getBoundingClientRect();
    function near(ov) { return ov > -12 && ov < 70; }
    return { h: near(c.left - r.left) || near(r.right - c.right), v: near(c.top - r.top) || near(r.bottom - c.bottom) };
  }
  function htmlShapes() {
    if (REDUCED) return;
    var sel = '.dot,.exp,.blobframe .shape';
    document.querySelectorAll(sel).forEach(function (el) {
      var lock = edgeLockHtml(el);
      var big = el.classList.contains('shape') || el.classList.contains('exp');
      var small = el.classList.contains('exp');                           /* bulles d'expertises : petites et serrées, elles bougent peu pour ne pas se chevaucher */
      var amp = small ? between(2.5, 4.5) : big ? between(14, 24) : between(8, 14);
      el.style.setProperty('--dx', (lock.h ? 0 : sign() * amp).toFixed(1) + 'px');
      el.style.setProperty('--dy', (lock.v ? 0 : sign() * amp).toFixed(1) + 'px');
      el.style.setProperty('--r', (lock.h || lock.v ? 0 : sign() * (small ? between(.6, 1.2) : between(1.5, 3.5))).toFixed(2) + 'deg');
      el.style.setProperty('--d', between(9, 15).toFixed(1) + 's');
      el.style.setProperty('--dl', '-' + between(0, 10).toFixed(1) + 's');
      /* .exp : seul le fond bouge (::before) — l'icône et le texte à l'intérieur restent immobiles */
      el.classList.add(el.classList.contains('exp') ? 'fle' : 'flh');
      watch(el);
    });
  }

  /* ---------- 2. Repérer les formes de décor dans le SVG du design web ---------- */
  var NS = 'http://www.w3.org/2000/svg';
  var BG = /^(#fff|#ffffff|#f3ecd6|#f4ecd8|white)$/i;

  function findDecor(svg, k, allowFl) {
    function size(el) { var r = el.getBoundingClientRect(); return { w: r.width / k, h: r.height / k }; }
    function skipped(el) {
      return !!el.closest('defs,clipPath,pattern,mask,foreignObject,a,text,#Instagram,#Facebook,#Mail' + (allowFl ? '' : ',.fl'));
    }
    function paint(el) { var cs = getComputedStyle(el); return { fill: cs.fill, stroke: cs.stroke }; }
    function inCard(el) {                                  /* dans une carte découpée (palette, boutons…) : contenu, pas décor */
      for (var a = el.parentNode; a && a !== svg; a = a.parentNode) {
        if (a.tagName.toLowerCase() === 'g' && a.getAttribute('clip-path')) {
          var z = size(a);
          if (z.w < 1500 && z.h < 1500) return true;
        }
      }
      return false;
    }
    function hasContent(g) { return !!g.querySelector('text,image,foreignObject,a'); }
    function rect(el) {                                    /* position et taille en unités du SVG */
      var r = el.getBoundingClientRect(), s0 = svg.getBoundingClientRect();
      return { x: (r.left - s0.left) / k, y: (r.top - s0.top) / k, w: r.width / k, h: r.height / k };
    }
    function isRedOrBlue(c) {                              /* ronds rouges et traits bleus = décor, pas des icônes */
      var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ''); if (!m) return false;
      var r = +m[1], g = +m[2], b = +m[3];
      return (r > 200 && g < 90 && b < 90) || (b > 120 && r < 90 && g < 90);
    }

    /* grandes formes pleines (les fonds colorés) : servent à repérer les petites icônes dessinées par-dessus */
    var bigs = [];
    svg.querySelectorAll('path,ellipse,circle').forEach(function (l) {
      if (skipped(l) || inCard(l)) return;
      var fa = l.getAttribute('fill') || '';
      if (!fa || fa === 'none' || /^url\(/.test(fa) || BG.test(fa)) return;
      var q = rect(l);
      if (Math.max(q.w, q.h) >= 250 && Math.max(q.w, q.h) <= 1700) bigs.push({ el: l, q: q });
    });
    function isIcon(l, s) {
      if (Math.max(s.w, s.h) > 200) return false;
      if (rect(l).y + s.h / 2 < 200) return false;                         /* étoile de l’en-tête : c’est du décor */
      if (isRedOrBlue(paint(l).stroke)) return false;
      var q = rect(l), cx = q.x + q.w / 2, cy = q.y + q.h / 2;
      return bigs.some(function (b) {
        return b.el !== l && cx > b.q.x && cx < b.q.x + b.q.w && cy > b.q.y && cy < b.q.y + b.q.h;
      });
    }

    var seen = [];
    svg.querySelectorAll('path,ellipse,circle,polygon,rect').forEach(function (leaf) {
      if (skipped(leaf) || inCard(leaf)) return;
      var fillAttr = leaf.getAttribute('fill');
      var inheritedFill = leaf.closest('[fill]') ? leaf.closest('[fill]').getAttribute('fill') : '';
      if (/^url\(/.test(fillAttr || inheritedFill || '')) return;         /* photos / maquettes */
      var p = paint(leaf);
      if (p.fill === 'none' && p.stroke === 'none') return;
      var strokeAttr = leaf.getAttribute('stroke') || (leaf.closest('[stroke]') ? leaf.closest('[stroke]').getAttribute('stroke') : '');
      if (/^#707070$/i.test(strokeAttr)) return;                           /* cadres gris des photos */
      if (BG.test(strokeAttr)) return;                                     /* flèche crème d'un bouton */
      if (/^(circle|ellipse)$/.test(leaf.tagName) && p.fill !== 'none') return;  /* pastilles pleines = palette de couleurs, pas du décor */
      if (BG.test(fillAttr || '') && !leaf.closest('[stroke]')) { var sb = size(leaf); if (sb.w > 300 || sb.h > 300) return; }
      var s = size(leaf);
      if (!s.w && !s.h) return;
      if (s.h > 2500 || (s.w > 1700 && BG.test(fillAttr || ""))) return;   /* fonds de page uniquement (les grandes formes de décor, elles, bougent) */
      if (leaf.tagName === 'rect' && s.w > 200 && s.h > 200) return;       /* cartes / cadres de photos */
      if (isIcon(leaf, s)) return;                                         /* cube, crayon, étiquette, téléphones… posés sur une forme : ils ne bougent pas */
      if (leaf.tagName === 'rect' && leaf.parentNode && leaf.parentNode !== svg && hasContent(leaf.parentNode)) return;  /* cadre d'un logo / d'un texte : reste avec son texte */

      /* unité : la forme, ou son petit groupe (un gribouillis reste d'un seul bloc) */
      var unit = leaf;
      while (unit.parentNode && unit.parentNode !== svg && unit.parentNode.tagName.toLowerCase() === 'g') {
        var par = unit.parentNode;
        if (hasContent(par) || par.getAttribute('clip-path')) break;
        var ps = size(par);
        if (ps.w > 700 || ps.h > 700) break;
        unit = par;
      }
      if (seen.indexOf(unit) > -1) return;
      seen.push(unit);
    });

    /* ne pas garder un élément déjà contenu dans une autre unité */
    seen = seen.filter(function (u) { return !seen.some(function (o) { return o !== u && o.contains(u); }); });
    /* ni filets fins de séparation, ni petites pastilles de légende : ce sont des éléments de contenu, pas des formes de décor */
    seen = seen.filter(function (u) { var q = rect(u); return Math.max(q.w, q.h) >= 30 && Math.min(q.w, q.h) >= 6; });
    /* en-tête : l’étoile et le rond rouge qui indique la page courante restent immobiles */
    seen = seen.filter(function (u) { var q = rect(u); return !(Math.max(q.w, q.h) <= 150 && q.y + q.h / 2 < 220); });
    return { units: seen, rect: rect, size: size, isRedOrBlue: isRedOrBlue, paint: paint };
  }

  /* ---------- 3. Version ordinateur : mouvement doux des formes du SVG ---------- */
  var done = false;
  function svgShapes() {
    if (REDUCED || isMobile()) return;
    var svg = document.querySelector('svg.stage');
    if (!svg || done) return;
    var vb = svg.viewBox.baseVal;
    var sr = svg.getBoundingClientRect();
    if (!vb || !vb.width || !sr.width) return;
    done = true;
    var k = sr.width / vb.width;
    var dec = findDecor(svg, k, false), seen = dec.units, size = dec.size, rect = dec.rect;

    var items = [];
    var rects = seen.map(rect);                                             /* mesuré avant que quoi que ce soit ne bouge */
    seen.forEach(function (unit, idx) {
      var s = size(unit), m = Math.max(s.w, s.h);
      var amp = Math.min(30, 12 + m / 40);                                 /* grandes formes : ~30 unités, petites : ~14 (sur 1920) */
      var rot = Math.max(.9, 3 - m / 450);                                 /* grandes formes : rotation discrète, petites : plus marquée */
      /* forme collée à une marge de la page : elle reste collée (pas de déplacement vers/depuis cette marge, pas de rotation) */
      var q = rects[idx], W = vb.width, H = vb.height;
      function near(ov) { return ov > -12 && ov < 80; }
      var lockH = near(-q.x) || near(q.x + q.w - W), lockV = near(-q.y) || near(q.y + q.h - H);
      var g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'fl');
      g.style.setProperty('--dx', (lockH ? 0 : sign() * between(amp * .6, amp)).toFixed(1) + 'px');
      g.style.setProperty('--dy', (lockV ? 0 : sign() * between(amp * .6, amp)).toFixed(1) + 'px');
      g.style.setProperty('--r', (lockH || lockV ? 0 : sign() * between(rot * .5, rot)).toFixed(2) + 'deg');
      g.style.setProperty('--d', between(9, 15).toFixed(1) + 's');
      g.style.setProperty('--dl', '-' + between(0, 10).toFixed(1) + 's');
      unit.parentNode.insertBefore(g, unit);
      g.appendChild(unit);
      items.push({ g: g, y: q.y, h: q.h });
    });

    /* Pause des formes hors de l'écran — calcul basé sur le défilement (IntersectionObserver est peu fiable sur les éléments SVG dans Safari) */
    var ticking = false;
    function update() {
      ticking = false;
      var s0 = svg.getBoundingClientRect(), kk = s0.width / vb.width;
      if (!kk) return;
      var top = -s0.top / kk - 400, bottom = (innerHeight - s0.top) / kk + 400;
      items.forEach(function (it) { it.g.classList.toggle('off', it.y + it.h < top || it.y > bottom); });
    }
    function onMove() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', onMove, { passive: true });
    window.addEventListener('resize', onMove);
    update();
  }

  /* ---------- 4. Version téléphone : les vraies formes du design web, rapetissées, au même endroit ----------
     Chaque forme du SVG est clonée, réduite à l'échelle (largeur de l'écran ÷ 1920) et posée à la même distance (réduite)
     du titre le plus proche que sur la version web. Les formes du haut de l'accueil restent groupées autour du logo. */
  var SKIP_IDS = ['Path_17', 'Path_18', 'Path_14', 'Path_16'];              /* bulles d'expertises : elles existent déjà en HTML */
  function norm(s) { return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase(); }
  var mobileTimer = null;

  function cleanClone(n) {
    if (n.nodeType !== 1) return;
    n.removeAttribute('id'); n.removeAttribute('clip-path'); n.removeAttribute('mask'); n.removeAttribute('filter');
    if (n.getAttribute('class') === 'fl') n.removeAttribute('class');
    for (var c = n.firstChild; c; c = c.nextSibling) cleanClone(c);
  }
  function chain(unit, svg) {                                              /* la forme + ses groupes parents (transformations, opacité, couleurs héritées) */
    var node = unit.cloneNode(true); cleanClone(node);
    for (var a = unit.parentNode; a && a !== svg; a = a.parentNode) {
      if (a.tagName.toLowerCase() !== 'g') continue;
      if (a.getAttribute('class') === 'fl') continue;
      var c = a.cloneNode(false); cleanClone(c);
      c.appendChild(node); node = c;
    }
    return node;
  }

  function mobileDecor() {
    var flow = document.querySelector('.mobile-flow'), stage = document.querySelector('.desktop-stage');
    var svg = stage && stage.querySelector('svg.stage');
    if (!flow || !svg || !isMobile()) return;
    Array.prototype.forEach.call(document.querySelectorAll('svg.mdecor'), function (e) { e.parentNode.removeChild(e); });
    document.documentElement.classList.remove('mdecor');

    var prevStyle = stage.getAttribute('style');
    stage.style.cssText = 'display:block;position:absolute;left:-12000px;top:0;width:1920px;height:auto;visibility:hidden';
    var built = [];
    try {
      var vb = svg.viewBox.baseVal, k = svg.getBoundingClientRect().width / vb.width;
      if (!k) return;
      var dec = findDecor(svg, k, true), rect = dec.rect, size = dec.size;
      var W = vb.width, H = vb.height;

      /* repères : titres du design web ↔ mêmes titres de la version téléphone */
      var dTexts = Array.prototype.map.call(svg.querySelectorAll('text'), function (t) {
        var r = rect(t), fs = parseFloat(t.getAttribute('font-size')) || 30;
        return { n: norm(t.textContent), fs: fs, y: r.y, c: r.y + fs * .65 };
      }).filter(function (t) { return t.y > 120 && t.n.length >= 3; });
      var fr = flow.getBoundingClientRect(), Wm = flow.clientWidth, Hm = flow.scrollHeight, s = Wm / W;
      function mY(el) { var r = el.getBoundingClientRect(); return r.top - fr.top + r.height / 2; }

      var marks = [{ L: 0, M: 0 }, { L: H, M: Hm }];
      Array.prototype.forEach.call(flow.querySelectorAll('h1,h2,h3,.sec-no,.next strong'), function (el) {
        var n = norm(el.textContent); if (n.length < 3 || !el.getBoundingClientRect().height) return;
        var best = null;
        dTexts.forEach(function (t) {
          var ok = t.n === n || (n.length >= 5 && t.n.indexOf(n) === 0) || (t.n.length >= 5 && n.indexOf(t.n) === 0);
          if (ok && (!best || t.fs > best.fs)) best = t;
        });
        if (best && !marks.some(function (m) { return Math.abs(m.L - best.c) < 5; })) marks.push({ L: best.c, M: mY(el) });
      });

      /* pied de page : le logo MAYERZ du bas du design web ↔ celui de la version téléphone */
      var fLogo = flow.querySelector('.foot-in .logo, footer .logo');
      if (fLogo && fLogo.getBoundingClientRect().height) {
        var mays = dTexts.filter(function (t) { return t.n === 'MAY'; }), erzs = dTexts.filter(function (t) { return t.n === 'ERZ'; });
        var dm = mays.sort(function (a, b) { return b.y - a.y; })[0], de = erzs.sort(function (a, b) { return b.y - a.y; })[0];
        if (dm && de && dm.y > H * .8) marks.push({ L: (dm.y + de.y + de.fs * 1.2) / 2, M: mY(fLogo) });
      }

      /* accueil : les formes du haut (groupe « Mask_Group_1 ») s'organisent autour du logo, dans le bandeau du haut */
      var hero = flow.querySelector('.hero'), logoImg = flow.querySelector('.logo-big'), dLogo = svg.querySelector('#Group_3');
      var heroOK = !!(hero && logoImg && dLogo && svg.querySelector('#Mask_Group_1'));
      var heroTop = heroOK ? hero.getBoundingClientRect().top : 0, heroH = heroOK ? hero.offsetHeight : 0;
      var lr = dLogo ? rect(dLogo) : null, dLogoC = lr ? lr.y + lr.h / 2 : 0;
      var mLogoC = heroOK ? (logoImg.getBoundingClientRect().top + logoImg.getBoundingClientRect().height / 2 - heroTop) : 0;

      function mkSvg(w, h, parent, z) {
        var e = document.createElementNS(NS, 'svg');
        e.setAttribute('class', 'mdecor'); e.setAttribute('aria-hidden', 'true');
        e.setAttribute('width', w); e.setAttribute('height', h); e.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
        e.setAttribute('preserveAspectRatio', 'xMidYMin slice');
        parent.insertBefore(e, parent.firstChild);
        return e;
      }
      var hasSquiggle = !!flow.querySelector('svg.squiggle');
      var isMoiPage = !!(flow.querySelector(".p-head") && flow.querySelector(".expert"));   /* page « Moi » : la vague reste entre le texte et « Mes expertises » */
      /* espaces libres de la page (entre les textes et au-dessus du trait noir du pied de page) : la grande vague bleue y reste coincée */
      var footEl = flow.querySelector('.foot-in'), footY = footEl ? footEl.getBoundingClientRect().top - fr.top : Infinity;
      var obs = Array.prototype.map.call(flow.querySelectorAll('p,h1,h2,h3,.sec-no,.eyebrow,.next,.btn,.exp-row'), function (el) {
        var r = el.getBoundingClientRect(); return { t: r.top - fr.top, b: r.bottom - fr.top };
      }).filter(function (h) { return h.b - h.t > 0; });
      if (footY < Infinity) obs.push({ t: footY, b: footY + 2 });
      obs.sort(function (a, b) { return a.t - b.t; });
      var gaps = [], curEnd = 0;
      obs.forEach(function (o) { if (o.t > curEnd) gaps.push([curEnd, o.t]); curEnd = Math.max(curEnd, o.b); });
      if (Hm > curEnd) gaps.push([curEnd, Hm]);
      var pageSvg = mkSvg(Wm, Hm, flow), heroSvg = heroOK ? mkSvg(Wm, heroH, hero) : null;

      var rects = dec.units.map(rect);
      /* zones des photos / maquettes du design web : une forme posée derrière une photo suit déjà cette photo (cadre de la maquette en HTML) */
      var imgBoxes = Array.prototype.map.call(svg.querySelectorAll('[fill^="url(#pattern"], image'), function (e) { return rect(e); })
        .filter(function (b) { return b.w > 120 && b.h > 120; });
      dec.units.forEach(function (unit, idx) {
        if (SKIP_IDS.indexOf(unit.id) > -1 || SKIP_IDS.indexOf((unit.querySelector('[id]') || {}).id) > -1) return;
        var q = rects[idx], m = Math.max(q.w, q.h), cx = q.x + q.w / 2, cy = q.y + q.h / 2;
        var cs = dec.paint(unit.querySelector('path,ellipse,circle,rect,polygon') || unit);
        if (m <= 110 && /rgb\(2[0-9]{2},\s*[0-9]{1,2},\s*[0-9]{1,2}\)/.test(cs.stroke + cs.fill)) return;   /* ronds rouges des titres : déjà en HTML */
        /* trait bleu des pages projet : le trait bleu HTML (entre la description et les cartes) est au même endroit relatif, sans traverser le texte */
        if (hasSquiggle && q.w < 1200 && cs.fill === 'none' && dec.isRedOrBlue(cs.stroke) && !/rgb\(2[0-9]{2}/.test(cs.stroke)) return;

        var inHero = heroOK && !!unit.closest('#Mask_Group_1');
        if (!inHero && imgBoxes.some(function (b) { return cx > b.x && cx < b.x + b.w && cy > b.y && cy < b.y + b.h; })) return;
        var my, host, hostSvg, hostH;
        if (inHero) {
          my = mLogoC + (cy - dLogoC) * s; hostSvg = heroSvg; hostH = heroH;
        } else {
          var near = marks[0];
          marks.forEach(function (mk) { if (Math.abs(cy - mk.L) < Math.abs(cy - near.L)) near = mk; });
          my = near.M + (cy - near.L) * s; hostSvg = pageSvg; hostH = Hm;
        }
        var mx = cx * s, wpx = q.w * s, hpx = q.h * s;
        /* formes des marges (hors bandeau du haut) : un peu plus vers le bord, comme sur le web où elles dépassent de la colonne de texte sans la recouvrir */
        if (!inHero) { if (cx < W * .18) mx -= wpx * .3; else if (cx > W * .82) mx += wpx * .3; }
        /* grande vague bleue : elle se pose dans l'espace libre le plus proche (entre deux textes, ou au-dessus du trait noir du pied de page),
           s'aplatit un peu si l'espace est trop petit, et son mouvement ne dépasse jamais cet espace */
        var isWave = !inHero && q.w > 1200 && cs.fill === 'none' && dec.isRedOrBlue(cs.stroke) && !/rgb\(2[0-9]{2}/.test(cs.stroke);
        var sy = 1, waveMove = 0;
        if (isWave) {
          var padW = 6, mv = Math.min(8, 4 + (m * s) / 30), best = null, bd = 1e9, my0 = my;
          gaps.forEach(function (g) {
            if (g[1] - g[0] < 34) return;
            var d = my0 < g[0] ? g[0] - my0 : (my0 > g[1] ? my0 - g[1] : 0);
            /* vague du pied de page : l'espace entre le dernier bloc (bouton « Projet suivant » / « Envoyer ») et le trait noir */
            if (footY < Infinity && g[1] === footY && my0 > footY - 260 && !isMoiPage) d = -1;
            if (d < bd) { bd = d; best = g; }
          });
          if (best) {
            var roomH = best[1] - best[0] - 2 * padW;
            mv = Math.min(mv, Math.max(1.5, roomH * .06));                  /* petit espace : mouvement plus discret */
            sy = Math.max(.25, Math.min(1, (roomH - 2 * mv) / hpx));
            hpx = hpx * sy;
            var lo = best[0] + padW + mv + hpx / 2, hi = best[1] - padW - mv - hpx / 2;
            my = hi >= lo ? Math.min(hi, Math.max(lo, my)) : (best[0] + best[1]) / 2;
            waveMove = Math.max(0, Math.min(mv, (best[1] - best[0] - hpx) / 2 - padW));
          }
        }
        /* trop loin de la page (hors champ) : inutile */
        if (my + hpx / 2 < -40 || my - hpx / 2 > hostH + 40) return;

        var outer = document.createElementNS(NS, 'g');
        outer.setAttribute('transform', 'translate(' + (mx - cx * s).toFixed(2) + ' ' + (my - cy * s * sy).toFixed(2) + ') scale(' + s.toFixed(5) + ' ' + (s * sy).toFixed(5) + ')');
        var wrap = document.createElementNS(NS, 'g');
        if (!REDUCED) {
          /* forme collée à un bord de la page : elle y reste collée */
          function near2(ov) { return ov > -3 && ov < 18; }
          var lockH = near2(-(mx - wpx / 2)) || near2((mx + wpx / 2) - Wm);
          var lockV = near2(-(my - hpx / 2)) || near2((my + hpx / 2) - hostH);
          var apx = Math.min(10, 4 + (m * s) / 30), au = apx / s;           /* amplitude en pixels d'écran, convertie en unités du design */
          var rot = Math.max(.9, 3 - (m * s) / 90);
          wrap.setAttribute('class', 'fl');
          wrap.style.setProperty('--dx', (lockH ? 0 : sign() * between(au * .6, au)).toFixed(1) + 'px');
          if (isWave) {                                                      /* vague : déplacement vertical limité à l'espace libre, pas de rotation */
            wrap.style.setProperty('--dy', (sign() * between(.7, 1) * waveMove / (s * sy)).toFixed(1) + 'px');
            wrap.style.setProperty('--r', '0deg');
          } else {
            wrap.style.setProperty('--dy', (lockV ? 0 : sign() * between(au * .6, au)).toFixed(1) + 'px');
            wrap.style.setProperty('--r', (lockH || lockV ? 0 : sign() * between(rot * .5, rot)).toFixed(2) + 'deg');
          }
          wrap.style.setProperty('--d', between(9, 15).toFixed(1) + 's');
          wrap.style.setProperty('--dl', '-' + between(0, 10).toFixed(1) + 's');
        }
        wrap.appendChild(chain(unit, svg));
        if (sy < 1) {                                                         /* vague aplatie : le trait garde son épaisseur d'origine */
          var leafE = unit.querySelector('path,ellipse,circle,rect,polygon') || unit;
          var swd = parseFloat(getComputedStyle(leafE).strokeWidth) || 0;
          Array.prototype.forEach.call(wrap.querySelectorAll('path,ellipse,circle,rect,polygon'), function (e) {
            e.setAttribute('vector-effect', 'non-scaling-stroke'); e.style.strokeWidth = (swd * s).toFixed(2) + 'px';
          });
        }
        outer.appendChild(wrap); hostSvg.appendChild(outer);
        built.push({ g: wrap, y: my - hpx / 2 + (hostSvg === heroSvg ? heroTop - fr.top : 0), h: hpx });
      });
    } finally {
      if (prevStyle === null) stage.removeAttribute('style'); else stage.setAttribute('style', prevStyle);
    }
    if (!built.length) return;
    document.documentElement.classList.add('mdecor');

    if (!REDUCED) {                                                          /* pause des formes hors de l'écran */
      var tick = false;
      var upd = function () {
        tick = false;
        var base = flow.getBoundingClientRect().top, top = -base - 400, bottom = -base + innerHeight + 400;
        built.forEach(function (b) { b.g.classList.toggle('off', b.y + b.h < top || b.y > bottom); });
      };
      var onMv = function () { if (!tick) { tick = true; requestAnimationFrame(upd); } };
      if (!mobileDecor.bound) { mobileDecor.bound = true; window.addEventListener('scroll', onMv, { passive: true }); }
      upd();
    }
  }
  function scheduleMobile() { clearTimeout(mobileTimer); mobileTimer = setTimeout(function () { safe(mobileDecor); }, 200); }

  /* ---------- 5. Animation d'ouverture du logo (accueil) — reprise de « Comp 1.mp4 » ----------
     Les lettres M-A-Y-E-R-Z apparaissent en fondu, une à une (0,1 s → 2,2 s), puis le cadre se trace (3,3 s → 4,5 s). */
  function logoIntro() {
    if (REDUCED) return;
    var root = document.documentElement;
    function reveal() { root.classList.remove('logo-pre'); }
    /* ordinateur : le logo du SVG du design ; téléphone : le même logo dessiné en SVG dans le haut de l'accueil */
    var mobileLogo = isMobile();
    var svg = mobileLogo ? document.querySelector('.hero svg.logo-big') : document.querySelector('svg.stage');
    var may = mobileLogo ? (svg && svg.querySelector('.lg-may')) : document.getElementById('MAY');
    var erz = mobileLogo ? (svg && svg.querySelector('.lg-erz')) : document.getElementById('ERZ');
    var frame = mobileLogo ? (svg && svg.querySelector('.lg-frame')) : document.getElementById('Rectangle_4');
    var logoGroup = mobileLogo ? svg : document.getElementById('Group_3');
    if (!may || !erz || !frame || !svg || !svg.getBoundingClientRect().width) { reveal(); return; }  /* pas d'accueil */
    setTimeout(reveal, 5000);                                                /* filet de sécurité : le logo ne reste jamais caché */

    /* On attend que la vraie police du logo (Gunter) soit chargée AVANT de mesurer les lettres,
       sinon les espaces seraient ceux de la police de secours et le logo serait déformé. */
    var wait = (document.fonts && document.fonts.load)
      ? Promise.race([document.fonts.load('149px gunter'), new Promise(function (r) { setTimeout(r, 3000); })])
      : Promise.resolve();
    wait.then(function () { try { build(); } catch (e) { fallback(); } });

    function fallback() {                                                    /* police introuvable : fondu simple du logo entier, sans rien déformer */
      if (logoGroup) logoGroup.classList.add('lfade');
      reveal();
    }

    function build() {
      if (document.fonts && document.fonts.check && !document.fonts.check('149px gunter')) { fallback(); return; }
      var NS2 = 'http://www.w3.org/2000/svg';
      /* Les mots MAY et ERZ ne sont jamais découpés (l'espacement et le rapprochement des lettres restent ceux du design XD).
         On en fait des copies entières, chacune visible seulement dans la « tranche » d'une lettre, et on fait apparaître les tranches l'une après l'autre.
         Quand tout est apparu, les copies disparaissent et le vrai logo d'origine prend la place : résultat final strictement identique. */
      var DELAYS = [0.1, 0.45, 0.85, 1.15, 1.55, 1.95];                        /* M A Y E R Z, mesurés sur la vidéo */
      /* [mot, x début, x fin] dans le repère du logo (Gunter, 149 px) ; M|A en 158,5 · A|Y en 278,2 · E|R en 134,6 · R|Z en 266,2 */
      var SLICES = [[may, -40, 158.5, 0, 172], [may, 158.5, 278.2, 0, 172], [may, 278.2, 480, 0, 172],
                    [erz, -40, 134.6, 172, 340], [erz, 134.6, 266.2, 172, 340], [erz, 266.2, 480, 172, 340]];
      var defs = svg.querySelector('defs') || svg.insertBefore(document.createElementNS(NS2, 'defs'), svg.firstChild);
      var parent = may.parentNode.tagName.toLowerCase() === 'a' ? may.parentNode.parentNode : may.parentNode;   /* le groupe du logo (a > text sur ordinateur) */
      var pre = mobileLogo ? 'lcm' : 'lc';                                      /* identifiants distincts ordinateur / téléphone */
      var copies = [];
      SLICES.forEach(function (sl, i) {
        var cp = document.createElementNS(NS2, 'clipPath'); cp.setAttribute('id', pre + 'Clip' + i);
        var r = document.createElementNS(NS2, 'rect');
        r.setAttribute('x', sl[1]); r.setAttribute('width', sl[2] - sl[1]); r.setAttribute('y', sl[3]); r.setAttribute('height', sl[4] - sl[3]);
        cp.appendChild(r); defs.appendChild(cp);
        var g = document.createElementNS(NS2, 'g');
        g.setAttribute('clip-path', 'url(#' + pre + 'Clip' + i + ')'); g.setAttribute('class', 'lc'); g.setAttribute('aria-hidden', 'true');
        g.style.animationDelay = DELAYS[i] + 's';
        var c = sl[0].cloneNode(true); c.removeAttribute('id');
        g.appendChild(c); parent.appendChild(g); copies.push(g);
      });
      may.style.visibility = 'hidden'; erz.style.visibility = 'hidden';        /* les originaux attendent la fin des apparitions */
      function swap() {
        may.style.visibility = ''; erz.style.visibility = '';
        copies.forEach(function (g) { if (g.parentNode) g.parentNode.removeChild(g); });
      }
      copies[copies.length - 1].addEventListener('animationend', swap);
      setTimeout(swap, 4000);                                                  /* filet de sécurité */

      var len = 2 * (frame.width.baseVal.value + frame.height.baseVal.value);
      frame.style.setProperty('--len', len.toFixed(1));
      frame.classList.add('lframe');
      frame.addEventListener('animationend', function () { frame.style.strokeDasharray = 'none'; frame.style.strokeDashoffset = '0'; });
      reveal();
    }
  }

  /* ---------- 6. Vidéos animées (affiche « Juste aujourd'hui ») : démarrage fiable, pause hors de l'écran ---------- */
  function videos() {
    Array.prototype.forEach.call(document.querySelectorAll('video[autoplay]'), function (v) {
      v.muted = true; v.setAttribute('playsinline', '');
      function play() { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      if (REDUCED) { v.pause(); v.removeAttribute('autoplay'); v.setAttribute('controls', ''); return; }   /* animations réduites : image fixe + bouton lecture */
      play();
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) {
          es.forEach(function (e) { if (e.isIntersecting) play(); else v.pause(); });
        }, { threshold: .15 }).observe(v);
      }
      v.addEventListener('canplay', function () { if (v.paused && v.getBoundingClientRect().height) play(); });
    });
  }

  function safe(f) { try { f(); } catch (e) { if (window.console) console.warn("anim.js", e); } }
  function start() { safe(htmlShapes); safe(svgShapes); safe(videos); }
  function startLogo() { if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { safe(logoIntro); }); else safe(logoIntro); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { start(); startLogo(); }); else { start(); startLogo(); }
  window.addEventListener("load", function () { safe(svgShapes); scheduleMobile(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleMobile);
  var lastW = window.innerWidth;
  window.addEventListener("resize", function () {
    safe(svgShapes);
    if (window.innerWidth !== lastW) { lastW = window.innerWidth; scheduleMobile(); }   /* rotation de l'iPhone / changement de taille */
  });
})();
