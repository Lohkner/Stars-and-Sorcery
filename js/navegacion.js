/* ══════════════════════════════════════════════════════════════
   Navegación: botón Atrás, Escape y foco (v95).

   Atrás del sistema salía de la app con la ficha a medias. Ahora cada
   capa abierta (ficha, gestor, paso del Asistente, Ajustes, dado…) tiene
   su entrada en el historial, y Atrás cierra la de más arriba.

   Aquí NO se cierra nada a mano: se llama a los mismos cierres de los
   botones (closeAptManager, closeSettings, goHome…), que son los que
   ponen el escudo contra toques que traspasan.
══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const PANELES = {
    apt_panel:    () => app.closeAptManager(),
    talent_panel: () => app.closeTalentManager(),
    db_panel:     () => app.closeDatabaseEditor(),
    wiz_panel:    () => $('wiz_back').onclick(),   // un paso atrás, o salir
  };
  const abierto  = id => !!$(id)?.classList.contains('fs-open');
  const enFicha  = () => !$('app-screen').classList.contains('hidden');
  const dadoVivo = () => { const c = $('dice-overlay').classList; return c.contains('active') && !c.contains('closing'); };

  /** Cierres de lo que está abierto, de abajo arriba. */
  function capas() {
    const c = [];
    if (enFicha()) c.push(() => app.goHome());
    if ($('sdial_menu')?.classList.contains('open')) c.push(() => app.toggleDial());
    Object.keys(PANELES).filter(abierto).forEach(id => {
      c.push(PANELES[id]);
      // Cada paso del Asistente cuenta: Atrás retrocede uno.
      if (id === 'wiz_panel') for (let i = app._wizPaso(); i > 0; i--) c.push(PANELES[id]);
    });
    if (dadoVivo()) c.push(() => app.closeDiceOverlay());
    if ($('settings_modal').open) c.push(() => app.closeSettings());
    if ($('crop_modal').open) c.push(() => { app._tapShield(); app.cancelCrop(); });
    for (let i = UI.vivos(); i > 0; i--) c.push(() => UI.cancelarUltimo());
    return c;
  }

  /* ── Historial: tantas entradas como capas ─────────────────────── */
  const leer = () => (history.state && history.state.ssn) | 0;
  let n = leer(), viajando = 0, espera = 0;

  function sincronizar() {
    espera = 0;
    if (viajando) return;
    const d = capas().length;
    if (d > n) {
      while (n < d) { n++; history.pushState({ ssn: n }, ''); }
    } else if (d < n) {
      // Algo se cerró con su propio botón: sobran entradas.
      viajando = setTimeout(() => { viajando = 0; n = leer(); }, 1000);
      history.go(d - n);
    }
  }
  const pedir = () => { if (!espera) espera = setTimeout(sincronizar, 60); };

  addEventListener('popstate', () => {
    n = leer();
    if (viajando) { clearTimeout(viajando); viajando = 0; pedir(); return; }
    let c = capas();
    while (c.length > n) {
      c[c.length - 1]();
      const despues = capas();
      if (despues.length >= c.length) break;   // pidió confirmación: se queda
      c = despues;
    }
    pedir();
  });

  /* ── Escape: igual que Atrás, pero sin salir de la ficha ───────── */
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if (app._confirmOpen || document.querySelector('dialog[open]')) return;  // lo cierran ellos
    if (e.target.type === 'search' && e.target.value) return;                // antes vacía el buscador
    const c = capas();
    if (c.length > (enFicha() ? 1 : 0)) c[c.length - 1]();
  });

  /* ── Foco: lo que no se ve no se puede enfocar ─────────────────── */
  let panelAntes = '';
  function inertes() {
    const panel = Object.keys(PANELES).find(abierto) || '';
    Object.keys(PANELES).forEach(id => { $(id).inert = !abierto(id); });
    $('home-screen').inert = !!panel || enFicha();
    $('app-screen').inert  = !!panel || !enFicha();
    if (panel && panel !== panelAntes) {
      try { $(panel).querySelector('.fs-hdr-back').focus({ preventScroll: true }); } catch (_) { /* sin foco */ }
    }
    panelAntes = panel;
  }

  const cambio = () => { inertes(); pedir(); };
  const obs = new MutationObserver(cambio);
  [...Object.keys(PANELES), 'home-screen', 'app-screen', 'dice-overlay', 'sdial_menu', 'settings_modal', 'crop_modal']
    .forEach(id => $(id) && obs.observe($(id), { attributes: true, attributeFilter: ['class', 'open'] }));
  document.addEventListener('ss:capas', pedir);
  cambio();
})();
