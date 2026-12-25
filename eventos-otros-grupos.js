/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// --- Eventos con otros grupos (norma y dibujo aprobados por Carlos, 21-dic-2026) ---
// · SOLO PARA LAS RYDER (Carlos, 21-dic-2026). Los invitados no se mezclan con el grupo: siguen en el suyo.
// · Solo el administrador del grupo marcado «con_otros» (Los Iscariotes) puede invitar a otro grupo a un evento.
// · El administrador del otro grupo tiene que ACEPTAR; hasta entonces nadie de su grupo ve nada ni se apunta.
// · Cuando acepta, el administrador de Los Iscariotes apunta a los jugadores (nombre completo) del otro grupo.
// · El hándicap y las ligas de cada jugador siguen en su grupo. Esto solo avisa y apunta; no cambia partidas ni clasificaciones.
// Funciones de la base: eog_leer, eog_grupos, eog_invitar, eog_responder, eog_cancelar, eog_miembros, eog_apuntar.
// Enlace de ejemplo (dibujo con datos inventados): ?eog=demo&rol=iscar | otro | jugador
(function arrancar(){
  'use strict';
  const nav = document.getElementById('inNav');
  const pantLiga = document.getElementById('lgPant');
  if(!nav || !pantLiga){ setTimeout(arrancar, 700); return; }
  if(document.getElementById('eogPant')) return;
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const hoyIso = () => (typeof ligaHoy === 'function' ? ligaHoy() : new Date().toISOString().slice(0, 10));
  const DEMO = /[?&]eog=demo/.test(location.search);
  const ROL = ((location.search.match(/[?&]rol=(\w+)/) || [])[1]) || 'iscar';
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const larga = iso => { if(!iso) return 'Fecha por confirmar'; const p = String(iso).slice(0, 10).split('-'); return Number(p[2]) + ' de ' + MES[Number(p[1]) - 1] + ' de ' + p[0]; };
  const ETQ = { pendiente: 'Esperando respuesta', aceptada: 'Aceptada', rechazada: 'No aceptada' };

  let d = { puede: false, admin: false, enviadas: [], recibidas: [], mias: [], grupos: [] };
  let abierto = null, miembros = {}, marcados = {};   // abierto: id de la invitación cuyos jugadores se están eligiendo
  let cargando = false;

  // Datos inventados para ver el dibujo (?eog=demo)
  const GENTE = [['u1', 'Pepe Ruiz Calvo'], ['u2', 'Luis Moreno Prieto'], ['u3', 'Antonio Gil Serrano'], ['u4', 'Manuel Ortega Vidal']];
  function demoDatos(){
    const ev = [{ id: 'e1', titulo: 'Ryder 3 · Sevilla–Betis', fecha: '2027-03-13', lugar: 'Hato Verde', estado: ROL === 'iscar' ? 'aceptada' : 'pendiente', grupo: 'Los Domingueros', jugadores: [{ user_id: 'u1', nombre: GENTE[0][1] }, { user_id: 'u2', nombre: GENTE[1][1] }] }];
    if(ROL === 'iscar') return { puede: true, admin: true, enviadas: ev.concat([{ id: 'e2', titulo: 'Torneo de primavera', fecha: '2027-04-10', lugar: 'Zaudín', estado: 'pendiente', grupo: 'Los Domingueros', jugadores: [] }]), recibidas: [], mias: [] };
    if(ROL === 'otro') return { puede: false, admin: true, enviadas: [], recibidas: [{ id: 'e1', titulo: 'Ryder 3 · Sevilla–Betis', fecha: '2027-03-13', lugar: 'Hato Verde', estado: 'pendiente', grupo: 'Los Iscariotes', cuantos: 0 }], mias: [] };
    return { puede: false, admin: false, enviadas: [], recibidas: [], mias: [{ id: 'e1', titulo: 'Ryder 3 · Sevilla–Betis', fecha: '2027-03-13', lugar: 'Hato Verde', grupo: 'Los Iscariotes' }] };
  }
  async function rpc(fn, args){
    if(DEMO){
      if(fn === 'eog_leer') return demoDatos();
      if(fn === 'eog_grupos') return [{ id: 'g1', nombre: 'Los Domingueros' }, { id: 'g2', nombre: 'Los Gurumelos' }];
      if(fn === 'eog_miembros') return GENTE.map(x => ({ user_id: x[0], nombre: x[1] }));
      alert('Esto es solo el dibujo de ejemplo.'); return null;
    }
    const c = typeof initSupabase === 'function' ? initSupabase() : null; if(!c) return null;
    const { data, error } = await c.rpc(fn, args || {});
    if(error){ alert(String(error.message || 'No se pudo hacer.').replace(/^.*?:\s*/, '')); return null; }
    return data;
  }
  async function leer(){
    if(cargando) return; cargando = true;
    try {
      const r = await rpc('eog_leer'); if(r && typeof r === 'object') d = Object.assign({ puede: false, admin: false, enviadas: [], recibidas: [], mias: [], grupos: [] }, r);
      if(d.puede){ const g = await rpc('eog_grupos'); d.grupos = Array.isArray(g) ? g : []; }
    } catch(e){ console.error('Eventos con otros grupos', e); }
    finally { cargando = false; }
    pintarFila(); pintarInicio();
  }

  // ---- La pantalla ----
  const caja = document.createElement('div');
  caja.id = 'eogPant'; caja.className = 'eog'; caja.hidden = true;
  pantLiga.parentNode.insertBefore(caja, nav);

  const nombreFecha = e => '<b>' + esc(larga(e.fecha)) + '</b>' + (e.lugar ? ' · ' + esc(e.lugar) : '');
  function bloqueMias(){
    if(!d.mias.length) return '';
    return '<div class="eog-sec">TE HAN APUNTADO</div>' + d.mias.map(e =>
      '<div class="eog-card"><span class="eog-tag">INVITADOS POR ' + esc(String(e.grupo).toUpperCase()) + '</span><div class="eog-h">' + esc(e.titulo) + '</div><div class="eog-p">' + nombreFecha(e) + '</div>'
      + '<div class="eog-p">Tu hándicap y tus ligas se quedan en tu grupo.</div></div>').join('');
  }
  function bloqueRecibidas(){
    if(!d.admin || !d.recibidas.length) return '';
    return '<div class="eog-sec">INVITACIONES QUE HAS RECIBIDO</div>' + d.recibidas.map(e => {
      let t = '<div class="eog-card"><span class="eog-tag">' + esc(String(e.grupo).toUpperCase()) + ' OS INVITA</span><div class="eog-h">' + esc(e.titulo) + '</div><div class="eog-p">' + nombreFecha(e) + '</div>';
      if(e.estado === 'pendiente'){
        t += '<div class="eog-p">Hasta que aceptéis, nadie de vuestro grupo se apunta ni ve este evento.</div>'
          + '<button type="button" class="eog-bot' + (d.puede ? ' eog-oro' : '') + '" data-resp="1" data-id="' + esc(e.id) + '">ACEPTAR LA INVITACIÓN</button>'
          + '<button type="button" class="eog-bot eog-oro" data-resp="0" data-id="' + esc(e.id) + '">No aceptar</button>';
      } else t += '<div class="eog-p"><b>Aceptada.</b> ' + (e.cuantos ? e.cuantos + (e.cuantos === 1 ? ' jugador de vuestro grupo apuntado.' : ' jugadores de vuestro grupo apuntados.') : 'Falta que os apunten los jugadores.') + '</div>';
      return t + '</div>';
    }).join('');
  }
  function bloqueEnviadas(){
    if(!d.puede) return '';
    let t = '<div class="eog-sec">INVITAR A OTRO GRUPO A UNA RYDER</div><div class="eog-card eog-form">'
      + '<label class="eog-l">Grupo invitado<select id="eogGrupo" class="eog-i">' + (d.grupos.length ? d.grupos.map(g => '<option value="' + esc(g.id) + '">' + esc(g.nombre) + '</option>').join('') : '<option value="">No hay otros grupos</option>') + '</select></label>'
      + '<label class="eog-l">Nombre de la Ryder<input id="eogTitulo" class="eog-i" type="text" maxlength="60" placeholder="Ejemplo: Ryder de primavera"></label>'
      + '<label class="eog-l">Fecha<input id="eogFecha" class="eog-i" type="date" min="' + hoyIso() + '"></label>'
      + '<label class="eog-l">Campo<input id="eogLugar" class="eog-i" type="text" maxlength="60" placeholder="Hato Verde"></label>'
      + '<button type="button" class="eog-bot" id="eogEnviar">ENVIAR INVITACIÓN</button>'
      + '<p class="eog-nota">El otro grupo tiene que aceptar antes de que apuntes a sus jugadores.</p></div>';
    if(d.enviadas.length) t += '<div class="eog-sec">TUS INVITACIONES</div>' + d.enviadas.map(e => {
      const n = (e.jugadores || []).length;
      let c = '<div class="eog-card"><div class="eog-fh"><div class="eog-h">' + esc(e.titulo) + '</div><i class="eog-et eog-' + esc(e.estado) + '">' + esc(ETQ[e.estado] || e.estado) + '</i></div>'
        + '<div class="eog-p">Con <b>' + esc(e.grupo) + '</b> · ' + nombreFecha(e) + '</div>';
      if(e.estado === 'aceptada'){
        c += '<div class="eog-p">' + (n ? n + (n === 1 ? ' jugador apuntado' : ' jugadores apuntados') : 'Aún no hay jugadores apuntados') + '</div>';
        if(abierto === e.id){
          const ms = miembros[e.id] || [];
          c += '<div class="eog-lista">' + (ms.length ? ms.map(m => '<label class="eog-ch"><input type="checkbox" data-uid="' + esc(m.user_id) + '"' + (marcados[m.user_id] ? ' checked' : '') + '><span class="eog-cj"></span><span class="eog-cn">' + esc(m.nombre) + '</span></label>').join('') : '<div class="eog-p">Este grupo no tiene jugadores todavía.</div>') + '</div>'
            + '<button type="button" class="eog-bot eog-oro" data-guardar="' + esc(e.id) + '">GUARDAR LOS APUNTADOS</button>';
        } else c += '<button type="button" class="eog-bot eog-oro" data-apuntar="' + esc(e.id) + '">Apuntar jugadores</button>';
      } else if(e.estado === 'pendiente') c += '<div class="eog-p">' + esc(e.grupo) + ' todavía no ha respondido.</div>';
      else c += '<div class="eog-p">No se apunta a nadie. Puedes hacer otra invitación.</div>';
      if(e.estado !== 'rechazada') c += '<button type="button" class="eog-link" data-cancelar="' + esc(e.id) + '">Cancelar la invitación</button>';
      return c + '</div>';
    }).join('');
    return t;
  }
  function pintar(){
    const vacio = !d.mias.length && !(d.admin && d.recibidas.length) && !d.puede;
    const guardado = { g: (document.getElementById('eogGrupo') || {}).value, t: (document.getElementById('eogTitulo') || {}).value, f: (document.getElementById('eogFecha') || {}).value, l: (document.getElementById('eogLugar') || {}).value };
    caja.innerHTML = '<div class="eog-in"><button type="button" class="eog-volver" id="eogVolver">‹ Volver</button>'
      + '<h2 class="eog-t">Eventos con otros grupos</h2><p class="eog-s">' + (d.puede ? 'Invita a otro grupo a una Ryder. Sus jugadores siguen en su grupo.' : 'Eventos que otro grupo ha organizado con el tuyo.') + '</p>'
      + bloqueMias() + bloqueRecibidas() + bloqueEnviadas()
      + (vacio ? '<div class="eog-card"><div class="eog-p">Ahora mismo no hay ningún evento con otros grupos.</div></div>' : '') + '</div>';
    ['g:eogGrupo', 't:eogTitulo', 'f:eogFecha', 'l:eogLugar'].forEach(k => { const [a, id] = k.split(':'), el = document.getElementById(id); if(el && guardado[a]) el.value = guardado[a]; });
  }
  async function abrirPant(){
    if(window.acgolfLiga && window.acgolfLiga.abrir && pantLiga.hidden) window.acgolfLiga.abrir();
    caja.hidden = false; pintar(); caja.scrollTop = 0; await leer(); if(!caja.hidden) pintar();
  }
  const cerrar = () => { caja.hidden = true; };
  // _poner: para el revisor de diseño (pone datos de ejemplo y abre la pantalla sin hablar con la base)
  function poner(x, apuntar){ d = Object.assign({ puede: false, admin: false, enviadas: [], recibidas: [], mias: [], grupos: [] }, x); if(apuntar){ abierto = apuntar; miembros[apuntar] = GENTE.map(g => ({ user_id: g[0], nombre: g[1] })); marcados = { u1: true }; } else abierto = null; pantLiga.hidden = false; caja.hidden = false; pintar(); }
  window.acgolfEventosOtros = { abrir: abrirPant, cerrar, _poner: poner };

  async function accion(fn, args){ const r = await rpc(fn, args); if(r && typeof r === 'object'){ d = Object.assign(d, r); pintar(); pintarFila(); pintarInicio(); } return r; }
  caja.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if(!b) return;
    if(b.id === 'eogVolver'){ cerrar(); return; }
    if(b.id === 'eogEnviar'){
      const g = document.getElementById('eogGrupo').value, t = document.getElementById('eogTitulo').value.trim(), f = document.getElementById('eogFecha').value, l = document.getElementById('eogLugar').value.trim();
      if(!g) return alert('Elige el grupo invitado.'); if(!t) return alert('Ponle un nombre a la Ryder.'); if(!f) return alert('Elige la fecha.');
      const r = await accion('eog_invitar', { p_grupo: g, p_titulo: t, p_fecha: f, p_lugar: l || null });
      if(r){ ['eogTitulo', 'eogFecha', 'eogLugar'].forEach(i => { const el = document.getElementById(i); if(el) el.value = ''; }); }
      return;
    }
    if(b.dataset.resp !== undefined){
      const si = b.dataset.resp === '1';
      if(!await acgolfConfirmar(si ? '¿Aceptar la invitación? Después podrán apuntar a jugadores de tu grupo.' : '¿No aceptar la invitación?')) return;
      await accion('eog_responder', { p_id: b.dataset.id, p_acepta: si }); return;
    }
    if(b.dataset.cancelar){ if(!await acgolfConfirmar('¿Cancelar esta invitación?')) return; await accion('eog_cancelar', { p_id: b.dataset.cancelar }); return; }
    if(b.dataset.apuntar){
      const id = b.dataset.apuntar, e = d.enviadas.find(x => x.id === id), ms = await rpc('eog_miembros', { p_id: id }); if(!Array.isArray(ms)) return;
      miembros[id] = ms; marcados = {}; ((e && e.jugadores) || []).forEach(j => { marcados[j.user_id] = true; }); abierto = id; pintar(); return;
    }
    if(b.dataset.guardar){
      const ids = Object.keys(marcados).filter(k => marcados[k]);
      const r = await accion('eog_apuntar', { p_id: b.dataset.guardar, p_jugadores: ids }); if(r){ abierto = null; pintar(); } return;
    }
  });
  caja.addEventListener('change', ev => { const c = ev.target.closest('input[data-uid]'); if(c) marcados[c.dataset.uid] = c.checked; });

  // ---- Fila en la pestaña Liga (solo si hay algo que hacer) y tarjeta en el Inicio (jugadores apuntados) ----
  function pintarFila(){
    const cab = pantLiga.querySelector('.lg-cab'); if(!cab) return;
    let f = document.getElementById('lgEventosOtros');
    const pend = d.admin ? d.recibidas.filter(e => e.estado === 'pendiente').length : 0;
    if(!(d.puede || pend || d.mias.length)){ if(f) f.hidden = true; return; }
    if(!f){
      f = document.createElement('div'); f.className = 'lg-card'; f.id = 'lgEventosOtros';
      f.innerHTML = '<button type="button" class="lg-row"><span class="lg-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="#E9CF8C" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5M13 14.5c.8-.4 1.6-.5 2.5-.5 3 0 5.5 2 5.5 5"/></svg></span><span class="lg-tx"><b>Eventos con otros grupos</b><span></span></span><i class="lg-fl" aria-hidden="true"></i></button>';
      f.querySelector('button').addEventListener('click', abrirPant);
    }
    f.querySelector('.lg-tx span').textContent = pend ? (pend === 1 ? '1 invitación esperando tu respuesta' : pend + ' invitaciones esperando tu respuesta') : (d.puede ? 'Invita a otro grupo a una Ryder' : 'Eventos en los que te han apuntado');
    const ant = document.getElementById('lgCircuito') || cab;
    if(f.previousElementSibling !== ant) ant.after(f);
    f.hidden = false;
  }
  function pintarInicio(){
    const box = document.getElementById('convHome'); if(!box) return;
    box.querySelectorAll(':scope > .eog-inicio').forEach(n => n.remove());
    d.mias.forEach(e => {
      const n = document.createElement('button'); n.type = 'button'; n.className = 'ip-card eog-inicio'; if(e.fecha) n.dataset.fecha = String(e.fecha).slice(0, 10);
      n.innerHTML = '<span class="eog-tag">INVITADOS POR ' + esc(String(e.grupo).toUpperCase()) + '</span><span class="eog-h">' + esc(e.titulo) + '</span><span class="eog-p">' + esc(larga(e.fecha)) + (e.lugar ? ' · ' + esc(e.lugar) : '') + '</span><span class="eog-ir">VER EL EVENTO ›</span>';
      n.addEventListener('click', abrirPant); box.appendChild(n);
    });
  }
  // Al volver al Inicio o a la Liga se repasa (puede haber una invitación nueva)
  if(typeof window.goTo === 'function'){ const ir = window.goTo; window.goTo = function(n){ const r = ir.apply(this, arguments); setTimeout(leer, 500); return r; }; }
  setInterval(() => { if(!caja.hidden && pantLiga.hidden) cerrar(); pintarFila(); }, 800);
  (function esperar(n){
    if(DEMO || window.miPerfil){ leer(); if(DEMO && ROL !== 'x') setTimeout(abrirPant, 600); return; }
    if(n < 120) setTimeout(() => esperar(n + 1), 500);
  })(0);
})();
