/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Circuito 2027 de Los Iscariotes (diseño aprobado por Carlos, 19-dic-2026) ---
// Pantalla de SOLO LECTURA dentro de la pestaña «Liga». No guarda nada ni cambia ligas ni clasificaciones.
// Son 7 competiciones (3 ligas de domingo, 2 ligas de Los Gurumelos entre semana y 2 Ryder), 2 plazas cada una = 14 plazas
// para la final del domingo 5 de diciembre de 2027 (a golpes, hándicap al 95 %).
// Una liga entra en su hueco del circuito si en su meta lleva `circuito: '<id del hueco>'` (lo marcará el administrador; aún no hay botón).
// Los 2 primeros de cada liga se leen con las mismas funciones que «Clasificación liga» (ligaResultados + ligaTabla).
// Enlace de ejemplo para ver el dibujo con datos inventados: ?circuito=demo
(function arrancar(){
  'use strict';
  const nav = document.getElementById('inNav');
  const pantLiga = document.getElementById('lgPant');
  // Si la app aún no ha pintado la barra o la pestaña Liga, se espera y se vuelve a intentar
  if(!nav || !pantLiga){ setTimeout(arrancar, 700); return; }
  if(document.getElementById('cirPant')) return;
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
  const hoyIso = () => (typeof ligaHoy === 'function' ? ligaHoy() : new Date().toISOString().slice(0, 10));
  const DEMO = /[?&]circuito=demo/.test(location.search);
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const corta = iso => { const p = String(iso).split('-'); return Number(p[2]) + ' ' + MES[Number(p[1]) - 1]; };
  const larga = iso => { const p = String(iso).split('-'); return Number(p[2]) + ' de ' + ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][Number(p[1]) - 1]; };

  // El calendario decidido por Carlos (documento del proyecto «circuito-2027-calendario-19-dic»)
  const FINAL = '2027-12-05';
  const MIN_JORNADAS = 4;   // mínimo de jornadas jugadas (de 6) para optar a plaza en las ligas
  const COMP = [
    { id: 'ryder1', cierra: '2027-01-03', tipo: 'ryder', nombre: 'Ryder 1 Sevilla–Betis', desde: '2027-01-03', hasta: '2027-01-03', txt: 'Mejor de Sevilla y mejor de Betis' },
    { id: 'navidad', cierra: '2027-01-31', tipo: 'liga', nombre: 'Liga de Navidad', desde: '2027-01-17', hasta: '2027-04-11', txt: '17 ene a 11 abr · cada 15 días · cuentan 5 de 6' },
    { id: 'gur1', tipo: 'liga', nombre: 'Los Gurumelos 1', desde: '2026-11-01', hasta: '2027-02-28', txt: 'Entre semana · cuentan 5 de 6' },
    { id: 'liga2', cierra: '2027-05-09', tipo: 'liga', nombre: 'Liga 2', desde: '2027-04-25', hasta: '2027-07-04', txt: '25 abr a 4 jul · cada 15 días · cuentan 5 de 6' },
    { id: 'gur2', cierra: '2027-05-05', tipo: 'liga', nombre: 'Los Gurumelos 2', desde: '2027-04-28', hasta: '2027-06-02', txt: '28 abr a 2 jun · miércoles · cuentan 5 de 6' },
    { id: 'ryder2', cierra: '2027-06-13', tipo: 'ryder', nombre: 'Ryder 2 · revancha', desde: '2027-06-13', hasta: '2027-06-13', txt: 'Mejor de cada equipo' },
    { id: 'liga3', cierra: '2027-09-26', tipo: 'liga', nombre: 'Liga 3', desde: '2027-09-12', hasta: '2027-11-21', txt: '12 sep a 21 nov · cada 15 días · cuentan 5 de 6' }
  ];
  const DEMO_PODIO = { gur1: ['Pepe Ruiz', 'Carlos Acedo'], ryder1: ['Juan Ramon Burgos Cantos', 'Rafael Repullo'] };
  const DEMO_EQ = { ryder1: ['Sevilla', 'Betis'] };

  let podios = {};     // id del hueco → ['1.º', '2.º'] (en las Ryder: [mejor del equipo A, mejor del equipo B])
  let equiposRyder = {}; // id de la Ryder → [nombre equipo A, nombre equipo B]
  let cargado = false, cargando = false;
  let ligasGrupo = [];   // ligas del grupo: [{ code, nombre }] para elegir cuál va en cada hueco
  let normasAbiertas = false;
  let eligiendo = null;  // hueco que el administrador está rellenando

  const miNombre = () => (window.miPerfil && window.miPerfil.player_name) || (DEMO ? 'Carlos Acedo' : '');
  const soyYo = n => !!miNombre() && norm(n) === norm(miNombre());
  const estado = c => { const h = hoyIso(); return h > c.hasta ? 'fin' : (h >= c.desde ? 'juego' : 'pronto'); };

  // ---- Apuntarse al circuito (inscripción) ----
  let ins = null;   // { code, cerrada, hasta, players:[nombres] } o null si aún no está abierta
  const DEMO_ADMIN = DEMO && /[?&]admin=1/.test(location.search);
  const esAdmin = () => DEMO_ADMIN || !!(window.miPerfil && window.miPerfil.es_admin);
  const baseUrl = () => location.origin + location.pathname;
  function deFilaIns(row){
    if(!row) return null;
    const mg = Array.isArray(row.match_groups) ? row.match_groups : [];
    const g = mg.find(x => x && x.meta) || {}, m = g.meta || {};
    return { code: row.code, huecos: (m.huecos && typeof m.huecos === 'object') ? m.huecos : {}, comp: (m.comp && typeof m.comp === 'object') ? m.comp : {}, cierres: (m.cierres && typeof m.cierres === 'object') ? m.cierres : {}, cerrada: !!m.cerrada, hasta: m.hasta || '', players: Array.isArray(g.players) ? g.players.slice() : [] };
  }
  const insCerrada = () => !!ins && (ins.cerrada || (ins.hasta && hoyIso() > ins.hasta));
  const estoyIns = () => !!ins && ins.players.some(n => soyYo(n));
  async function leerIns(){
    if(DEMO){
      const q = (location.search.match(/[?&]ins=(\w+)/) || [])[1] || 'pend';
      const base = ['Juan Ramon Burgos Cantos', 'Rafael Repullo', 'Jose Moises Romero Martinez', 'Segundo Benítez Fdez', 'Jorge Corpas Gonzalez'];
      const pl = q === 'ok' ? ['Carlos Acedo'].concat(base) : base, cm = {};
      ['ryder1', 'navidad', 'gur1', 'liga2', 'gur2', 'ryder2', 'liga3'].forEach(k => { cm[k] = pl.slice(); });
      cm.liga2 = base.slice(0, 2); if(q === 'ok') cm.ryder2 = base.slice(0, 3);
      ins = q === 'no' ? null : { code: 'CIR27DEMO', cerrada: false, hasta: '2027-01-02', players: pl, comp: cm };
      return;
    }
    if(typeof initSupabase !== 'function') return;
    const c = initSupabase(); if(!c) return;
    try { const { data } = await c.rpc('circuito_ins_leer'); ins = deFilaIns(data); } catch(e){ console.error(e); }
  }
  async function llamar(fn, args){
    if(DEMO){ alert('Esto es solo el dibujo de ejemplo.'); return; }
    const c = initSupabase(); if(!c) return;
    const { data, error } = await c.rpc(fn, args);
    if(error){ alert(String(error.message || 'No se pudo hacer.').replace(/^.*?:\s*/, '')); return; }
    ins = deFilaIns(data); pintar();
  }
  function mensajeWA(){
    return '⛳ CIRCUITO 2027 · Los Iscariotes\n\nAbrimos el circuito del año: 7 competiciones (3 ligas, 2 ligas de Los Gurumelos y 2 Ryder) y una gran final el domingo 5 de diciembre. Cada competición da 2 plazas: ¡los 2 mejores van a la final!\n\n👉 Para estar dentro, entra en la app y pulsa «Apuntarme al circuito»:\n'
      + baseUrl() + '?circuito=' + ins.code + '\n\n📅 Inscripción abierta hasta el ' + (ins.hasta ? larga(ins.hasta) : '2 de enero') + '.\n\nSolo para Los Iscariotes. ¡Os esperamos a todos!';
  }
  function bloqueIns(){
    const adm = esAdmin();
    if(!ins){
      return '<div class="ci-tu ci-ins"><div class="ci-k">APUNTARSE AL CIRCUITO</div><div class="ci-g">Inscripción aún no abierta</div>'
        + '<div class="ci-p">' + (adm ? 'Ábrela y manda el enlace por WhatsApp.' : 'La abre el administrador. Cuando mande el enlace, podrás apuntarte.') + '</div>'
        + (adm ? '<button type="button" class="ci-bot" id="ciAbrirIns">Abrir la inscripción</button>' : '') + '</div>';
    }
    const cer = insCerrada(), yoEstoy = estoyIns();
    let t = '<div class="ci-tu ci-ins"><div class="ci-k">APUNTARSE AL CIRCUITO</div>';
    t += '<div class="ci-g">' + (cer ? (yoEstoy ? '✓ Estás apuntado' : 'Inscripción cerrada') : (yoEstoy ? '✓ Estás apuntado' : 'Aún no estás apuntado')) + '</div>';
    t += '<div class="ci-p">' + (cer ? 'La lista está cerrada.' : 'Inscripción abierta hasta el ' + (ins.hasta ? larga(ins.hasta) : '2 de enero') + '. Solo Los Iscariotes.') + '</div>';
    if(!cer && !yoEstoy) t += '<button type="button" class="ci-bot" id="ciApuntar">Apuntarme al circuito</button>';
    if(!cer && yoEstoy) t += '<button type="button" class="ci-bot ci-sec2" id="ciQuitarme">Quitarme del circuito</button>';
    if(adm) t += '<button type="button" class="ci-bot ci-sec2" id="ciWa">Mandar por WhatsApp</button>'
      + '<button type="button" class="ci-bot ci-sec2" id="' + (cer ? 'ciReabrir' : 'ciCerrarIns') + '">' + (cer ? 'Abrir la lista otra vez' : 'Cerrar la lista') + '</button>';
    t += '</div>';
    t += '<div class="ci-sec">APUNTADOS · ' + ins.players.length + '</div><div class="ci-lista">'
      + (ins.players.length ? ins.players.map(n => '<div class="ci-fila ci-ap"><div class="ci-fh"><b>' + esc(n) + (soyYo(n) ? ' <i class="ci-et ci-f">Tú</i>' : '') + '</b>'
        + (adm ? '<button type="button" class="ci-mini" data-quitar="' + esc(n) + '">Quitar</button>' : '') + '</div></div>').join('')
        : '<div class="ci-fila"><div class="ci-tx">Todavía no hay nadie apuntado.</div></div>') + '</div>';
    return t;
  }

  // ---- Ryder: el mejor de cada equipo = mejor resultado NETO del día (golpes − hándicap de juego), decidido por Carlos el 19-dic-2026 ----
  async function ryderMejores(client){
    const sal = { podios: {}, eq: {}, listas: {} };
    if(!window.acgolfRyder || typeof COURSES === 'undefined' || typeof hcpCampo !== 'function') return sal;
    const { data, error } = await client.from('rounds').select('id, code, match_groups, updated_at').eq('round_name', 'Ryder Cup').order('created_at', { ascending: false }).limit(30);
    if(error || !data) return sal;
    for(const row of data){
      let r; try { r = window.acgolfRyder.deFila(row); } catch(e){ continue; }
      const dia = String(r.meta.date || r.meta.fecha || '');
      const c = COMP.find(x => x.tipo === 'ryder' && (r.meta.circuito === x.id || (dia && dia >= x.desde && dia <= x.hasta)));
      if(!c || sal.listas[c.id]) continue;
      const campo = COURSES.find(x => x.id === r.meta.courseId) || COURSES.find(x => x.id === 'hato-verde'); if(!campo) continue;
      const n = (campo.par || []).length;
      const lados = { a: [], b: [] };
      r.duelos.forEach(d => {
        if(d.tipo && d.tipo !== 'individual') return;
        ['a', 'b'].forEach(k => {
          const nom = (d[k] || [])[0], hc = (d['h' + k] || [])[0], golpes = ((d['g' + k] || [])[0]) || [];
          if(!nom || golpes.length < n) return;
          let suma = 0; for(let h = 0; h < n; h++){ const v = Number(golpes[h]); if(!(v > 0)){ return; } suma += v; }
          lados[k].push({ nom, golpes: suma, hc: (hc == null ? 99 : Number(hc)), neto: suma - hcpCampo(hc == null ? 0 : hc, campo, 'amarillas') });
        });
      });
      // Orden de cada equipo: mejor neto; si empatan, hándicap más bajo; si siguen empatados, menos golpes
      const orden = l => l.slice().sort((x, y) => (x.neto - y.neto) || (x.hc - y.hc) || (x.golpes - y.golpes)).map(x => x.nom);
      const LA = orden(lados.a), LB = orden(lados.b);
      if(LA.length || LB.length){ sal.listas[c.id] = [LA, LB]; sal.eq[c.id] = [r.meta.nombreA || 'Equipo A', r.meta.nombreB || 'Equipo B']; }
    }
    return sal;
  }

  // Norma de Carlos (19-dic-2026): quien ya tiene plaza en la final no ocupa otra; la plaza pasa al siguiente.
  // Se reparte por orden de fin de cada competición. En las Ryder, la plaza es del mejor de cada equipo que aún no tenga plaza.
  function asignar(listas){
    const tiene = new Set(), sal = {};
    COMP.slice().sort((a, b) => a.hasta < b.hasta ? -1 : a.hasta > b.hasta ? 1 : 0).forEach(c => {
      const l = listas[c.id]; if(!l) return;
      const coge = (lista, n) => { const g = []; for(const nom of (lista || [])){ if(g.length >= n) break; const k = norm(nom); if(tiene.has(k)) continue; tiene.add(k); g.push(nom); } return g; };
      if(c.tipo === 'ryder'){ sal[c.id] = [coge(l[0], 1)[0] || '', coge(l[1], 1)[0] || '']; }
      else sal[c.id] = coge(l, 2);
    });
    return sal;
  }

  async function cargar(){
    if(cargando) return; cargando = true;
    try {
      if(DEMO){ ligasGrupo = [{ code: 'A1', nombre: 'Liga de Navidad' }, { code: 'A2', nombre: 'Los Gurumelos 1' }]; podios = JSON.parse(JSON.stringify(DEMO_PODIO)); equiposRyder = JSON.parse(JSON.stringify(DEMO_EQ)); cargado = true; return; }
      if(typeof initSupabase !== 'function' || typeof ligaDesdeFila !== 'function') return;
      const client = initSupabase(); if(!client) return;
      let q = client.from('rounds').select('id, code, grupo_id, match_groups, updated_at, created_at').is('course_id', null).eq('round_name', LIGA_TAG);
      const gid = window.miPerfil && window.miPerfil.grupo_id;
      if(gid) q = q.eq('grupo_id', gid);
      const { data, error } = await q;
      if(error) throw error;
      const nuevo = {};
      await leerIns();
      const huecoDe = code => { const h = (ins && ins.huecos) || {}; return Object.keys(h).find(k => h[k] === code) || null; };
      ligasGrupo = [];
      for(const row of (data || [])){
        const mg = Array.isArray(row.match_groups) ? row.match_groups : [];
        const meta = ((mg.find(g => g && g.meta) || {}).meta || {}).liga || {};
        ligasGrupo.push({ code: row.code, nombre: meta.nombre || 'Liga' });
        const hueco = huecoDe(row.code) || meta.circuito; if(!hueco || nuevo[hueco]) continue;
        const l = ligaDesdeFila(row);
        let res = {}; try { res = await ligaResultados(l); } catch(e){ console.error(e); }
        const toda = ligaTabla(l, res, l.regla || 'todas');
        // Norma de Carlos (19-dic-2026): en la liga manda su clasificación; si empatan a puntos, pasa el que ha dado menos golpes en total
        const bruto = {}; Object.keys(res).forEach(k => { if(k.charAt(0) === '_' || !Array.isArray(res[k])) return; res[k].forEach(f => { if(f && f.jugador != null) bruto[f.jugador] = (bruto[f.jugador] || 0) + (Number(f.bruto) || 0); }); });
        // Norma de Carlos (19-dic-2026): para optar a plaza hay que jugar al menos 4 de las 6 jornadas (o poder llegar a 4 con las que faltan)
        const faltan = (l.jornadas || []).filter(j => !((res[j.n] || []).length) && j.date >= hoyIso()).length;
        nuevo[hueco] = toda.filter(f => f.entra && f.jugadas > 0 && f.jugadas + faltan >= MIN_JORNADAS).sort((x, y) => (y.puntos - x.puntos) || ((bruto[x.jugador] || 9999) - (bruto[y.jugador] || 9999))).map(f => f.jugador);
      }
      try { const ry = await ryderMejores(client); Object.assign(nuevo, ry.listas); equiposRyder = ry.eq; } catch(e){ console.error('Circuito: Ryder', e); }
      podios = asignar(nuevo); cargado = true;
    } catch(e){ console.error('Circuito: no se pudo leer las ligas', e); cargado = true; }
    finally { cargando = false; }
  }

  // ---- La pantalla ----
  const caja = document.createElement('div');
  caja.id = 'cirPant'; caja.className = 'ci'; caja.hidden = true;
  pantLiga.parentNode.insertBefore(caja, nav);

  // Normas escritas del circuito (Carlos, 19-dic-2026). Si cambia una norma, se cambia aquí.
  const NORMAS = [
    ['Qué es', 'Siete competiciones de Los Iscariotes durante 2027: 2 Ryder Sevilla–Betis, 3 ligas y 2 ligas de Los Gurumelos. Terminan en una gran final.'],
    ['La final', 'Domingo 5 de diciembre de 2027, a golpes y con el hándicap al 95 %.'],
    ['Plazas', 'Cada competición da 2 plazas. En total, 14 plazas para la final.'],
    ['Quién consigue plaza', 'En las ligas, los 2 primeros de la clasificación de la liga. En las Ryder, el mejor de cada equipo por resultado neto (golpes menos hándicap) de ese día.'],
    ['Si hay empate', 'En las ligas pasa el que haya dado menos golpes en total. En las Ryder, el que tenga el hándicap más bajo y, si siguen empatados, el que haya dado menos golpes.'],
    ['Mínimo en las ligas', 'Para optar a plaza hay que jugar al menos 4 de las 6 jornadas. En cada liga cuentan las 5 mejores jornadas.'],
    ['Una plaza por persona', 'Quien ya tiene plaza en la final no ocupa otra. La plaza pasa al siguiente de esa competición.'],
    ['Cómo apuntarse', 'Puedes apuntarte al circuito completo (las 7 competiciones) o a cada competición por separado, hasta su fecha límite. Si entras tarde en una liga, las jornadas que no jugaste cuentan 0.'],
    ['Quién puede', 'Solo Los Iscariotes.']
  ];
  function normasHtml(){
    return '<div class="ci-sec">NORMAS DEL CIRCUITO</div><div class="ci-lista">' + NORMAS.map((n, i) => '<div class="ci-fila ci-norma"><div class="ci-fh"><b>' + (i + 1) + '. ' + esc(n[0]) + '</b></div><div class="ci-tx">' + esc(n[1]) + '</div></div>').join('') + '</div>';
  }
  function pintar(){
    const yo = [];
    const filas = COMP.map(c => {
      const est = estado(c), pod = podios[c.id] || null;
      const et = { fin: 'Terminada', juego: 'En juego', pronto: 'Por jugar' }[est];
      const fecha = c.tipo === 'ryder' ? '<i class="ci-et ci-f">' + corta(c.desde) + '</i>' : '<i class="ci-et ci-' + (est === 'fin' ? 'term' : est) + '">' + et + '</i>';
      let sub = '';
      if(pod && pod.length){
        const eqs = c.tipo === 'ryder' ? (equiposRyder[c.id] || ['Equipo A', 'Equipo B']) : null;
        sub = '<div class="ci-pod">' + pod.map((n, i) => (eqs ? esc(eqs[i]) + ': ' : (i + 1) + '.º ') + (!n ? '<span class="ci-nada">Por decidir</span>' : (soyYo(n) ? '<b>Tú</b>' : esc(n)))).join(' · ') + '</div>';
        pod.forEach((n, i) => { if(soyYo(n)) yo.push({ c, pos: c.tipo === 'ryder' ? 0 : i + 1 }); });
      } else if(est !== 'pronto' && c.tipo === 'liga') sub = '<div class="ci-pod ci-nada">Aún sin clasificar</div>';
      let adm = '';
      if(c.tipo === 'liga' && esAdmin()){
        const code = (ins && ins.huecos && ins.huecos[c.id]) || '', lg = ligasGrupo.find(x => x.code === code);
        adm = '<div class="ci-lig">' + (lg ? 'Liga: <b>' + esc(lg.nombre) + '</b>' : 'Aún sin liga elegida') + '</div>';
        if(eligiendo === c.id){
          adm += '<div class="ci-elige">' + (ligasGrupo.length ? ligasGrupo.map(x => '<button type="button" class="ci-bot ci-fuera" data-liga="' + esc(x.code) + '" data-hueco="' + c.id + '">' + esc(x.nombre) + (x.code === code ? ' ✓' : '') + '</button>').join('') : '<div class="ci-tx">Aún no hay ligas creadas en el grupo.</div>')
            + (code ? '<button type="button" class="ci-mini" data-liga="" data-hueco="' + c.id + '">Quitar esta liga del hueco</button>' : '')
            + '<button type="button" class="ci-mini" data-cancelar="1">Cancelar</button></div>';
        } else adm += '<button type="button" class="ci-mini" data-elegir="' + c.id + '">' + (lg ? 'Cambiar liga' : 'Elegir liga') + '</button>';
      }
      let ap = '';
      if(ins){
        const lista = (ins.comp && ins.comp[c.id]) || [], yoEstoy = lista.some(n => soyYo(n)), fin = (ins.cierres && ins.cierres[c.id]) || c.cierra || '', abierta = !!fin && hoyIso() <= fin;
        ap = '<div class="ci-apc"><span>' + (yoEstoy ? '✓ Estás apuntado' : (abierta ? 'No estás apuntado' : 'Inscripción cerrada')) + ' · ' + lista.length + ' apuntados</span>'
          + (abierta ? '<button type="button" class="ci-mini" data-comp="' + c.id + '" data-q="' + (yoEstoy ? 1 : 0) + '">' + (yoEstoy ? 'Quitarme' : 'Apuntarme') + '</button>' : '') + '</div>'
          + (abierta ? '<div class="ci-cie">Puedes apuntarte hasta el ' + larga(fin) + '</div>' : '')
          + (esAdmin() ? '<label class="ci-fl">Fecha límite para apuntarse <input type="date" data-cierre="' + c.id + '" value="' + esc(fin) + '" min="' + hoyIso() + '"></label>' : '');
      }
      return '<div class="ci-fila"><div class="ci-fh"><b>' + esc(c.nombre) + '</b>' + fecha + '</div><div class="ci-tx">' + esc(c.txt) + '</div>' + sub + ap + adm + '</div>';
    }).join('');
    const tu = yo.length
      ? '<div class="ci-k">TU CIRCUITO</div><div class="ci-g">Ahora tendrías plaza en la final</div><div class="ci-p">' + (yo[0].pos ? 'Vas ' + yo[0].pos + '.º en ' : 'Eres el mejor de tu equipo en ') + esc(yo[0].c.nombre) + '</div>'
      : '<div class="ci-k">TU CIRCUITO</div><div class="ci-g">Aún no tienes plaza en la final</div><div class="ci-p">Quedando entre los 2 primeros de una competición, vas a la final. En las ligas hay que jugar al menos 4 de las 6 jornadas.</div>';
    caja.innerHTML = '<div class="ci-in"><button type="button" class="ci-volver" id="ciVolver">‹ Volver</button>'
      + '<h1 class="ci-t">Circuito 2027</h1><p class="ci-s">Los Iscariotes</p>'
      + '<div class="ci-tu">' + tu + '<div class="ci-fin">Final: domingo ' + larga(FINAL) + '</div></div>'
      + bloqueIns()
      + '<div class="ci-sec">LAS 7 COMPETICIONES · 2 PLAZAS CADA UNA</div><div class="ci-lista">' + filas + '</div>'
      + '<button type="button" class="ci-bot ci-fuera" id="ciFinal">Ver la final · 14 plazas</button>'
      + '<button type="button" class="ci-bot ci-fuera" id="ciNormas">' + (normasAbiertas ? 'Ocultar las normas' : 'Normas del circuito') + '</button>' + (normasAbiertas ? normasHtml() : '')
      + '<p class="ci-nota">Si alguien se clasifica dos veces, la plaza pasa al siguiente.</p>'
      + '<div class="ci-clas" id="ciClas" hidden></div></div>';
  }
  function pintarFinal(){
    const cl = document.getElementById('ciClas'); if(!cl) return;
    const items = COMP.map(c => {
      const pod = podios[c.id] || [];
      const nom = i => pod[i] ? (soyYo(pod[i]) ? '<b>Tú</b>' : esc(pod[i])) : '<span class="ci-nada">Por decidir</span>';
      return '<div class="ci-cl"><b>' + esc(c.nombre) + '</b><span>' + nom(0) + '</span><span>' + nom(1) + '</span></div>';
    }).join('');
    cl.innerHTML = '<div class="ci-sec">LOS 14 DE LA FINAL</div><p class="ci-nota">Final a golpes con el hándicap al 95 %.</p>' + items;
    cl.hidden = !cl.hidden;
  }

  function abrir(){
    caja.hidden = false; pintar(); caja.scrollTop = 0;
    Promise.all([cargar(), leerIns()]).then(() => { if(!caja.hidden) pintar(); });
  }
  function cerrar(){ caja.hidden = true; }
  window.acgolfCircuito = { abrir, cerrar };

  caja.addEventListener('change', ev => {
    const i = ev.target.closest && ev.target.closest('[data-cierre]');
    if(i && i.value) llamar('circuito_cierre', { p_comp: i.getAttribute('data-cierre'), p_fecha: i.value });
  });
  caja.addEventListener('click', ev => {
    if(ev.target.closest('#ciVolver')) cerrar();
    else if(ev.target.closest('#ciFinal')) pintarFinal();
    else if(ev.target.closest('#ciNormas')){ normasAbiertas = !normasAbiertas; pintar(); }
    else if(ev.target.closest('#ciApuntar')) llamar('circuito_ins_apuntar', { p_quitar: false });
    else if(ev.target.closest('#ciQuitarme')){ if(confirm('¿Quitarte del circuito?')) llamar('circuito_ins_apuntar', { p_quitar: true }); }
    else if(ev.target.closest('#ciAbrirIns') || ev.target.closest('#ciReabrir')) llamar('circuito_ins_admin', { p_accion: 'abrir' });
    else if(ev.target.closest('#ciCerrarIns')){ if(confirm('¿Cerrar la lista? Nadie más podrá apuntarse.')) llamar('circuito_ins_admin', { p_accion: 'cerrar' }); }
    else if(ev.target.closest('[data-quitar]')){ const n = ev.target.closest('[data-quitar]').getAttribute('data-quitar'); if(confirm('¿Quitar a ' + n + ' del circuito?')) llamar('circuito_ins_admin', { p_accion: 'quitar', p_nombre: n }); }
    else if(ev.target.closest('[data-comp]')){ const b = ev.target.closest('[data-comp]'); llamar('circuito_comp_apuntar', { p_comp: b.getAttribute('data-comp'), p_quitar: b.getAttribute('data-q') === '1' }); }
    else if(ev.target.closest('[data-elegir]')){ eligiendo = ev.target.closest('[data-elegir]').getAttribute('data-elegir'); pintar(); }
    else if(ev.target.closest('[data-cancelar]')){ eligiendo = null; pintar(); }
    else if(ev.target.closest('[data-hueco]')){ const b = ev.target.closest('[data-hueco]'); eligiendo = null; llamar('circuito_hueco', { p_hueco: b.getAttribute('data-hueco'), p_code: b.getAttribute('data-liga') || null }).then(() => cargar().then(pintar)); }
    else if(ev.target.closest('#ciWa')){ const u = 'https://wa.me/?text=' + encodeURIComponent(mensajeWA()); if(!window.open(u, '_blank')) location.href = u; }
  });

  // La fila nueva en la pestaña Liga: tarjeta aparte, encima de «Premios»
  function ponerFila(){
    const cab = pantLiga.querySelector('.lg-cab'); if(!cab) return;
    let tarj = document.getElementById('lgCircuito');
    if(!tarj){
      tarj = document.createElement('div'); tarj.className = 'lg-card'; tarj.id = 'lgCircuito';
      tarj.innerHTML = '<button type="button" class="lg-row" id="lgCircuitoBtn"><span class="lg-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="#E9CF8C" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 20V4M5 5h11l-2 3.5 2 3.5H5"/></svg></span>'
      + '<span class="lg-tx"><b>Circuito 2027</b><span>7 competiciones y la final</span></span><i class="lg-fl" aria-hidden="true"></i></button>';
      tarj.querySelector('button').addEventListener('click', abrir);
    }
    // Siempre justo debajo de la cabecera (encima del árbol de Navidad y de las ligas)
    if(tarj.previousElementSibling !== cab) cab.after(tarj);
  }
  ponerFila();

  // Enlace de WhatsApp ?circuito=CODIGO: se recuerda por si hay que entrar antes y se abre en cuanto hay sesión
  const cq = ((new URLSearchParams(location.search)).get('circuito') || '').trim().toUpperCase();
  const PEND = 'acgolfCircuitoPend';
  if(cq && cq !== 'DEMO'){ try { localStorage.setItem(PEND, String(Date.now())); } catch(e){} }
  let pend = false; try { const t = Number(localStorage.getItem(PEND) || 0); pend = t && Date.now() - t < 7 * 864e5; } catch(e){}
  if(pend){
    let n = 0; const t = setInterval(() => {
      if(++n > 120){ clearInterval(t); return; }
      if(!window.miPerfil || typeof initSupabase !== 'function' || !window.acgolfLiga) return;
      clearInterval(t); try { localStorage.removeItem(PEND); } catch(e){}
      try { history.replaceState(null, '', location.pathname); } catch(e){}
      window.acgolfLiga.abrir(); abrir();
    }, 500);
  }
  // Si la pestaña Liga se pinta más tarde o se rehace, la tarjeta se vuelve a poner
  setInterval(ponerFila, 700);
  // Al salir de la pestaña Liga se cierra también el Circuito
  setInterval(() => { if(!caja.hidden && pantLiga.hidden) cerrar(); }, 800);
})();
