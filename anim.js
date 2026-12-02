/* Animations du site Mayerz — un petit mouvement continu et très doux sur toutes les formes
   (blobs de couleur, ronds rouges, gribouillis, étoiles, pastilles…). Le design reste identique à XD :
   les formes ne bougent que de quelques pixels et reviennent à leur place.
   - Ordinateur : formes du SVG exporté depuis XD (enveloppées dans un <g class="fl">)
   - Téléphone  : formes HTML (.blob, .dot, .wave, .squiggle, .star, …)
   Désactivé si le visiteur a réduit les animations dans son système (prefers-reduced-motion). */
(function () {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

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

  /* ---------- 1. Formes HTML (version téléphone + pages à blobs HTML) ---------- */
  /* Une forme collée à une marge de sa section ne doit pas s'en décoller : on bloque le mouvement vers/depuis cette marge */
  function edgeLockHtml(el) {
    var box = el.closest('.page,section,header,footer') || el.parentNode;
    var r = el.getBoundingClientRect(), c = box.getBoundingClientRect();
    function near(ov) { return ov > -12 && ov < 70; }
    return { h: near(c.left - r.left) || near(r.right - c.right), v: near(c.top - r.top) || near(r.bottom - c.bottom) };
  }
  function htmlShapes() {
    var sel = '.blob,.dot,.wave,.squiggle,.exp,.blobframe .shape';
    document.querySelectorAll(sel).forEach(function (el) {
      var lock = edgeLockHtml(el);
      var wave = el.classList.contains('wave') || el.classList.contains('squiggle');
      var big = el.classList.contains('blob') || el.classList.contains('shape') || el.classList.contains('exp');
      var small = el.classList.contains('exp');                           /* bulles d'expertises : petites et serrées, elles bougent peu pour ne pas se chevaucher */
      var amp = small ? between(2.5, 4.5) : big ? between(14, 24) : between(8, 14);
      el.style.setProperty('--dx', (wave || lock.h ? 0 : sign() * amp).toFixed(1) + 'px');
      el.style.setProperty('--dy', (lock.v ? 0 : sign() * amp * (wave ? .8 : 1)).toFixed(1) + 'px');
      el.style.setProperty('--r', (wave || lock.h || lock.v ? 0 : sign() * (small ? between(.6, 1.2) : between(1.5, 3.5))).toFixed(2) + 'deg');
      el.style.setProperty('--d', between(9, 15).toFixed(1) + 's');
      el.style.setProperty('--dl', '-' + between(0, 10).toFixed(1) + 's');
      /* .exp : seul le fond bouge (::before) — l'icône et le texte à l'intérieur restent immobiles */
      el.classList.add(el.classList.contains('exp') ? 'fle' : 'flh');
      watch(el);
    });
  }

  /* ---------- 2. Formes du SVG (version ordinateur) ---------- */
  var NS = 'http://www.w3.org/2000/svg';
  var BG = /^(#fff|#ffffff|#f3ecd6|#f4ecd8|white)$/i;
  var done = false;

  function svgShapes() {
    var svg = document.querySelector('svg.stage');
    if (!svg || done) return;
    var vb = svg.viewBox.baseVal;
    var sr = svg.getBoundingClientRect();
    if (!vb || !vb.width || !sr.width) return;          /* SVG masqué (téléphone) : on réessaiera si la fenêtre change */
    done = true;
    var k = sr.width / vb.width;

    function size(el) {
      var r = el.getBoundingClientRect();
      return { w: r.width / k, h: r.height / k };
    }
    function skipped(el) {
      return !!el.closest('defs,clipPath,pattern,mask,foreignObject,a,text,#Instagram,#Facebook,#Mail,.fl');
    }
    function paint(el) {                                  /* remplissage / contour réellement appliqués */
      var cs = getComputedStyle(el);
      return { fill: cs.fill, stroke: cs.stroke };
    }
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

      /* unité à animer : la forme, ou son petit groupe (un gribouillis reste d'un seul bloc) */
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

    /* ne pas animer un élément déjà contenu dans une autre unité */
    seen = seen.filter(function (u) { return !seen.some(function (o) { return o !== u && o.contains(u); }); });
    /* en-tête : l’étoile et le rond rouge qui indique la page courante restent immobiles */
    seen = seen.filter(function (u) { var q = rect(u); return !(Math.max(q.w, q.h) <= 150 && q.y + q.h / 2 < 220); });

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

  /* ---------- 3. Animation d'ouverture du logo (accueil) — reprise de « Comp 1.mp4 » ----------
     Les lettres M-A-Y-E-R-Z apparaissent en fondu, une à une (0,1 s → 2,2 s), puis le cadre se trace (3,3 s → 4,5 s). */
  function logoIntro() {
    var root = document.documentElement;
    function reveal() { root.classList.remove('logo-pre'); }
    var may = document.getElementById('MAY'), erz = document.getElementById('ERZ');
    var frame = document.getElementById('Rectangle_4');
    var svg = document.querySelector('svg.stage');
    if (!may || !erz || !frame || !svg || !svg.getBoundingClientRect().width) { reveal(); return; }  /* pas d'accueil, ou version téléphone */
    setTimeout(reveal, 5000);                                                /* filet de sécurité : le logo ne reste jamais caché */

    /* On attend que la vraie police du logo (Gunter) soit chargée AVANT de mesurer les lettres,
       sinon les espaces seraient ceux de la police de secours et le logo serait déformé. */
    var wait = (document.fonts && document.fonts.load)
      ? Promise.race([document.fonts.load('149px gunter'), new Promise(function (r) { setTimeout(r, 3000); })])
      : Promise.resolve();
    wait.then(function () { try { build(); } catch (e) { fallback(); } });

    function fallback() {                                                    /* police introuvable : fondu simple du logo entier, sans rien déformer */
      var g = document.getElementById('Group_3'); if (g) g.setAttribute('class', 'lfade');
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
    var parent = may.parentNode.parentNode;                                   /* le groupe du logo (a > text) */
    var copies = [];
    SLICES.forEach(function (sl, i) {
      var cp = document.createElementNS(NS2, 'clipPath'); cp.setAttribute('id', 'lcClip' + i);
      var r = document.createElementNS(NS2, 'rect');
      r.setAttribute('x', sl[1]); r.setAttribute('width', sl[2] - sl[1]); r.setAttribute('y', sl[3]); r.setAttribute('height', sl[4] - sl[3]);
      cp.appendChild(r); defs.appendChild(cp);
      var g = document.createElementNS(NS2, 'g');
      g.setAttribute('clip-path', 'url(#lcClip' + i + ')'); g.setAttribute('class', 'lc'); g.setAttribute('aria-hidden', 'true');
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
    frame.setAttribute('class', 'lframe');
    frame.addEventListener('animationend', function () { frame.style.strokeDasharray = 'none'; frame.style.strokeDashoffset = '0'; });
    reveal();
    }
  }

  function safe(f) { try { f(); } catch (e) { if (window.console) console.warn("anim.js", e); } }
  function start() { safe(htmlShapes); safe(svgShapes); }
  function startLogo() { if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { safe(logoIntro); }); else safe(logoIntro); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { start(); startLogo(); }); else { start(); startLogo(); }
  window.addEventListener("load", function () { safe(svgShapes); });
  window.addEventListener("resize", function () { safe(svgShapes); });                             /* si on passe du téléphone à l'ordinateur */
})();
