/* =====================================================================
   OCCASIO · Cosi, el asesor de estilo
   ---------------------------------------------------------------------
   Cosi conversa para conocer tus gustos y te propone looks.

   Hay dos modos y la interfaz siempre dice en cuál está:
   · «Con IA»: cada respuesta la escribe Claude (Anthropic) a través de
     la función «cosi» de Supabase (supabase/functions/cosi). La clave de
     Anthropic vive en Supabase, nunca en esta página.
   · «Modo básico»: si la función no está activa o falla, Cosi sigue con
     preguntas fijas y reglas. No hay ningún modelo detrás y no lo finge.

   En los dos modos, las prendas de cada propuesta salen de aquí (de tu
   armario, del de tus amigas o del catálogo de básicos) y se puntúan con
   estilismo.js. La IA solo elige entre esas propuestas y explica por qué:
   no puede inventarse prendas.

   Lo que aprende Cosi (gustos y valoraciones) se guarda en tu perfil si
   tienes cuenta, o en este navegador si no.
   ===================================================================== */
(function () {
  'use strict';

  const E = () => window.OCC_ESTILO;
  const IL = () => window.OCC_IL;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  const lista = a => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
  const azar = a => a[Math.floor(Math.random() * a.length)];
  const reducido = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Vocabulario ---------- */
  const COLORES = ['negro', 'blanco', 'crema', 'beige', 'gris', 'camel', 'marron', 'vaquero', 'azul', 'verde', 'vino', 'rojo', 'rosa', 'dorado'];
  const NOM_COLOR = c => (E().NOMBRE[c] || c);
  const OCASIONES = [
    ['clase', 'Clase o uni'], ['trabajo', 'Trabajo o prácticas'], ['amigas', 'Plan con amigas'],
    ['cita', 'Una cita'], ['fiesta', 'Fiesta o evento'], ['diario', 'El día a día']
  ];
  const ESTILOS = [
    ['comodo', 'Cómodo y básico'], ['clasico', 'Clásico'], ['romantico', 'Romántico'],
    ['minimal', 'Minimal'], ['atrevido', 'Atrevido'], ['deportivo', 'Deportivo'], ['nose', 'No lo tengo claro']
  ];
  const PROBLEMAS = [
    ['combinar', 'No sé combinar colores'], ['repito', 'Siempre llevo lo mismo'],
    ['nada', 'Tengo mucho y no encuentro nada'], ['falta', 'Me falta alguna prenda clave'],
    ['ocasion', 'No sé qué va con cada plan']
  ];
  const SUBTONOS = [['calido', 'El dorado'], ['frio', 'El plateado'], ['neutro', 'Los dos por igual'], ['nose', 'No lo sé']];
  const PRESUPUESTOS = [['cero', 'Nada: quiero tirar de lo que hay'], ['poco', 'Poco'], ['medio', 'Algo, si merece la pena'], ['libre', 'Lo que haga falta']];
  const TIPOS = [['arriba', 'Parte de arriba'], ['abajo', 'Parte de abajo'], ['vestido', 'Vestido'], ['abrigo', 'Abrigo'], ['calzado', 'Calzado'], ['accesorio', 'Accesorio']];
  const TIPO_ART = { arriba: 'una parte de arriba', abajo: 'una parte de abajo', vestido: 'un vestido', abrigo: 'un abrigo', calzado: 'un calzado', accesorio: 'un accesorio' };
  const FEM = { arriba: 1, abajo: 1, vestido: 0, abrigo: 0, calzado: 0, accesorio: 0 };
  const txt = (arr, k) => (arr.find(x => x[0] === k) || [k, k])[1];
  const OCASION_TXT = { clase: 'ir a clase', trabajo: 'el trabajo', amigas: 'un plan con amigas', cita: 'una cita', fiesta: 'una fiesta', diario: 'el día a día' };
  const TEMP_COLOR = c => (E().PAL[c] || {}).t;

  /* Tono de cada color para teñir a Cosi (como un camaleón) */
  const TINTE = {
    negro: '#3A2A26', blanco: '#E9E3DA', crema: '#E8DCC6', beige: '#CDB592', gris: '#9A948F', camel: '#B98A55',
    marron: '#7A5238', vaquero: '#5D7A9A', azul: '#34466B', verde: '#6E7A45', vino: '#6B1E2B', rojo: '#B33A3A', rosa: '#D9A3B3', dorado: '#C9A040'
  };

  /* =====================================================================
     MEMORIA: preferencias y valoraciones
     ===================================================================== */
  const prefsVacias = () => ({
    estilo: null, colores_si: [], colores_no: [], subtono: null, problema: null,
    quiere_incorporar: null, presupuesto: null, notas: [], valoraciones: []
  });
  function normaliza(p) {
    const b = prefsVacias();
    if (!p || typeof p !== 'object') return b;
    const col = a => Array.isArray(a) ? [...new Set(a.filter(c => COLORES.includes(c)))] : [];
    return {
      estilo: ESTILOS.some(x => x[0] === p.estilo) ? p.estilo : null,
      colores_si: col(p.colores_si), colores_no: col(p.colores_no),
      subtono: SUBTONOS.some(x => x[0] === p.subtono) ? p.subtono : null,
      problema: PROBLEMAS.some(x => x[0] === p.problema) ? p.problema : null,
      quiere_incorporar: TIPOS.some(x => x[0] === p.quiere_incorporar) ? p.quiere_incorporar : null,
      presupuesto: PRESUPUESTOS.some(x => x[0] === p.presupuesto) ? p.presupuesto : null,
      notas: Array.isArray(p.notas) ? p.notas.filter(x => typeof x === 'string').map(x => x.slice(0, 140)).slice(-12) : [],
      valoraciones: Array.isArray(p.valoraciones) ? p.valoraciones.filter(v => v && Array.isArray(v.ids)).slice(-40) : []
    };
  }

  /* Lo aprendido de las valoraciones: qué prendas y colores gustan o no */
  function aprendido(prefs) {
    const prenda = {}, color = {};
    prefs.valoraciones.forEach((v, i) => {
      const w = (v.ok ? 1 : -1) * (0.6 + 0.4 * (i + 1) / prefs.valoraciones.length);   // lo reciente pesa más
      v.ids.forEach(id => { prenda[id] = (prenda[id] || 0) + w; });
      (v.colores || []).forEach(c => { color[c] = (color[c] || 0) + w * 0.5; });
    });
    return { prenda, color };
  }

  /* =====================================================================
     PROPUESTAS (siempre con prendas reales)
     ===================================================================== */
  const ARREGLADO = /blazer|americana|camisa|blusa|vestido|falda|tac[oó]n|mocas[ií]n|bailarina|pinzas|traje|sat[eé]n|seda|tweed|chaqueta/i;
  const CASUAL = /sudadera|ch[aá]ndal|zapatilla|deportiv|camiseta|jogger|mochila|leggin|hoodie|polar/i;
  const FORMAL_OCASION = { trabajo: 0.6, cita: 0.4, fiesta: 0.8, clase: -0.3, amigas: -0.1, diario: -0.4 };
  const ESTILO_ARREGLO = { clasico: 0.4, romantico: 0.3, minimal: 0.1, comodo: -0.4, deportivo: -0.6, atrevido: 0, nose: 0 };

  const suficiente = ps => (ps.some(p => p.tipo === 'arriba') && ps.some(p => p.tipo === 'abajo')) || ps.some(p => p.tipo === 'vestido');

  function ajuste(ps, prefs, ocasion, apr) {
    let s = 0;
    const grandes = ps.filter(p => !['calzado', 'accesorio'].includes(p.tipo));
    // Colores que le gustan, sobre todo en prendas grandes
    prefs.colores_si.forEach(c => { if (grandes.some(p => p.color === c)) s += 0.9; else if (ps.some(p => p.color === c)) s += 0.4; });
    // Subtono: el color cerca de la cara (parte de arriba, vestido o abrigo)
    if (prefs.subtono === 'calido' || prefs.subtono === 'frio') {
      const cara = ps.filter(p => ['arriba', 'vestido', 'abrigo'].includes(p.tipo));
      cara.forEach(p => { const t = TEMP_COLOR(p.color); if (t === (prefs.subtono === 'calido' ? 'c' : 'f')) s += 0.35; else if (t && t !== 'n') s -= 0.35; });
      if (ps.some(p => p.color === 'dorado')) s += prefs.subtono === 'calido' ? 0.3 : -0.3;
    }
    // Ocasión y estilo: lo arreglado o informal que es cada prenda (por su nombre; es orientativo)
    const nivel = ps.reduce((x, p) => x + (ARREGLADO.test(p.nombre || '') ? 1 : 0) - (CASUAL.test(p.nombre || '') ? 1 : 0), 0) / Math.max(1, ps.length);
    const quiere = (FORMAL_OCASION[ocasion] || 0) + (ESTILO_ARREGLO[prefs.estilo] || 0) * 0.6;
    s += nivel * quiere * 2.2;
    // Lo aprendido de sus valoraciones
    ps.forEach(p => { s += (apr.prenda[p.id] || 0) * 0.8; });
    Object.keys(apr.color).forEach(c => { if (ps.some(p => p.color === c)) s += apr.color[c] * 0.6; });
    // Si siempre lleva lo mismo: premiar lo que usa poco
    if (prefs.problema === 'repito') s += ps.reduce((x, p) => x + 1 / (1 + (p.usos || 0)), 0) / ps.length * 1.5;
    return s;
  }

  /* Devuelve hasta n propuestas distintas, ya ordenadas */
  function proponer(ctx, prefs, ocasion, n = 4, excluirClaves = new Set()) {
    const apr = aprendido(prefs);
    let fuente = 'armario', base = ctx.armario;
    if (!suficiente(base)) { fuente = 'catalogo'; base = ctx.catalogo; }
    let pool = base.filter(p => !prefs.colores_no.includes(p.color));
    if (!suficiente(pool)) pool = base;
    const porId = Object.fromEntries(pool.map(p => [p.id, p]));
    const vistos = new Set(), out = [];
    for (let i = 0; i < 24; i++) {
      const ids = E().proponerOutfit(pool.map(p => ({ id: p.id, tipo: p.tipo, color: p.color, temporada: p.temporada, usos: p.usos || 0, recien: !!p.recien })), { temporada: ctx.temporada });
      if (ids.length < 2 || !ids.analisis) continue;
      const clave = [...ids].sort().join('|');
      if (vistos.has(clave) || excluirClaves.has(clave)) continue;
      vistos.add(clave);
      const ps = ids.map(id => porId[id]);
      out.push({ ids: [...ids], clave, analisis: ids.analisis, total: ids.analisis.puntos + ajuste(ps, prefs, ocasion, apr), fuente });
    }
    out.sort((a, b) => b.total - a.total);
    return out.slice(0, n);
  }

  /* Una prenda de una amiga que mejore el look (armario compartido) */
  function prendaDeAmiga(ctx, prop, prefs) {
    if (!ctx.amigas.length || prop.fuente !== 'armario') return null;
    const ps = prop.ids.map(id => ctx.armario.find(p => p.id === id)).filter(Boolean);
    const base = E().puntuar(ps).puntos;
    let mejor = null;
    ctx.amigas.forEach(a => {
      if (prefs.colores_no.includes(a.color)) return;
      const i = ps.findIndex(p => p.tipo === a.tipo);
      if (i < 0 && a.tipo !== 'accesorio') return;
      const nuevo = i < 0 ? [...ps, a] : ps.map((p, k) => k === i ? a : p);
      const d = E().puntuar(nuevo).puntos - base + (prefs.colores_si.includes(a.color) ? 0.6 : 0);
      if (d > 0.4 && (!mejor || d > mejor.d)) mejor = { d, prenda: a, sustituye: i < 0 ? null : ps[i] };
    });
    return mejor;
  }

  /* Qué le convendría añadir: tipo y color que combinan con lo que ya tiene y que aún no tiene */
  function queAnadir(ctx, prefs) {
    const arm = ctx.armario;
    if (!arm.length) return null;
    const cuenta = t => arm.filter(p => p.tipo === t).length;
    const tipo = prefs.quiere_incorporar || ['abajo', 'arriba', 'calzado', 'abrigo', 'accesorio'].sort((a, b) => cuenta(a) - cuenta(b))[0];
    const compa = { arriba: ['abajo'], abajo: ['arriba'], vestido: ['abrigo', 'calzado'], abrigo: ['arriba', 'abajo', 'vestido'], calzado: ['abajo', 'vestido'], accesorio: ['arriba', 'abajo', 'vestido'] }[tipo];
    const pares = arm.filter(p => compa.includes(p.tipo));
    if (!pares.length) return null;
    const tiene = new Set(arm.filter(p => p.tipo === tipo).map(p => p.color));
    const apr = aprendido(prefs);
    const opciones = COLORES.filter(c => !tiene.has(c) && !prefs.colores_no.includes(c) && !(tipo !== 'accesorio' && c === 'dorado')).map(c => {
      const v = { id: '_nuevo', tipo, color: c };
      const notas = pares.map(p => ({ p, s: E().puntuar([v, p]).puntos })).sort((a, b) => b.s - a.s);
      const media = notas.slice(0, 6).reduce((x, n) => x + n.s, 0) / Math.min(6, notas.length);
      const extra = (prefs.colores_si.includes(c) ? 0.8 : 0) + (apr.color[c] || 0) * 0.5;
      return { color: c, s: media + extra, con: notas.filter(n => n.s > 0).slice(0, 3).map(n => n.p) };
    }).filter(o => o.con.length).sort((a, b) => b.s - a.s);
    if (!opciones.length) return null;
    const o = opciones[0];
    const deAmiga = ctx.amigas.find(a => a.tipo === tipo && a.color === o.color);
    return { tipo, color: o.color, con: o.con, deAmiga };
  }

  /* Razón de una propuesta, construida con datos reales (modo básico) */
  function razonBasica(prop, ctx, prefs, ocasion) {
    const ps = prop.ids.map(id => buscar(ctx, id)).filter(Boolean);
    const partes = [];
    partes.push(`${prop.analisis.motivo}.`);
    const gustan = prefs.colores_si.filter(c => ps.some(p => p.color === c));
    if (gustan.length) partes.push(`Lleva ${lista(gustan.map(NOM_COLOR))}, ${gustan.length > 1 ? 'colores que te gustan' : 'un color que te gusta'}.`);
    if (prefs.subtono === 'calido' && ps.some(p => ['arriba', 'vestido', 'abrigo'].includes(p.tipo) && TEMP_COLOR(p.color) === 'c')) partes.push('Cerca de la cara, tonos cálidos, que suelen ir bien a quien le favorece el dorado.');
    if (prefs.subtono === 'frio' && ps.some(p => ['arriba', 'vestido', 'abrigo'].includes(p.tipo) && TEMP_COLOR(p.color) === 'f')) partes.push('Cerca de la cara, tonos fríos, que suelen ir bien a quien le favorece el plateado.');
    if (prefs.problema === 'repito' && prop.fuente === 'armario') { const poco = ps.filter(p => (p.usos || 0) <= 1); if (poco.length) partes.push(`Rescata ${poco.length === 1 ? 'una prenda que casi no usas' : 'prendas que casi no usas'}.`); }
    if (ocasion && FORMAL_OCASION[ocasion] > 0.3 && ps.some(p => ARREGLADO.test(p.nombre || ''))) partes.push(`Tiene un punto arreglado para ${OCASION_TXT[ocasion]}.`);
    if (ocasion && FORMAL_OCASION[ocasion] < 0 && ps.some(p => CASUAL.test(p.nombre || ''))) partes.push(`Cómodo para ${OCASION_TXT[ocasion]}.`);
    return partes.join(' ');
  }

  const buscar = (ctx, id) => ctx.armario.find(p => p.id === id) || ctx.catalogo.find(p => p.id === id) || ctx.amigas.find(p => p.id === id);
  const coloresDe = (ctx, ids) => [...new Set(ids.map(id => (buscar(ctx, id) || {}).color).filter(Boolean))];

  /* =====================================================================
     AVATAR
     ===================================================================== */
  const AV = 'cosi/';
  function avatarHTML(cls = '') {
    return `<div class="cosi-av ${cls}" data-animo="neutro" aria-hidden="true">
      <div class="cosi-fig">
        <img class="cosi-a" src="${AV}cosi.webp?v=1" alt="" width="360" height="435" decoding="async">
        <img class="cosi-c" src="${AV}cosi-ojos.webp?v=1" alt="" width="360" height="435" decoding="async">
        <span class="cosi-tinte"></span>
      </div>
      <span class="cosi-puntos"><i></i><i></i><i></i></span>
    </div>`;
  }
  /* Parpadeo con ritmo natural: a veces doble */
  function parpadeo(av) {
    let t;
    const uno = () => { av.classList.add('parpadea'); setTimeout(() => av.classList.remove('parpadea'), 130); };
    const ciclo = () => {
      t = setTimeout(() => {
        if (!av.isConnected) return;
        uno(); if (Math.random() < 0.22) setTimeout(uno, 260);
        ciclo();
      }, 2200 + Math.random() * 3800);
    };
    ciclo();
    return () => clearTimeout(t);
  }
  function animo(av, a) {
    if (!av) return;
    av.dataset.animo = a;
    if (av._c3) av._c3.animo(a);
    if (a === 'feliz' && !reducido()) { av.classList.remove('salta'); void av.offsetWidth; av.classList.add('salta'); }
  }
  function tenir(av, color) {
    if (!av) return;
    const t = color && TINTE[color];
    av._tinte = t || null;
    if (av._c3) av._c3.tenir(t || null);
    av.style.setProperty('--tinte', t || 'transparent');
    av.classList.toggle('tenido', !!t);
  }

  function puede3D() {
    try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
    catch (_) { return false; }
  }

  /* =====================================================================
     CONVERSACIÓN
     ===================================================================== */
  function abrir(ctx) {
    const capas = document.getElementById('capas');
    const el = document.createElement('div');
    el.className = 'capa cosi-capa';
    el.innerHTML = `<section class="pag cosi-pag" role="dialog" aria-modal="true" aria-label="Cosi, tu asesor de estilo" tabindex="-1">
      <header class="cosi-cab">
        <button class="ib" data-r="cerrar" aria-label="Cerrar">${IL().icono('atras')}</button>
        <div class="cosi-id"><b>Cosi</b><small class="cosi-modo">Tu asesor de estilo</small></div>
        <button class="lnk cosi-olvidar" data-r="gustos" hidden>Mis gustos</button>
      </header>
      <div class="cosi-esc">${avatarHTML()}<div class="cosi-lienzo" aria-hidden="true"></div><span class="cosi-puntos cosi-puntos3" aria-hidden="true"><i></i><i></i><i></i></span><p class="cosi-pista">Arrástrame para girarme</p></div>
      <div class="cosi-chat" role="log" aria-live="polite"></div>
      <div class="cosi-pie">
        <div class="cosi-ops"></div>
        <form class="cosi-esc-txt" hidden><input class="inp" name="t" maxlength="400" autocomplete="off" placeholder="Escríbele a Cosi" aria-label="Escríbele a Cosi"><button class="btn pri" type="submit" aria-label="Enviar">${IL().icono('enviar', 20)}</button></form>
      </div>
    </section>`;
    capas.appendChild(el);
    void el.offsetWidth; el.classList.add('on');

    const $ = s => el.querySelector(s);
    const chat = $('.cosi-chat'), ops = $('.cosi-ops'), form = $('.cosi-esc-txt'), av = $('.cosi-av');
    const pararParpadeo = parpadeo(av);

    /* Cosi en 3D (el modelo original, aligerado). Mientras carga, o si el
       móvil no puede con 3D, se queda la imagen animada. */
    const esc3 = $('.cosi-esc');
    let pistaVista = false;
    try { pistaVista = !!localStorage.getItem('occasio_cosi_girado'); } catch (_) {}
    if (pistaVista) esc3.classList.add('girado');
    if (puede3D()) {
      import('./cosi3d.js?v=3d1')
        .then(m => m.crear($('.cosi-lienzo'), {
          reducido: reducido(),
          alGirar: () => { esc3.classList.add('girado'); try { localStorage.setItem('occasio_cosi_girado', '1'); } catch (_) {} }
        }))
        .then(c3 => {
          if (!el.isConnected) { c3.destruir(); return; }
          av._c3 = c3; c3.tenir(av._tinte || null); c3.animo(av.dataset.animo || 'neutro');
          esc3.classList.add('en3d');
        })
        .catch(e => console.warn('Cosi 3D no disponible; sigue la imagen', e));
    }

    let prefs = normaliza(ctx.prefs);
    const st = {
      modo: 'ia',            // 'ia' mientras la función responda; 'basico' si no
      historial: [],         // para la IA: [{role, content}]
      ocasion: null,
      props: [],             // propuestas vigentes
      mostradas: new Set(), // claves de looks ya enseñados
      ultima: null,          // última propuesta enseñada
      ocupado: false,
      paso: null
    };

    const guardar = () => { try { ctx.guardarPrefs(prefs); } catch (e) { console.warn(e); } };
    // «con IA» solo cuando la IA ha respondido de verdad
    const modoTxt = () => {
      $('.cosi-modo').textContent = st.modo === 'basico' ? 'Tu asesor de estilo · modo básico, sin IA' : st.iaOk ? 'Tu asesor de estilo · con IA' : 'Tu asesor de estilo';
      form.hidden = st.modo !== 'ia';
    };
    const conoce = () => !!(prefs.estilo || prefs.colores_si.length || prefs.valoraciones.length);
    $('.cosi-olvidar').hidden = !conoce();

    function scroll() { requestAnimationFrame(() => { chat.scrollTop = chat.scrollHeight; }); }
    function dice(texto, extra = '') {
      const b = document.createElement('div');
      b.className = 'cosi-b cosi-de';
      b.innerHTML = `<p>${esc(texto)}</p>${extra}`;
      chat.appendChild(b); scroll();
      return b;
    }
    function digo(texto) {
      const b = document.createElement('div');
      b.className = 'cosi-b cosi-yo';
      b.innerHTML = `<p>${esc(texto)}</p>`;
      chat.appendChild(b); scroll();
    }
    function opciones(lst, multi = false, alListo) {
      ops.innerHTML = '';
      if (!lst || !lst.length) return;
      const sel = new Set();
      const wrap = document.createElement('div');
      wrap.className = 'chips cosi-chips';
      lst.forEach(([k, t, extra]) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'chip'; b.dataset.k = k;
        b.innerHTML = (extra || '') + esc(t);
        if (multi) b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', () => {
          if (st.ocupado) return;
          if (!multi) { ops.innerHTML = ''; alListo([k], [t]); return; }
          if (sel.has(k)) sel.delete(k); else sel.add(k);
          b.setAttribute('aria-pressed', sel.has(k) ? 'true' : 'false');
          listo.disabled = !sel.size;
        });
        wrap.appendChild(b);
      });
      ops.appendChild(wrap);
      let listo;
      if (multi) {
        listo = document.createElement('button');
        listo.type = 'button'; listo.className = 'btn pri peq cosi-listo'; listo.textContent = 'Listo'; listo.disabled = true;
        listo.addEventListener('click', () => {
          const ks = lst.filter(x => sel.has(x[0])).map(x => x[0]), ts = lst.filter(x => sel.has(x[0])).map(x => x[1]);
          ops.innerHTML = ''; alListo(ks, ts);
        });
        ops.appendChild(listo);
      }
    }
    const pensando = on => { st.ocupado = on; el.classList.toggle('cosi-piensa', on); animo(av, on ? 'piensa' : 'neutro'); };
    const espera = ms => new Promise(r => setTimeout(r, reducido() ? 0 : ms));

    /* ---------- Tarjeta de look ---------- */
    function prendaHTML(p) {
      const media = p.foto
        ? `<img ${p.entera ? 'class="entera" ' : ''}src="${esc(p.foto)}" alt="" loading="lazy">`
        : IL().svgPrenda(({ arriba: 'camiseta', abajo: 'pantalon', vestido: 'vestido', abrigo: 'abrigo', calzado: 'zapatillas', accesorio: 'bolso' })[p.tipo], p.color, null, p.nombre);
      return `<figure class="cosi-pr">${media}<figcaption>${esc(p.nombre)}${p.duena ? `<small>de ${esc(p.duena)}</small>` : ''}</figcaption></figure>`;
    }
    function lookHTML(prop, razon, amiga) {
      const ps = prop.ids.map(id => buscar(ctx, id)).filter(Boolean);
      const N = E().NOMBRE, C = IL().COLORES;
      const pal = (prop.analisis.paleta || []).map(x => `<span class="paleta-c"><i style="background:${C[x.color] || '#ccc'}"></i><b>${esc(cap(N[x.color] || x.color))}</b><small>${x.papel}</small></span>`).join('');
      return `<div class="cosi-look">
        ${prop.fuente === 'catalogo' ? `<p class="cosi-nota">${ctx.logueada ? 'Aún no hay prendas suficientes en tu armario: te lo enseño con básicos del catálogo.' : 'Aún no conozco tu armario: te lo enseño con básicos del catálogo de Occasio.'}</p>` : ''}
        <div class="cosi-prs">${ps.map(prendaHTML).join('')}</div>
        ${pal ? `<div class="paleta-cols cosi-pal">${pal}</div>` : ''}
        <p class="cosi-razon"><b>Por qué:</b> ${esc(razon)}</p>
        ${amiga ? `<div class="cosi-amiga">${prendaHTML(amiga.prenda)}<p><b>Dale un giro:</b> ${esc(amiga.texto)}</p>${ctx.pedirPrenda ? `<button class="btn sec mini" data-r="pedir" data-id="${esc(amiga.prenda.id)}">Pedírsela</button>` : ''}</div>` : ''}
        <div class="cosi-val" role="group" aria-label="¿Qué te parece?">
          <button class="chip" data-r="val" data-ok="1">Me encanta</button>
          <button class="chip" data-r="val" data-ok="0">No es para mí</button>
        </div>
      </div>`;
    }

    /* ---------- Final: siguientes pasos ---------- */
    function siguientes() {
      const l = [['otra', 'Enséñame otro']];
      if (ctx.logueada && st.ultima && st.ultima.fuente === 'armario') l.push(['guardar', 'Guardar en mis looks']);
      if (!ctx.logueada) l.push(['cuenta', 'Crear cuenta y usar mi ropa']);
      l.push(['otro-plan', 'Es para otro plan']);
      if (!ctx.logueada) l.push(['explorar', 'Ver qué es Occasio']);
      opciones(l, false, ([k]) => accion(k));
    }
    async function accion(k) {
      if (k === 'otra') { digo('Enséñame otro'); if (st.modo === 'ia') return hablarIA('Enséñame otra opción.', recomendar); return recomendar(); }
      if (k === 'otro-plan') { digo('Es para otro plan'); st.ocasion = null; return preguntarOcasion(); }
      if (k === 'guardar') {
        pensando(true);
        try { await ctx.guardarLook(st.ultima.ids); animo(av, 'feliz'); dice('Guardado en tus looks. Puedes ponerlo en el calendario cuando quieras.'); }
        catch (e) { dice('No he podido guardarlo. Vuelve a probar en un momento.'); }
        pensando(false); return siguientes();
      }
      if (k === 'cuenta') { cerrar(); ctx.crearCuenta(); return; }
      if (k === 'explorar') {
        dice('Occasio es tu armario en el móvil: subes tu ropa, ves la de tus amigas y os la pedís, y apuntas tus looks en el calendario. Cuando tengas tu armario dentro, te propongo looks con tu ropa de verdad, no con básicos.');
        return opciones([['cuenta', 'Crear cuenta'], ['otra', 'Enséñame otro look']], false, ([x]) => accion(x));
      }
    }

    /* ---------- Valoraciones ---------- */
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-r]');
      if (!b) return;
      const r = b.dataset.r;
      if (r === 'cerrar') return cerrar();
      if (r === 'pedir' && ctx.pedirPrenda) return ctx.pedirPrenda(b.dataset.id);
      if (r === 'gustos') return gustos();
      if (r === 'val' && st.ultima) {
        const caja = b.closest('.cosi-val'); if (!caja || caja.dataset.hecho) return;
        caja.dataset.hecho = '1';
        const ok = b.dataset.ok === '1';
        caja.querySelectorAll('button').forEach(x => { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); x.disabled = true; });
        valorar(ok);
      }
    });
    function valorar(ok) {
      const v = { f: new Date().toISOString().slice(0, 10), ids: st.ultima.ids, colores: coloresDe(ctx, st.ultima.ids), ok, ocasion: st.ocasion || null };
      if (ok) {
        prefs.valoraciones.push(v); guardar(); $('.cosi-olvidar').hidden = false; st.props = [];
        animo(av, 'feliz');
        const basico = () => { dice(azar(['¡Me lo apunto! La próxima vez tiraré más por ahí.', 'Anotado: este estilo va contigo.'])); siguientes(); };
        if (st.modo === 'ia') return hablarIA('Me encanta este look.', basico);
        return basico();
      }
      animo(av, 'duda');
      dice('Vale, ¿qué es lo que no te convence?');
      opciones([['colores', 'Los colores'], ['arreglado', 'Demasiado arreglado'], ['sencillo', 'Demasiado sencillo'], ['prenda', 'Alguna prenda'], ['nada', 'No sabría decir']], false, ([k], [t]) => {
        digo(t);
        v.motivo = k;
        // Si no gustan los colores, se penalizan; si es una prenda, cuentan las prendas
        // (no se castigan los colores que ella misma dijo que le gustan)
        if (k === 'colores') { v.ids = []; v.colores = v.colores.filter(c => !prefs.colores_si.includes(c)); }
        else if (k !== 'prenda') v.colores = [];
        prefs.valoraciones.push(v); guardar(); $('.cosi-olvidar').hidden = false;
        st.props = [];   // recalcular con lo aprendido
        if (k === 'arreglado' && prefs.estilo !== 'deportivo') prefs.estilo = prefs.estilo === 'clasico' ? 'minimal' : 'comodo';
        if (k === 'sencillo' && ['comodo', 'deportivo', 'nose', null].includes(prefs.estilo)) prefs.estilo = 'minimal';
        const basico = () => { dice('Entendido, lo tengo en cuenta. Te enseño otro.'); recomendar(); };
        if (st.modo === 'ia') return hablarIA(`No me convence: ${t.toLowerCase()}.`, basico);
        basico();
      });
    }

    /* ---------- Mis gustos: ver y olvidar ---------- */
    function gustos() {
      const l = [];
      if (prefs.estilo) l.push(`estilo ${txt(ESTILOS, prefs.estilo).toLowerCase()}`);
      if (prefs.colores_si.length) l.push(`te gustan ${lista(prefs.colores_si.map(NOM_COLOR))}`);
      if (prefs.colores_no.length) l.push(`evitas ${lista(prefs.colores_no.map(NOM_COLOR))}`);
      if (prefs.subtono && prefs.subtono !== 'nose') l.push(`te favorece ${prefs.subtono === 'calido' ? 'el dorado' : prefs.subtono === 'frio' ? 'el plateado' : 'tanto el dorado como el plateado'}`);
      if (prefs.problema) l.push(`lo que más te cuesta: «${txt(PROBLEMAS, prefs.problema).toLowerCase()}»`);
      const n = prefs.valoraciones.length;
      dice(l.length || n
        ? `Esto es lo que sé de ti: ${lista(l)}${n ? `${l.length ? '. Y ' : ''}has valorado ${n} ${n === 1 ? 'look' : 'looks'}` : ''}.`
        : 'Todavía no sé nada de ti.');
      opciones([['seguir', 'Seguir'], ['olvidar', 'Olvidar mis gustos']], false, ([k]) => {
        if (k === 'olvidar') { prefs = prefsVacias(); guardar(); $('.cosi-olvidar').hidden = true; tenir(av, null); dice('Hecho, empiezo de cero.'); st.historial = []; return preguntarOcasion(); }
        return st.ultima ? siguientes() : preguntarOcasion();
      });
    }

    /* =====================================================================
       FLUJO
       ===================================================================== */
    async function preguntarOcasion() {
      dice(azar(['¿Para qué necesitas el look?', '¿Qué plan tienes?']));
      opciones(OCASIONES, false, ([k], [t]) => { digo(t); st.ocasion = k; trasOcasion(t); });
    }
    function trasOcasion(t) {
      if (st.modo === 'ia') return hablarIA(t);
      siguienteBasico();
    }

    /* Modo básico: solo pregunta lo que aún no sabe */
    function siguienteBasico() {
      if (!prefs.estilo) {
        dice('¿Cómo te gusta vestir?');
        return opciones(ESTILOS, false, ([k], [t]) => { digo(t); prefs.estilo = k; guardar(); siguienteBasico(); });
      }
      if (!prefs.colores_si.length && !prefs.notas.includes('colores_si')) {
        dice('¿Con qué colores te ves más tú? Elige los que quieras.');
        return opciones(COLORES.map(c => [c, cap(NOM_COLOR(c)), `<span class="pt" style="background:${IL().COLORES[c]}"></span>`]), true, (ks, ts) => {
          digo(lista(ts)); prefs.colores_si = ks; guardar(); tenir(av, ks[0]); animo(av, 'feliz'); siguienteBasico();
        });
      }
      if (!prefs.colores_no.length && !prefs.notas.includes('colores_no')) {
        dice('¿Y alguno que prefieras evitar?');
        const lst = COLORES.filter(c => !prefs.colores_si.includes(c)).map(c => [c, cap(NOM_COLOR(c)), `<span class="pt" style="background:${IL().COLORES[c]}"></span>`]);
        return opciones([['_ninguno', 'Ninguno'], ...lst], true, (ks, ts) => {
          digo(lista(ts));
          prefs.colores_no = ks.filter(k => k !== '_ninguno');
          if (!prefs.colores_no.length) prefs.notas.push('colores_no');
          guardar(); siguienteBasico();
        });
      }
      if (!prefs.subtono) {
        dice('Una pista de colorimetría: ¿qué te queda mejor cerca de la cara, el dorado o el plateado?');
        return opciones(SUBTONOS, false, ([k], [t]) => {
          digo(t); prefs.subtono = k; guardar();
          if (k === 'calido') dice('Entonces suelen favorecerte los tonos cálidos: camel, crema, burdeos, verde oliva.');
          if (k === 'frio') dice('Entonces suelen favorecerte los tonos fríos: azul marino, gris, blanco, rosa.');
          siguienteBasico();
        });
      }
      if (!prefs.problema) {
        dice('¿Qué es lo que más te cuesta al elegir qué ponerte?');
        return opciones(PROBLEMAS, false, ([k], [t]) => { digo(t); prefs.problema = k; guardar(); siguienteBasico(); });
      }
      if (prefs.problema === 'falta' && ctx.armario.length && !prefs.quiere_incorporar) {
        dice('¿Qué te gustaría añadir a tu armario?');
        return opciones(TIPOS, false, ([k], [t]) => { digo(t); prefs.quiere_incorporar = k; guardar(); siguienteBasico(); });
      }
      if (prefs.problema === 'falta' && ctx.armario.length && !prefs.presupuesto) {
        dice('¿Cuánto te apetece gastar?');
        return opciones(PRESUPUESTOS, false, ([k], [t]) => { digo(t); prefs.presupuesto = k; guardar(); siguienteBasico(); });
      }
      recomendar();
    }

    async function recomendar() {
      pensando(true);
      await espera(650);
      if (!st.props.length) st.props = proponer(ctx, prefs, st.ocasion, 4, st.mostradas);
      const prop = st.props.shift();
      pensando(false);
      if (!prop) { dice('No encuentro más combinaciones distintas con estas prendas. Prueba con otro plan o añade ropa a tu armario.'); return siguientes(); }
      mostrar(prop, razonBasica(prop, ctx, prefs, st.ocasion), prendaDeAmiga(ctx, prop, prefs));
      // Qué añadir (solo si lo pidió y hay armario)
      if (prefs.problema === 'falta' && !st.anadirDicho) {
        st.anadirDicho = true;
        const q = queAnadir(ctx, prefs);
        if (q) {
          const prenda = `${TIPO_ART[q.tipo]} en ${NOM_COLOR(q.color)}`;
          const con = lista(q.con.map(p => p.nombre.toLowerCase()));
          if (q.deAmiga && (prefs.presupuesto === 'cero' || prefs.presupuesto === 'poco')) dice(`Para lo que te falta: ${q.deAmiga.duena} tiene ${q.deAmiga.nombre.toLowerCase()}. Antes de comprar, pídesela y pruébala con ${con}.`);
          else if (prefs.presupuesto === 'cero') dice(`Lo que más partido le sacaría a tu armario sería ${prenda}: iría con ${con}. Mientras tanto, mira si alguna amiga tiene algo así.`);
          else dice(`Si vas a añadir algo, busca ${prenda}: no tienes ninguna así y combinaría con ${con}.`);
        }
      }
      siguientes();
    }

    function mostrar(prop, razon, amiga, intro) {
      st.ultima = prop; st.mostradas.add(prop.clave);
      const pal = prop.analisis.paleta || [];
      tenir(av, (pal[0] || {}).color);
      animo(av, 'feliz');
      const am = amiga ? { prenda: amiga.prenda, texto: amiga.texto || (amiga.sustituye ? `cambia ${amiga.sustituye.nombre.toLowerCase()} por ${amiga.prenda.nombre.toLowerCase()} de ${amiga.prenda.duena}.` : `añade ${amiga.prenda.nombre.toLowerCase()} de ${amiga.prenda.duena}.`) } : null;
      dice(intro || (prop.fuente === 'catalogo' ? 'Mira esta idea:' : azar(['Con lo que ya tienes:', 'Te propongo esto:'])), lookHTML(prop, razon, am));
    }

    /* =====================================================================
       MODO CON IA (función «cosi» de Supabase + Claude)
       ===================================================================== */
    function contexto() {
      st.props = proponer(ctx, prefs, st.ocasion, 4, st.mostradas);
      const resumen = p => ({ id: p.id, nombre: p.nombre, tipo: p.tipo, color: p.color, temporada: p.temporada, usos: p.usos || 0 });
      return {
        nombre: ctx.nombre || null,
        tiene_cuenta: ctx.logueada,
        temporada: ctx.temporada,
        fecha: new Date().toISOString().slice(0, 10),
        ocasion: st.ocasion,
        preferencias: { ...prefs, valoraciones: undefined, notas: prefs.notas.filter(n => !['colores_si', 'colores_no'].includes(n)) },
        aprendido: (() => { const a = aprendido(prefs); return { colores_que_gustan: Object.keys(a.color).filter(c => a.color[c] > 0.3), colores_que_no: Object.keys(a.color).filter(c => a.color[c] < -0.3), looks_valorados: prefs.valoraciones.length }; })(),
        armario: ctx.armario.slice(0, 150).map(resumen),
        prendas_de_amigas: ctx.amigas.slice(0, 40).map(p => ({ ...resumen(p), duena: p.duena })),
        candidatos: st.props.map((c, i) => ({
          n: i + 1, fuente: c.fuente,
          prendas: c.ids.map(id => { const p = buscar(ctx, id); return p ? { id: p.id, nombre: p.nombre, tipo: p.tipo, color: p.color } : { id }; }),
          motivo_colorimetria: c.analisis.motivo,
          paleta: c.analisis.paleta
        })),
        ya_mostrados: st.mostradas.size,
        ultimo_look_mostrado: st.ultima ? st.ultima.ids.map(id => (buscar(ctx, id) || {}).nombre).filter(Boolean) : null
      };
    }

    async function hablarIA(texto, siFalla = siguienteBasico) {
      st.historial.push({ role: 'user', content: texto });
      pensando(true);
      let r;
      try {
        r = await ctx.llamarIA({ mensajes: st.historial.slice(-16), contexto: contexto() });
      } catch (e) {
        console.warn('Cosi IA', e);
        r = null;
      }
      pensando(false);
      if (!r || !r.mensaje) {
        st.historial.pop();
        if (st.modo === 'ia') { st.modo = 'basico'; modoTxt(); }
        if (r && r.limite) dice('Por hoy he hablado mucho. Sigo en modo básico, sin IA.');
        siFalla();
        return false;
      }
      if (!st.iaOk) { st.iaOk = true; modoTxt(); }
      st.historial.push({ role: 'assistant', content: r.mensaje });
      // Preferencias que la IA ha entendido (validadas)
      if (r.preferencias) {
        const p = r.preferencias, nuevo = normaliza({ ...prefs, ...Object.fromEntries(Object.entries(p).filter(([, v]) => v !== null && !(Array.isArray(v) && !v.length))) });
        nuevo.valoraciones = prefs.valoraciones;
        nuevo.notas = [...new Set([...prefs.notas, ...((p.notas || []).map(n => String(n).slice(0, 140)))])].slice(-12);
        if (p.ocasion && OCASIONES.some(o => o[0] === p.ocasion)) st.ocasion = p.ocasion;
        prefs = nuevo; guardar();
        if (conoce()) $('.cosi-olvidar').hidden = false;
        if (prefs.colores_si.length && !st.ultima) tenir(av, prefs.colores_si[0]);
      }
      animo(av, ['feliz', 'piensa', 'duda', 'neutro'].includes(r.animo) ? r.animo : 'neutro');
      const rec = r.recomendacion;
      const prop = rec && Number.isInteger(rec.candidato) ? st.props[rec.candidato - 1] : null;
      if (prop) {
        const am = rec.prenda_amiga && ctx.amigas.find(a => a.id === rec.prenda_amiga);
        mostrar(prop, rec.razon || prop.analisis.motivo, am ? { prenda: am, texto: rec.razon_amiga || null } : null, r.mensaje);
        if (rec.que_anadir) dice(rec.que_anadir);
        siguientes();
      } else {
        dice(r.mensaje);
        const lst = (r.opciones || []).filter(o => typeof o === 'string' && o.trim()).slice(0, 6).map(o => [o, o]);
        opciones(lst, false, (_k, [t]) => { digo(t); hablarIA(t); });
        if (r.fin && !lst.length) siguientes();
      }
      return true;
    }
    form.addEventListener('submit', e => {
      e.preventDefault();
      const i = form.elements.t, t = i.value.trim();
      if (!t || st.ocupado) return;
      i.value = ''; ops.innerHTML = ''; digo(t); hablarIA(t, st.ultima ? siguientes : siguienteBasico);
    });

    /* ---------- Cerrar ---------- */
    function cerrar() {
      pararParpadeo();
      if (av._c3) { av._c3.destruir(); av._c3 = null; }
      el.classList.remove('on'); el.classList.add('sale');
      setTimeout(() => el.remove(), 280);
      ctx.alCerrar && ctx.alCerrar();
    }
    el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } });

    /* ---------- Arranque ---------- */
    if (prefs.colores_si.length) setTimeout(() => tenir(av, prefs.colores_si[0]), 500);
    st.modo = ctx.llamarIA ? 'ia' : 'basico';
    modoTxt();
    setTimeout(() => el.querySelector('section').focus({ preventScroll: true }), 60);
    const hola = ctx.nombre ? `¡Hola, ${ctx.nombre}! ` : '¡Hola! ';
    if (conoce()) dice(`${hola}Soy Cosi. Ya sé un poco de tu estilo, así que vamos al grano.`);
    else dice(`${hola}Soy Cosi. Te ayudo a decidir qué ponerte${ctx.armario.length ? ' con la ropa que ya tienes' : ''}. Te haré unas preguntas cortas para conocerte.`);
    setTimeout(preguntarOcasion, reducido() ? 0 : 450);
  }

  /* Avatar pequeño para botones y tarjetas */
  window.OCC_COSI = { abrir, avatarHTML, normaliza };
})();
