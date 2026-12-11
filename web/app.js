/* ObraClara - aplicacion
   Regla de diseno: ningun dato se muestra sin decir de cuando es, de donde
   viene y que significa. Se trata a la persona de "usted" en todo el sitio. */
(function () {
  "use strict";
  const G = window.Graficos;
  const main = document.getElementById("contenido");
  const cache = {};
  let redibujar = [];

  /* ---------------- utilidades ---------------- */
  const hoyISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const diasEntre = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
  const num = (v, dec = 0) => Number(v).toLocaleString("es-CR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const fechaLarga = (iso) => `${DIAS[new Date(iso + "T12:00").getDay()]} ${G.fLarga(iso)}`;
  const mediana = (arr) => { const a = [...arr].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  const urlBase = () => location.href.split("#")[0];

  async function cargar(nombre) {
    if (!cache[nombre]) {
      const r = await fetch(`datos/${nombre}.json`, { cache: "no-cache" });
      if (!r.ok) throw new Error(`No se pudo cargar ${nombre}.json (${r.status})`);
      cache[nombre] = await r.json();
    }
    return cache[nombre];
  }

  const ICONOS = {
    aviso: '<svg class="icono" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 21h20L12 3z" fill="var(--aviso)" stroke="#7a5600" stroke-width="1.2" stroke-linejoin="round"/><path d="M12 10v5" stroke="#3b2a00" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="18" r="1.3" fill="#3b2a00"/></svg>',
    critico: '<svg class="icono" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2h8l6 6v8l-6 6H8l-6-6V8z" fill="var(--critico)"/><path d="M12 7v6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="17" r="1.4" fill="#fff"/></svg>',
    info: '<svg class="icono" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="var(--acento)"/><path d="M12 11v6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="7.5" r="1.4" fill="#fff"/></svg>',
    bien: '<svg class="icono" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="var(--bien)"/><path d="m7 12.5 3.2 3.2L17 9" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  ICONOS.nd = '<svg class="icono" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="var(--texto-3)"/><path d="M9.3 9.2a2.8 2.8 0 1 1 3.9 2.6c-.8.4-1.2 1-1.2 1.9v.5" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="12" cy="17.4" r="1.3" fill="#fff"/></svg>';
  const aviso = (tipo, titulo, texto) => `<div class="aviso ${tipo === "aviso" ? "" : tipo}" role="note">${ICONOS[tipo]}<p><strong>${titulo}</strong>${texto}</p></div>`;

  /* Iconos de linea para pestanas y accesos directos */
  const trazo = (d) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICO = {
    resumen: trazo('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM8.5 12h7M8.5 16h5"/>'),
    actividad: trazo('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    fotos: trazo('<path d="M3 8h3l2-3h8l2 3h3v12H3z"/><circle cx="12" cy="13" r="4"/>'),
    cambios: trazo('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    plazos: trazo('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 15h3"/>'),
    satelite: trazo('<path d="m13 7 4 4M4 20l3-3M9.5 14.5l-3-3 5-5 3 3zM14 10l6-6M17 17a6 6 0 0 0-6-6"/>'),
    crecida: trazo('<path d="M2 15c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2M2 20c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2M12 3v8m-3-3 3 3 3-3"/>'),
    compartir: trazo('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>'),
    fuentes: trazo('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>'),
    limpieza: trazo('<path d="M4 6h16M7 12h10M10 18h4"/>'),
    cruce: trazo('<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>'),
    limites: trazo('<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>'),
    herramientas: trazo('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>'),
    actualizar: trazo('<path d="M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6"/>'),
  };

  /* Ilustraciones decorativas (generadas con IA). Si el archivo no existe, se
     ve un degradado: la pagina nunca queda rota mientras falte una imagen. */
  const arte = (nombre, clase, alt = "") =>
    `<div class="arte ${clase}"><img src="medios/arte/${nombre}.jpg" alt="${esc(alt)}" loading="lazy" onerror="this.remove()"></div>`;

  /* Guia junto a cada grafico: que muestra, como se lee, que nos dice */
  const conGuia = (grafHTML, g) => `<div class="con-guia"><div class="con-guia-grafico">${grafHTML}</div>
    <aside class="guia" aria-label="Cómo leer este gráfico"><p class="guia-titulo">${ICONOS.info}Cómo leer este gráfico</p>
      <dl><dt>Qué muestra</dt><dd>${g.muestra}</dd><dt>Cómo se lee</dt><dd>${g.lee}</dd><dt>Qué nos dice</dt><dd>${g.dice}</dd></dl></aside></div>`;

  /* Pestanas: cada vista marca sus secciones con data-pestana; aqui se deja
     solo la activa (los graficos de las demas no se dibujan) y se arma el menu. */
  function organizarPestanas(base, pestanas, activa, etiqueta) {
    const secciones = [...main.querySelectorAll("[data-pestana]")];
    const hay = pestanas.filter((p) => secciones.some((s) => s.dataset.pestana === p.id));
    const act = hay.find((p) => p.id === activa) || hay[0];
    secciones.forEach((s) => { if (s.dataset.pestana !== act.id) s.remove(); });
    // Fuera de la primera pestana la cabecera se compacta: el contenido queda a la vista sin bajar.
    if (act !== hay[0]) main.querySelector(".hero")?.classList.add("compacto");
    main.querySelector(".pestanas-lugar").outerHTML = `<nav class="pestanas" aria-label="${etiqueta}"><ul>${hay
      .map((p) => `<li><a href="#/${base}/${p.id}"${p === act ? ' aria-current="page"' : ""}>${ICO[p.icono] || ""}<span>${p.titulo}</span></a></li>`)
      .join("")}</ul></nav>`;
    const atajos = main.querySelector("[data-atajos]");
    if (atajos) atajos.innerHTML = hay.filter((p) => p !== act).map((p) =>
      `<a class="atajo" href="#/${base}/${p.id}">${ICO[p.icono] || ""}<span><strong>${p.titulo}</strong><small>${p.desc}</small></span></a>`).join("");
    const sig = hay[hay.indexOf(act) + 1];
    if (sig) main.querySelector(".pestanas-contenido").insertAdjacentHTML("beforeend",
      `<p class="siguiente"><a class="btn" href="#/${base}/${sig.id}">Siguiente: ${sig.titulo} <span aria-hidden="true">→</span></a></p>`);
    document.title += ` · ${act.titulo}`;
  }
  const marcoPestanas = (secciones) => `<div class="con-pestanas"><div class="pestanas-lugar"></div><div class="pestanas-contenido">${secciones}</div></div>`;
  const seccionAtajos = (pestana = "resumen") => `<section class="tarjeta" data-pestana="${pestana}" aria-labelledby="t-atajos">
      <p class="pregunta">Siga explorando</p><h2 id="t-atajos">Más sobre esta obra</h2><div class="atajos" data-atajos></div></section>`;
  const ponerWA = (texto) => { const w = document.getElementById("wa"); if (w) w.innerHTML = bloqueWhatsApp(texto); };

  /* Frescura: cuantos dias tiene el dato mas reciente */
  function frescura(ultimaISO) {
    if (!ultimaISO) return { nivel: "critico", color: "var(--critico)", texto: "Sin datos publicados", dias: null };
    const d = diasEntre(ultimaISO, hoyISO());
    if (d <= 7) return { nivel: "bien", color: "var(--bien)", texto: `Actualizado hace ${d} día${d === 1 ? "" : "s"}`, dias: d };
    if (d <= 30) return { nivel: "aviso", color: "var(--aviso)", texto: `Última imagen hace ${d} días`, dias: d };
    return { nivel: "critico", color: "var(--critico)", texto: `Desactualizado: última imagen hace ${tiempoLegible(d)}`, dias: d };
  }
  function tiempoLegible(d) {
    if (d < 60) return `${d} días`;
    const meses = Math.round(d / 30.44);
    if (meses < 24) return `${meses} meses`;
    return `${num(d / 365.25, 1)} años`;
  }
  const chip = (color, texto) => `<li class="chip"><span class="punto" style="background:${color}" aria-hidden="true"></span>${texto}</li>`;

  function tablaHTML(cabeceras, filas, numericas = []) {
    return `<div class="tabla-scroll"><table><thead><tr>${cabeceras.map((c, i) => `<th${numericas.includes(i) ? ' class="num"' : ""} scope="col">${c}</th>`).join("")}</tr></thead><tbody>${filas
      .map((f) => `<tr>${f.map((v, i) => `<td${numericas.includes(i) ? ' class="num"' : ""}>${v}</td>`).join("")}</tr>`)
      .join("")}</tbody></table></div>`;
  }
  const detallesTabla = (titulo, html) => `<details class="tabla-datos"><summary>${titulo}</summary>${html}</details>`;

  function grafico(id, fn) {
    const c = document.getElementById(id);
    if (!c) return;
    const dibujar = () => fn(c);
    dibujar();
    redibujar.push(dibujar);
  }

  /* ---------------- estado de cada obra ---------------- */
  /* Respuesta directa a "¿va a tiempo?", siempre con fuente y fecha del dato.
     Si no hay plan publicado se dice "no se puede saber": actividad no es avance. */
  function estadoObra(o, fechaCorte) {
    const p = o.plan_oficial, pp = o.plan_prensa;
    if (p) {
      const fuera = hoyISO() > p.ejecucion_fin_previsto && p.avance_fisico < 100;
      const meses = Math.round(diasEntre(p.ejecucion_fin_previsto, hoyISO()) / 30.44);
      return {
        clase: fuera ? "atraso" : "plazo", icono: fuera ? "critico" : "bien", etiqueta: fuera ? "Con atraso" : "En plazo",
        detalle: fuera
          ? `Debía terminar el ${G.fLarga(p.ejecucion_fin_previsto)} y lleva ${num(p.avance_fisico)} % de avance físico: ${meses} meses fuera de plazo.`
          : `El plazo vence el ${G.fLarga(p.ejecucion_fin_previsto)}; avance físico ${num(p.avance_fisico)} %.`,
        fuente: "MapaInversiones (MIDEPLAN)", fecha: `consultado el ${G.fLarga(fechaCorte)}`,
      };
    }
    if (pp) {
      const tarde = pp.dias_despues_del_plazo > 0;
      return {
        clase: tarde ? "tarde" : "plazo", icono: tarde ? "aviso" : "bien", etiqueta: tarde ? "Terminó con atraso" : "Terminó a tiempo",
        detalle: `Abrió el ${G.fLarga(pp.apertura)}${tarde ? `, ${pp.dias_despues_del_plazo} días después del plazo anunciado (${pp.plazo_dias} días)` : ", dentro del plazo anunciado"}.`,
        fuente: "notas de prensa del MOPT", fecha: `apertura del ${G.fLarga(pp.apertura)}`,
      };
    }
    return {
      clase: "nd", icono: "nd", etiqueta: "No se puede saber",
      detalle: "No hay un plan oficial publicado con el cual comparar. Las cámaras muestran actividad, pero actividad no es lo mismo que avance.",
      fuente: "búsqueda en MapaInversiones (MIDEPLAN)", fecha: `última foto del ${G.fLarga(o.evidencia_hasta)}`,
    };
  }
  const insignia = (e) => `<span class="insignia ${e.clase}">${ICONOS[e.icono]}${e.etiqueta}</span>`;
  const bloqueEstado = (e) => `<div class="estado ${e.clase}">
      <p class="estado-pregunta">¿Va a tiempo?</p>
      <p class="estado-respuesta">${insignia(e)}</p>
      <p class="estado-detalle">${e.detalle}</p>
      <p class="estado-fuente">Fuente: ${e.fuente} · ${e.fecha}</p>
    </div>`;
  const heroObra = (o, e) => `
      <header class="hero hero-obra">
        <div class="hero-texto">
          <nav class="miga" aria-label="Ruta"><a href="#/">Inicio</a><span aria-hidden="true">›</span><a href="#/" data-ir="lista-obras">Obras</a><span aria-hidden="true">›</span><span>${esc(o.nombre)}</span></nav>
          <h1 id="t-obra">${esc(o.nombre)}</h1>
          <p class="lugar">${esc(o.ubicacion)}</p>
          ${bloqueEstado(e)}
        </div>
        ${arte(`obra-${o.id}`, `hero-arte arte-${o.id}`)}
      </header>`;

  /* =========================================================
     Vista: inicio
     ========================================================= */
  async function vistaInicio() {
    const { obras, fecha_corte } = await cargar("obras");
    document.title = "ObraClara · ¿Cómo va la obra?";
    const tarjetas = obras.map((o) => {
      const f = frescura(o.evidencia_hasta);
      const e = estadoObra(o, fecha_corte);
      return `<li><a class="obra-card" href="#/obra/${o.id}">
        ${arte(`obra-${o.id}`, `obra-card-arte arte-${o.id}`)}
        <div class="obra-card-cuerpo">
          ${insignia(e)}
          <h3>${esc(o.nombre)}</h3>
          <p class="lugar">${esc(o.ubicacion)}</p>
          <p>${e.detalle}</p>
          <ul class="chips" aria-label="Estado de los datos">
            ${chip(f.color, f.texto)}
            ${chip("var(--texto-3)", `${num(o.imagenes)} imágenes en ${o.dias_con_imagenes} días`)}
          </ul>
          <span class="ir">Ver la obra <span aria-hidden="true">→</span></span>
        </div>
      </a></li>`;
    }).join("");
    const ESTADOS = [
      ["bien", "plazo", "En plazo", "La obra avanza dentro de la fecha prevista."],
      ["aviso", "tarde", "Terminó con atraso", "Ya abrió, pero después del plazo anunciado."],
      ["critico", "atraso", "Con atraso", "Pasó su fecha de fin y no ha terminado."],
      ["nd", "nd", "No se puede saber", "No hay un plan publicado con qué comparar."],
    ];

    const filas = obras.map((o) => {
      const p = o.plan_oficial, pp = o.plan_prensa;
      return [
        `<a href="#/obra/${o.id}">${esc(o.nombre)}</a>`,
        o.evidencia_hasta ? `${G.fLarga(o.evidencia_hasta)}<br><small>hace ${tiempoLegible(diasEntre(o.evidencia_hasta, hoyISO()))}</small>` : "—",
        o.dias_con_imagenes || "0",
        p ? `${G.fLarga(p.ejecucion_fin_previsto)}` : pp ? `${G.fLarga(pp.fin_previsto)}<br><small>prensa</small>` : "No publicado",
        p ? `${num(p.avance_fisico)} %` : pp ? `Abierta el ${G.fLarga(pp.apertura)}<br><small>prensa</small>` : "No publicado",
        p ? `₡${num(p.costo_millones_crc)} millones` : pp ? `Más de US$ ${num(pp.monto_final_usd / 1e6, 1)} millones<br><small>prensa</small>` : "No publicado",
        o.fuentes.join(" + "),
      ];
    });

    main.innerHTML = `
      <header class="hero hero-inicio">
        <div class="hero-texto">
          <p class="sobretitulo">Obras públicas de Costa Rica, explicadas con datos abiertos</p>
          <h1>¿Cómo va la obra?</h1>
          <p class="hero-bajada">Vea en un minuto si una obra va a tiempo, qué muestran sus cámaras y qué tan confiables son los datos. Cada dato dice de cuándo es y de dónde viene.</p>
          <div class="acciones">
            <a class="btn primario grande" href="#/" data-ir="lista-obras">Ver las obras</a>
            <a class="btn grande" href="#/avisos">Recibir avisos por WhatsApp</a>
          </div>
        </div>
        ${arte("portada", "hero-fondo arte-portada")}
      </header>

      <section id="lista-obras" class="bloque" aria-labelledby="t-obras">
        <h2 id="t-obras" class="titulo-bloque">Las obras</h2>
        <p class="bajada">Elija una obra para ver su estado, sus fotos y de dónde salen los datos.</p>
        <ul class="obras">${tarjetas}</ul>
      </section>

      <section class="bloque" aria-labelledby="t-estados">
        <h2 id="t-estados" class="titulo-bloque">Cómo leer el estado de una obra</h2>
        <ul class="estados-guia">${ESTADOS.map(([ic, cl, t, d]) => `<li class="${cl}">${ICONOS[ic]}<span><strong>${t}</strong>${d}</span></li>`).join("")}</ul>
        <p class="nota">Siempre usamos ícono y texto, nunca solo color. Nada de esta página desaparece solo.</p>
      </section>

      <section class="tarjeta" aria-labelledby="t-comparar">
        <p class="pregunta">Comparar</p>
        <h2 id="t-comparar">Las obras lado a lado</h2>
        <p class="bajada">Lo que cada fuente pública dice hoy de cada obra. “No publicado” significa que lo buscamos y no existe en las fuentes abiertas.</p>
        <div class="comparar">${tablaHTML(["Obra", "Última imagen", "Días con imágenes", "Fin previsto", "Avance físico", "Costo", "Fuentes"], filas, [2])}</div>
        <p class="nota">Datos procesados el ${G.fLarga(fecha_corte)}. <a href="#/fuentes">Ver fuentes y método</a>.</p>
      </section>

      <section class="banda-canal" aria-labelledby="t-canal-inicio">
        <div>
          <p class="pregunta">Recibir avisos sin entrar a la página</p>
          <h2 id="t-canal-inicio">Un resumen de las obras en su WhatsApp</h2>
          <p>Todos los días, el mismo programa que actualiza los datos escribe un resumen corto de cada obra y lo publica en el canal comunitario. Si una fuente cambió algo (fotos nuevas, otro avance, otra fase), el aviso lo dice primero.</p>
          <p><a class="btn wa grande" href="#/avisos">Ver el último aviso y seguir el canal</a></p>
        </div>
        ${arte("avisos", "banda-arte arte-avisos")}
      </section>`;
  }

  /* =========================================================
     Vista: Escuela de Limoncito
     ========================================================= */
  async function vistaLimoncito(sub) {
    const [{ obras, cruces, fecha_corte }, L, V] = await Promise.all([cargar("obras"), cargar("limoncito"), cargarOpcional("vision")]);
    const o = obras.find((x) => x.id === "limoncito");
    const cruce = cruces.find((c) => c.obra === "limoncito");
    const conf = L.confiabilidad;
    const dias = L.dias;
    const f = frescura(o.evidencia_hasta);
    document.title = `ObraClara · ${o.nombre}`;

    // indicadores observables
    const conActividad = dias.filter((d) => d.con_actividad).length;
    const medPersonas = mediana(dias.filter((d) => d.personas_mediana != null).map((d) => d.personas_mediana));
    const diasGrua = dias.filter((d) => d.grua_torre).length;
    const ok = L.imagenes.filter((i) => i.analizable);
    const etapasCont = {};
    ok.forEach((i) => (i.etapas || []).forEach((e) => (etapasCont[e] = (etapasCont[e] || 0) + 1)));
    const ETAPAS = ["Movimiento de tierras", "Estructura de concreto", "Mampostería", "Cubierta", "Acabados interiores"];

    // semanas con presencia de etapas (para el mapa de calor)
    const semanas = L.semanas.map((w, j, arr) => {
      const ds = dias.filter((d) => d.fecha >= w.desde && d.fecha <= w.hasta);
      const presencia = {};
      ETAPAS.forEach((e) => (presencia[e] = ds.reduce((s, d) => s + (d.presencia_etapas[e] || 0), 0)));
      return { ...w, presencia, analizables: w.imagenes_analizables, mesNuevo: j > 0 && w.desde.slice(5, 7) !== arr[j - 1].desde.slice(5, 7) };
    });
    const primeraCubierta = semanas.find((w) => w.analizables && w.presencia["Cubierta"] / w.analizables >= 0.2);

    // maquinaria: dias con presencia
    const maqDias = {};
    dias.forEach((d) => Object.keys(d.maquinaria).forEach((m) => (maqDias[m] = (maqDias[m] || 0) + 1)));
    const maqItems = Object.entries(maqDias).sort((a, b) => b[1] - a[1]).slice(0, 8)
      .map(([m, n]) => ({ etiqueta: m, valor: n, tip: `<b>${m}</b><br>Vista en ${n} de ${dias.length} días con imágenes` }));

    const andamiosDias = new Set(L.imagenes.filter((i) => (i.estructuras_temporales || []).length).map((i) => i.fecha)).size;
    const confItems = [
      { etiqueta: "Imágenes que la IA pudo analizar", valor: pct(conf.imagenes_analizables, conf.imagenes_totales), color: "var(--serie-1)",
        tip: `${conf.imagenes_analizables} de ${conf.imagenes_totales} imágenes. Las demás tienen el error “Imagen no analizable”.` },
      { etiqueta: "Imágenes con visibilidad “Mala”", valor: pct(conf.imagenes_vis_mala, conf.imagenes_analizables), color: "var(--serie-2)",
        tip: `${conf.imagenes_vis_mala} de ${conf.imagenes_analizables} imágenes analizables. En ellas un conteo de 0 personas no se puede comprobar.` },
      { etiqueta: "Imágenes donde no se ve el equipo de protección", valor: pct(conf.epp_no_determinable, conf.imagenes_analizables), color: "var(--serie-2)",
        tip: `${conf.epp_no_determinable} imágenes con uso de casco “No determinable”.` },
      { etiqueta: "Imágenes sin etapa identificable", valor: pct(conf.imagenes_etapa_nd, conf.imagenes_analizables), color: "var(--serie-2)",
        tip: `${conf.imagenes_etapa_nd} imágenes con etapa vacía o “No determinable”.` },
      { etiqueta: "Días con etapas contradictorias", valor: pct(conf.dias_contradictorios, conf.dias), color: "var(--serie-2)",
        tip: `${conf.dias_contradictorios} de ${conf.dias} días: dos imágenes del mismo día indican etapas sin nada en común.` },
    ];

    const ultimoDia = dias[dias.length - 1].fecha;
    main.innerHTML = heroObra(o, estadoObra(o, fecha_corte)) + marcoPestanas(`
      <section class="tarjeta" data-pestana="resumen" aria-labelledby="t-plan">
        <p class="pregunta">¿Va según lo planeado?</p>
        <p class="respuesta" id="t-plan">No se puede saber con los datos públicos.</p>
        <p>Esta obra no tiene cronograma, plazo ni monto en MapaInversiones: la buscamos por nombre entre los ${cruce.proyectos_revisados} proyectos del cantón de Limón y no aparece. Sin un plan oficial no hay con qué comparar lo que muestran las cámaras. <strong>Lo que sí se puede observar entre enero y abril de 2026:</strong></p>
        <div class="cifras">
          <div class="cifra"><div class="valor">${conActividad}<small> de ${dias.length}</small></div><div class="etiqueta">días hábiles con trabajo visible (personas o maquinaria)</div></div>
          <div class="cifra"><div class="valor">${num(medPersonas)}</div><div class="etiqueta">personas por imagen en un día típico (mediana)</div></div>
          <div class="cifra"><div class="valor">${diasGrua}<small> días</small></div><div class="etiqueta">con grúa torre en el sitio</div></div>
          <div class="cifra"><div class="valor">${pct(etapasCont["Estructura de concreto"] || 0, ok.length)} %</div><div class="etiqueta">de las imágenes muestran estructura de concreto</div></div>
        </div>
        ${aviso("aviso", "Actividad no es avance.", " Más personas o máquinas no significa que la obra avance más rápido. Sin un plan oficial, estas cifras solo dicen que hubo trabajo.")}
        ${aviso(f.nivel, `Estos datos tienen ${tiempoLegible(f.dias)}.`, ` La última imagen publicada es del ${fechaLarga(o.evidencia_hasta)}. Desde entonces no hay imágenes nuevas, así que nada de esta página describe la obra hoy.`)}
      </section>

      <section class="tarjeta" data-pestana="resumen" aria-labelledby="t-ficha">
        <p class="pregunta">Qué se construye y dónde</p>
        <h2 id="t-ficha">Ficha de la obra</h2>
        <dl class="ficha-meta">
          <dt>Qué es</dt><dd>${esc(o.que_es)}</dd>
          <dt>Dónde</dt><dd>${esc(o.ubicacion)}</dd>
          <dt>Quién ejecuta</dt><dd>No publicado</dd>
          <dt>Evidencia</dt><dd>${num(o.imagenes)} imágenes de cámara, ${o.dias_con_imagenes} días hábiles (${G.fLarga(o.evidencia_desde)} – ${G.fLarga(o.evidencia_hasta)})</dd>
        </dl>
      </section>
      ${seccionAtajos()}

      <section class="tarjeta" data-pestana="actividad" aria-labelledby="t-etapas">
        <p class="pregunta">¿Qué se estuvo construyendo?</p>
        <h2 id="t-etapas">La estructura de concreto domina; la cubierta aparece ${primeraCubierta ? `desde la semana del ${G.fCorta(primeraCubierta.desde)}` : "poco"}</h2>
        ${conGuia(`<div id="g-etapas" class="grafico"></div>
        <ul class="leyenda" aria-label="Escala de color">
          <li><span class="muestra" style="background:var(--seq-0)"></span>0 %</li>
          <li><span class="muestra" style="background:var(--seq-1)"></span>menos de 10 %</li>
          <li><span class="muestra" style="background:var(--seq-3)"></span>30–55 %</li>
          <li><span class="muestra" style="background:var(--seq-5)"></span>80 % o más</li>
          <li><span class="muestra" style="background:var(--serie-2);border-radius:50%"></span>días con etapas contradictorias</li>
        </ul>`, {
          muestra: "Qué etapas de la construcción reconoció la IA en las fotos de cada semana.",
          lee: "Cada fila es una etapa y cada columna, una semana (de enero a abril). Cuanto más oscuro el cuadro, más fotos de esa semana mostraban esa etapa. Pase el cursor o el dedo sobre un cuadro para ver el número.",
          dice: `Casi todas las semanas se ve estructura de concreto; ${primeraCubierta ? `la cubierta (el techo) empieza a verse desde la semana del ${G.fCorta(primeraCubierta.desde)}` : "la cubierta casi no aparece"}. Dice en qué se trabajaba, no cuánto falta.`,
        })}
        ${detallesTabla("Ver los datos en tabla", tablaHTML(["Semana", ...ETAPAS, "Imágenes", "Días contradictorios"],
          semanas.map((w) => [`${G.fCorta(w.desde)}–${G.fCorta(w.hasta)}`, ...ETAPAS.map((e) => `${pct(w.presencia[e], w.analizables)} %`), w.analizables, w.dias_contradictorios]), [1, 2, 3, 4, 5, 6, 7]))}
      </section>

      <section class="tarjeta" data-pestana="actividad" aria-labelledby="t-personas">
        <p class="pregunta">¿Cuánta gente se vio trabajando?</p>
        <h2 id="t-personas">Entre 0 y ${Math.max(...dias.map((d) => d.personas_max ?? 0))} personas por imagen; el último dato es de abril</h2>
        ${conGuia(`<div id="g-personas" class="grafico"></div>
        <ul class="leyenda">
          <li><span class="muestra" style="background:var(--texto-3);opacity:.5;height:12px;width:4px"></span>rango del día</li>
          <li><span class="muestra" style="background:var(--serie-1);border-radius:50%;width:10px;height:10px"></span>mediana</li>
          <li><span class="muestra rayado"></span>sin imágenes</li>
        </ul>`, {
          muestra: "Cuántas personas contó la IA en las 5 fotos de cada día hábil.",
          lee: "Cada línea vertical va del mínimo al máximo de personas en las fotos de ese día; el punto azul es el valor típico (la mediana). El tramo rayado de la derecha es el tiempo sin fotos hasta hoy.",
          dice: `En un día típico se ven unas ${num(medPersonas)} personas por foto. Desde el ${G.fLarga(ultimoDia)} no hay fotos: no sabemos cuánta gente trabaja hoy.`,
        })}
        ${aviso("aviso", "Un 0 no siempre es un 0.", ` En ${conf.ceros_no_verificables} imágenes la IA contó 0 personas con visibilidad “Mala”: en esas fotos no se puede comprobar si había gente. Además, dIAra no marca sobre la imagen a quién contó.`)}
        ${detallesTabla("Ver los datos en tabla", tablaHTML(["Fecha", "Mínimo", "Mediana", "Máximo", "Imágenes analizables", "Visibilidad mala"],
          dias.map((d) => [G.fLarga(d.fecha), d.personas_min ?? "—", d.personas_mediana ?? "—", d.personas_max ?? "—", `${d.analizables} de ${d.imagenes}`, d.imagenes_vis_mala]), [1, 2, 3, 4, 5]))}
      </section>

      <section class="tarjeta" data-pestana="actividad" aria-labelledby="t-maq">
        <p class="pregunta">¿Qué maquinaria se vio?</p>
        <h2 id="t-maq">La grúa torre estuvo presente ${diasGrua} de ${dias.length} días</h2>
        ${conGuia(`<div id="g-maq" class="grafico"></div>`, {
          muestra: "Qué máquinas aparecieron en las fotos y en cuántos días.",
          lee: `Cada barra es una máquina. Cuanto más larga, en más días se vio (de ${dias.length} días con fotos).`,
          dice: `La grúa torre estuvo ${diasGrua} de ${dias.length} días: hubo trabajo en altura casi todo el periodo. Que haya máquinas no prueba que la obra avance.`,
        })}
        <p class="nota">Los andamios metálicos (vistos en ${andamiosDias} días) no se cuentan como maquinaria: son estructuras temporales. El sitio original los clasifica como maquinaria.</p>
      </section>

      <section class="tarjeta" data-pestana="fuentes" aria-labelledby="t-conf">
        <p class="pregunta">¿Qué tan confiables son estos datos?</p>
        <h2 id="t-conf">La IA analizó casi todas las imágenes, pero en muchas no se ve con claridad</h2>
        ${conGuia(`<div id="g-conf" class="grafico"></div>`, {
          muestra: "Los problemas de calidad de las fotos y del análisis de la IA.",
          lee: "Cada barra es un problema; su largo es el porcentaje de fotos (o de días) que lo tienen. Barra más larga = más duda sobre los datos.",
          dice: "Tome los conteos de personas y las etapas como aproximados: en muchas fotos no se ve con claridad.",
        })}
        <p class="nota">Lo calculamos a partir de los propios datos de dIAra. El modelo no publica su margen de error, así que estos porcentajes son un mínimo de la incertidumbre real.</p>
      </section>

      <section class="tarjeta" id="explorar" data-pestana="fotos" aria-labelledby="t-explorar">
        <p class="pregunta">Compruébelo usted</p>
        <h2 id="t-explorar" class="titulo-grande">Compare la foto con lo que dice la IA</h2>
        <ol class="pasos">
          <li><strong>Elija un día</strong> en el calendario. Solo los días con color tienen fotos; el color indica cuántas personas se vieron.</li>
          <li><strong>Mire la foto.</strong> Cada día tiene 5; cámbielas con las miniaturas de abajo.</li>
          <li><strong>Compare</strong> con lo que dice la IA al lado de la foto. ¿Ve usted lo mismo?</li>
        </ol>
        <div id="calendario" class="calendario"></div>
        <div id="visor" aria-live="polite"></div>
      </section>

      ${o.archivo_drive ? `
      <section class="tarjeta" data-pestana="fotos" aria-labelledby="t-drive">
        <p class="pregunta">¿Hay más fotos que las del portal?</p>
        <h2 id="t-drive">Sí: el archivo completo de la cámara tiene ${o.archivo_drive.dias} días, no ${dias.length}</h2>
        <p>El portal muestra 5 fotos por día de ${dias.length} días. En el Drive público de dIAra está todo lo que tomó la cámara, desde el ${G.fLarga(o.archivo_drive.primer_dia)} hasta el ${G.fLarga(o.archivo_drive.ultimo_dia)}. Con ese archivo hicimos el análisis con un modelo de visión de más abajo.</p>
        <p class="nota"><a href="${o.archivo_drive.carpeta}" rel="noopener">Abrir la carpeta en Google Drive</a>. Las fotos del Drive no traen el análisis de la IA de dIAra (personas, etapas); solo la imagen.</p>
      </section>` : ""}

      ${V?.obras?.limoncito ? seccionVision(V, "limoncito", "cambios") : ""}

      <section class="tarjeta" data-pestana="compartir" aria-labelledby="t-wa">
        <p class="pregunta">Compartir con la comunidad</p>
        <h2 id="t-wa">Resumen semanal para WhatsApp</h2>
        <p class="bajada">Un mensaje corto que puede enviarse a un grupo de la comunidad. Elija la semana:</p>
        <label class="sr" for="sel-semana">Semana</label>
        <select id="sel-semana">${L.semanas.map((w, i) => `<option value="${i}"${i === L.semanas.length - 1 ? " selected" : ""}>Semana del ${G.fCorta(w.desde)} al ${G.fLarga(w.hasta)}</option>`).join("")}</select>
        <div id="wa"></div>
      </section>

      <section class="tarjeta" data-pestana="fuentes" aria-labelledby="t-fuentes-obra">
        <p class="pregunta">De dónde salen estos datos</p>
        <h2 id="t-fuentes-obra">Fuentes</h2>
        <ul>
          <li>Imágenes y análisis por IA: <a href="${o.url_origen}" rel="noopener">obrapublica.info/limoncito</a> (CGR, proyecto dIAra). El manifiesto llama a la obra “${esc(o.nombre_alterno)}”; el portal la llama “Escuela de Limoncito”.</li>
          <li>Búsqueda de plan oficial: MapaInversiones (MIDEPLAN). ${esc(cruce.justificacion)}</li>
          <li>Limpieza aplicada: <a href="#/fuentes/limpieza">ver la bitácora completa</a>.</li>
        </ul>
      </section>`);
    organizarPestanas("obra/limoncito", [
      { id: "resumen", titulo: "Resumen", icono: "resumen", desc: "Estado, cifras clave y ficha" },
      { id: "fotos", titulo: "Fotos día por día", icono: "fotos", desc: "Compare cada foto con lo que dice la IA" },
      { id: "actividad", titulo: "Qué se vio en la obra", icono: "actividad", desc: "Etapas, personas y maquinaria" },
      { id: "cambios", titulo: "Cambios con IA", icono: "cambios", desc: "Qué días cambió la escena y un timelapse" },
      { id: "compartir", titulo: "Compartir", icono: "compartir", desc: "Mensaje listo para WhatsApp" },
      { id: "fuentes", titulo: "Fuentes y confianza", icono: "fuentes", desc: "De dónde salen los datos y cuánto confiar" },
    ], sub, "Secciones de la obra");

    grafico("g-etapas", (c) => G.etapasPorSemana(c, semanas, ETAPAS));
    grafico("g-personas", (c) => G.personasPorDia(c, dias, hoyISO()));
    grafico("g-maq", (c) => G.barrasH(c, maqItems, { descripcion: "Barras: días con presencia de cada máquina", formato: (v) => `${v} días`, max: dias.length }));
    grafico("g-conf", (c) => G.barrasH(c, confItems, { descripcion: "Barras: porcentaje de imágenes o días con cada problema de calidad", formato: (v) => `${v} %`, max: 100, etiquetaAncho: 230 }));

    montarCalendario(L, o);
    if (V?.obras?.limoncito) montarVision(V, "limoncito");
    const sel = document.getElementById("sel-semana");
    if (!sel) return;
    const pintarWA = () => {
      const w = L.semanas[+sel.value];
      document.getElementById("wa").innerHTML = bloqueWhatsApp(mensajeLimoncito(w, o, L.semanas.length - 1 === +sel.value));
    };
    sel.addEventListener("change", pintarWA);
    pintarWA();
  }

  function mensajeLimoncito(w, o, esUltima) {
    const dSin = diasEntre(o.evidencia_hasta, hoyISO());
    const lineas = [
      `🏗️ ObraClara · ${o.nombre} (${o.ubicacion})`,
      `Semana del ${G.fCorta(w.desde)} al ${G.fLarga(w.hasta)}`,
      "",
      `• Trabajo visible: ${w.dias_con_actividad} de ${w.dias_con_datos} días con imágenes`,
      `• Personas por imagen: ${w.personas_mediana_prom != null ? `alrededor de ${num(w.personas_mediana_prom)}` : "sin dato"}${w.personas_max != null ? ` (máximo ${w.personas_max})` : ""}`,
      `• Etapas que identificó la IA: ${w.etapas.length ? w.etapas.join(", ") : "no determinable"}`,
      `• Maquinaria más vista: ${w.maquinaria.length ? w.maquinaria.join(", ") : "ninguna"}`,
    ];
    const avisos = [];
    if (w.dias_contradictorios) avisos.push(`${w.dias_contradictorios} día(s) con etapas contradictorias`);
    if (w.imagenes_vis_mala) avisos.push(`${w.imagenes_vis_mala} de ${w.imagenes_analizables} imágenes con visibilidad mala`);
    if (avisos.length) lineas.push("", `⚠️ Calidad del dato: ${avisos.join("; ")}.`);
    if (esUltima || dSin > 30) lineas.push(`⏱️ Ojo: no hay imágenes nuevas desde el ${G.fLarga(o.evidencia_hasta)} (${tiempoLegible(dSin)}).`);
    lineas.push("", "Más personas o máquinas no significa más avance.", `Detalle y fuentes: ${urlBase()}#/obra/${o.id}`);
    return lineas.join("\n");
  }

  function bloqueWhatsApp(texto) {
    return `<p class="mensaje-wa" id="texto-wa">${esc(texto)}</p>
      <div class="acciones">
        <a class="btn wa" href="https://wa.me/?text=${encodeURIComponent(texto)}" target="_blank" rel="noopener">Compartir por WhatsApp</a>
        <button type="button" class="btn" data-copiar>Copiar el texto</button>
      </div>
      <p class="nota" id="copiado" role="status"></p>`;
  }
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-copiar]");
    if (!b) return;
    const t = document.getElementById("texto-wa").textContent;
    const estado = document.getElementById("copiado");
    try { await navigator.clipboard.writeText(t); estado.textContent = "Texto copiado. Péguelo en WhatsApp o en otro canal."; }
    catch { estado.textContent = "No se pudo copiar automáticamente. Seleccione el texto y cópielo a mano."; }
  });

  /* "07:12 Cubierta · 12:04, 12:45 y 13:48 Estructura de concreto" */
  function agruparLecturas(imgs) {
    const grupos = new Map();
    imgs.filter((i) => i.etapas).forEach((i) => {
      const k = i.etapas.join(" + ");
      grupos.set(k, [...(grupos.get(k) || []), i.hora]);
    });
    const unir = (h) => (h.length > 1 ? `${h.slice(0, -1).join(", ")} y ${h[h.length - 1]}` : h[0]);
    return [...grupos].map(([k, h]) => `${unir(h)}: ${k}`).join(" · ");
  }

  /* ---------- calendario + visor de imagenes ---------- */
  function montarCalendario(L, o) {
    const porFecha = Object.fromEntries(L.dias.map((d) => [d.fecha, d]));
    const imgsPorFecha = {};
    L.imagenes.forEach((i) => (imgsPorFecha[i.fecha] = imgsPorFecha[i.fecha] || []).push(i));
    const fechas = L.dias.map((d) => d.fecha);
    const cont = document.getElementById("calendario");
    if (!cont) return;
    const nivel = (m) => (m == null ? 1 : m === 0 ? 1 : m <= 2 ? 2 : m <= 4 ? 3 : m <= 6 ? 4 : 5);
    const [a0, m0] = fechas[0].split("-").map(Number);
    const [a1, m1] = fechas[fechas.length - 1].split("-").map(Number);
    let html = "";
    for (let a = a0, m = m0; a < a1 || (a === a1 && m <= m1); m === 12 ? (a++, (m = 1)) : m++) {
      const primero = new Date(a, m - 1, 1);
      const nDias = new Date(a, m, 0).getDate();
      const desfase = (primero.getDay() + 6) % 7; // semana inicia lunes
      let celdas = ["L", "K", "M", "J", "V", "S", "D"].map((d) => `<span class="cab" aria-hidden="true">${d}</span>`).join("");
      celdas += "<span></span>".repeat(desfase);
      for (let d = 1; d <= nDias; d++) {
        const iso = `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const info = porFecha[iso];
        const finde = [0, 6].includes(new Date(a, m - 1, d).getDay());
        if (info) {
          celdas += `<button type="button" class="dia con-datos n${nivel(info.personas_mediana)}${info.contradiccion_etapa ? " contradiccion" : ""}" data-fecha="${iso}" aria-pressed="false" aria-label="${fechaLarga(iso)}: mediana ${info.personas_mediana ?? "sin dato"} personas${info.contradiccion_etapa ? ", etapas contradictorias" : ""}">${d}</button>`;
        } else {
          celdas += `<span class="dia ${finde ? "" : "sin-datos"}" title="${finde ? "Fin de semana: no se toman imágenes" : "Día hábil sin imágenes publicadas"}">${d}</span>`;
        }
      }
      html += `<div class="mes"><h3>${G.MESES[m - 1]} ${a}</h3><div class="dias">${celdas}</div></div>`;
    }
    cont.innerHTML = html + `<ul class="leyenda" style="grid-column:1/-1">
      <li><span class="muestra" style="background:var(--seq-1)"></span>0 personas</li>
      <li><span class="muestra" style="background:var(--seq-3)"></span>3–4</li>
      <li><span class="muestra" style="background:var(--seq-5)"></span>7 o más (mediana)</li>
      <li><span class="muestra rayado"></span>día hábil sin imágenes</li></ul>`;

    let fechaSel = fechas[fechas.length - 1];
    let idxSel = 0;
    const visor = document.getElementById("visor");

    function pintar() {
      cont.querySelectorAll("[data-fecha]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fecha === fechaSel)));
      const imgs = imgsPorFecha[fechaSel] || [];
      const dia = porFecha[fechaSel];
      const it = imgs[idxSel] || imgs[0];
      const pos = fechas.indexOf(fechaSel);
      const url = (i) => L.url_imagenes + i.archivo_imagen;
      const contradiccion = dia.contradiccion_etapa
        ? aviso("aviso", "Lecturas contradictorias este día.", ` La IA indicó etapas distintas en el mismo día: ${agruparLecturas(imgs)}. Tómelo con cautela.`)
        : "";
      let lectura;
      if (!it.analizable) {
        lectura = aviso("aviso", "La IA no pudo analizar esta imagen.", ` Mensaje del sistema: “${esc(it.error)}”. Ningún dato de esta foto se usa en los gráficos.`);
      } else {
        const nd = (v) => v ?? "No se puede ver";
        lectura = `<dl>
          <dt>Personas</dt><dd><strong>${it.personas ?? "—"}</strong>${it.cero_no_verificable ? " · <em>no verificable (visibilidad mala)</em>" : ""}</dd>
          <dt>Etapa</dt><dd>${it.etapas ? esc(it.etapas.join(", ")) : "No determinable"}</dd>
          <dt>Actividad</dt><dd>${esc(it.actividad ?? "No determinable")}</dd>
          <dt>Maquinaria</dt><dd>${it.maquinaria ? esc(it.maquinaria.join(", ")) : "Ninguna detectada"}${it.estructuras_temporales ? `<br><small>Además: ${esc(it.estructuras_temporales.join(", "))}</small>` : ""}</dd>
          <dt>Clima</dt><dd>${esc(nd(it.clima))} · visibilidad ${esc((it.visibilidad || "no indicada").toLowerCase())}</dd>
          <dt>Protección</dt><dd>Casco: ${esc(nd(it.casco))} · Chaleco: ${esc(nd(it.chaleco))}<br>Arnés: ${esc(nd(it.arnes))} · Barandas: ${esc(nd(it.barandas))}</dd>
        </dl>`;
      }
      visor.innerHTML = `
        <div class="nav-dias">
          <button type="button" class="btn" data-mover="-1" ${pos <= 0 ? "disabled" : ""} aria-label="Día anterior con imágenes">←</button>
          <strong style="text-align:center">${fechaLarga(fechaSel)}</strong>
          <button type="button" class="btn" data-mover="1" ${pos >= fechas.length - 1 ? "disabled" : ""} aria-label="Día siguiente con imágenes">→</button>
        </div>
        ${contradiccion}
        <div class="visor">
          <div>
            <div class="foto">
              <img src="${url(it)}" alt="Foto de la obra tomada el ${fechaLarga(fechaSel)} a las ${it.hora}">
              <span class="sello">${G.fLarga(fechaSel)} · ${it.hora}</span>
            </div>
            <div class="miniaturas" role="group" aria-label="Imágenes del día">
              ${imgs.map((i, k) => `<button type="button" data-img="${k}" aria-pressed="${i === it}" aria-label="Imagen de las ${i.hora}${i.analizable ? "" : " (no analizable)"}"><img src="${url(i)}" alt="" loading="lazy"><span>${i.hora}${i.analizable ? "" : " ⚠"}</span></button>`).join("")}
            </div>
          </div>
          <div class="lectura">
            <h3>Lo que dice la IA de esta foto</h3>
            ${lectura}
            <p class="nota">dIAra no marca sobre la foto a quién o qué detectó, ni con cuánta seguridad. Compare usted mismo.</p>
            ${dia.resumen_ia ? `<details><summary>Resumen del día escrito por la IA</summary><p class="nota" style="color:var(--texto-2)">${esc(dia.resumen_ia)}</p></details>` : ""}
            <p class="nota"><a href="${o.url_origen}" rel="noopener">Ver en obrapublica.info</a></p>
          </div>
        </div>`;
      const foto = visor.querySelector(".foto img");
      foto.addEventListener("error", () => {
        foto.parentElement.insertAdjacentHTML("afterbegin", '<p class="falla">La imagen no está disponible en el servidor de origen en este momento.</p>');
      });
    }

    cont.addEventListener("click", (e) => {
      const b = e.target.closest("[data-fecha]");
      if (!b) return;
      fechaSel = b.dataset.fecha; idxSel = 0; pintar();
      if (window.innerWidth < 720) visor.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    });
    visor.addEventListener("click", (e) => {
      const mv = e.target.closest("[data-mover]");
      if (mv && !mv.disabled) { fechaSel = fechas[fechas.indexOf(fechaSel) + +mv.dataset.mover]; idxSel = 0; pintar(); return; }
      const im = e.target.closest("[data-img]");
      if (im) { idxSel = +im.dataset.img; pintar(); visor.querySelector(`[data-img="${idxSel}"]`)?.focus(); }
    });
    pintar();
  }

  /* =========================================================
     Vista: Taras - La Lima
     ========================================================= */
  async function vistaTaras(sub) {
    const [{ obras, cruces, fecha_corte }, T] = await Promise.all([cargar("obras"), cargar("taras")]);
    const o = obras.find((x) => x.id === "taras-la-lima");
    const p = o.plan_oficial;
    const mi = T.mideplan;
    const d = T.diara;
    const cruce = cruces.find((c) => c.obra === "taras-la-lima");
    document.title = `ObraClara · ${o.nombre}`;
    const hoy = hoyISO();
    const vencido = hoy > p.ejecucion_fin_previsto;
    const mesesAtraso = Math.round(diasEntre(p.ejecucion_fin_previsto, hoy) / 30.44);
    const plazoTotal = diasEntre(p.ejecucion_inicio, p.ejecucion_fin_previsto);
    const plazoPct = Math.round((100 * diasEntre(p.ejecucion_inicio, hoy)) / plazoTotal);
    const f = frescura(o.evidencia_hasta);

    const filasPlazo = [
      { etiqueta: "Plazo de construcción transcurrido", valor: plazoPct, color: "var(--critico)",
        texto: vencido ? `${plazoPct} % del plazo · vencido` : `${plazoPct} %`,
        tip: `<b>Plazo</b><br>Construcción prevista del ${G.fLarga(p.ejecucion_inicio)} al ${G.fLarga(p.ejecucion_fin_previsto)}.${vencido ? `<br>Han pasado ${mesesAtraso} meses desde la fecha de fin.` : ""}` },
      { etiqueta: "Avance físico reportado", valor: p.avance_fisico, color: "var(--serie-1)", texto: `${num(p.avance_fisico)} %`,
        tip: `<b>Avance físico</b><br>${num(p.avance_fisico)} % según la fase “En ejecución”. El encabezado de la ficha dice ${num(p.avance_fisico_encabezado, 2)} %. Fecha de medición: no publicada.` },
      { etiqueta: "Avance financiero (dinero gastado)", valor: p.avance_financiero, color: "var(--serie-3)", texto: `${num(p.avance_financiero, 1)} %`,
        tip: `<b>Avance financiero</b><br>${num(p.avance_financiero, 2)} % del costo. Es dinero gastado, no obra terminada.` },
    ];

    main.innerHTML = heroObra(o, estadoObra(o, fecha_corte)) + marcoPestanas(`
      <section class="tarjeta" data-pestana="resumen" aria-labelledby="t-plan">
        <p class="pregunta">¿Va según lo planeado?</p>
        <p class="respuesta" id="t-plan">${vencido ? `No. La construcción debía terminar el ${G.fLarga(p.ejecucion_fin_previsto)} y el avance físico reportado es ${num(p.avance_fisico)} %.` : `El plazo sigue vigente; avance físico reportado ${num(p.avance_fisico)} %.`}</p>
        ${conGuia(`<div id="g-plazo" class="grafico"></div>`, {
          muestra: "Cuánto del tiempo de construcción ya pasó, al lado de cuánto de la obra está hecha y cuánto dinero se gastó.",
          lee: "Compare la barra roja (tiempo) con la azul (obra hecha). Si la roja es más larga, la obra va más lenta de lo previsto. Una barra al 100 % significa que el plazo ya se acabó.",
          dice: vencido
            ? `El plazo se agotó y la obra va por el ${num(p.avance_fisico)} %: está atrasada. El dinero gastado (verde) no es obra terminada.`
            : `Queda plazo y la obra va por el ${num(p.avance_fisico)} %.`,
        })}
        ${aviso("aviso", "No sabemos de cuándo es el 54 %.", ` MapaInversiones no publica la fecha en que se midió el avance físico. Si la medición es antigua, el avance real hoy puede ser mayor. Lo que sí es seguro: el plazo venció hace ${mesesAtraso} meses y la obra sigue “En ejecución”.`)}
        ${detallesTabla("Ver los datos en tabla", tablaHTML(["Indicador", "Valor", "Fuente"], [
          ["Plazo transcurrido", `${plazoPct} %`, `Cálculo propio: días desde ${G.fLarga(p.ejecucion_inicio)} / días hasta ${G.fLarga(p.ejecucion_fin_previsto)}`],
          ["Avance físico (fase)", `${num(p.avance_fisico, 2)} %`, "MapaInversiones, fase “En ejecución”"],
          ["Avance físico (encabezado)", `${num(p.avance_fisico_encabezado, 2)} %`, "MapaInversiones, encabezado de la ficha"],
          ["Avance financiero", `${num(p.avance_financiero, 2)} %`, "MapaInversiones"],
        ], [1]))}
      </section>

      <section class="tarjeta" data-pestana="resumen" aria-labelledby="t-ficha">
        <p class="pregunta">Qué se construye y dónde</p>
        <h2 id="t-ficha">Ficha de la obra</h2>
        <dl class="ficha-meta">
          <dt>Qué es</dt><dd>${esc(o.que_es)}</dd>
          <dt>Dónde</dt><dd>${esc(o.ubicacion)} · Ruta Nacional 2</dd>
          <dt>Quién ejecuta</dt><dd>${esc(o.ejecutor)}</dd>
          <dt>Costo estimado</dt><dd>₡${num(p.costo_millones_crc)} millones</dd>
          <dt>Código BPIP</dt><dd>${esc(mi.codigo_bpip)}</dd>
        </dl>
      </section>
      ${seccionAtajos()}

      <section class="tarjeta" data-pestana="plazos" aria-labelledby="t-hitos">
        <p class="pregunta">Hitos y plazos</p>
        <h2 id="t-hitos">Las tres fases previas se completaron; la construcción pasó su fecha de fin</h2>
        ${conGuia(`<div id="g-gantt" class="grafico"></div>
        <ul class="leyenda">
          <li><span class="muestra" style="background:var(--seq-2)"></span>fase completada</li>
          <li><span class="muestra" style="background:var(--serie-1)"></span>fase en curso</li>
          <li><span class="muestra rayado" style="border-color:var(--critico)"></span>fuera de plazo</li>
        </ul>`, {
          muestra: "Las fases del proyecto y sus fechas previstas, según MIDEPLAN.",
          lee: "Cada barra es una fase, desde su inicio hasta su fin previsto. La línea vertical marca hoy. Lo rayado con borde rojo es el tiempo que la fase lleva pasada de su fecha de fin.",
          dice: vencido
            ? `Los estudios y el diseño terminaron. La construcción debía acabar el ${G.fLarga(p.ejecucion_fin_previsto)} y sigue en curso ${mesesAtraso} meses después.`
            : "Las fases avanzan dentro de sus fechas previstas.",
        })}
        ${aviso("aviso", "La ficha da tres fechas de fin distintas.", ` El objetivo habla del año 2021, la “Fecha de finalización” dice ${esc(mi.anio_fin_previsto)} y la fase de construcción termina el ${G.fLarga(p.ejecucion_fin_previsto)}. Usamos la más tardía, la más favorable para la obra.`)}
        ${detallesTabla("Ver los datos en tabla", tablaHTML(["Fase", "Inicio", "Fin previsto", "Avance"], mi.fases.map((x) => [x.fase, G.fLarga(x.inicio), G.fLarga(x.fin_previsto), `${num(x.porcentaje)} %`]), [3]))}
      </section>

      <section class="tarjeta" data-pestana="plazos" aria-labelledby="t-entrega">
        <p class="pregunta">Qué se va a entregar</p>
        <h2 id="t-entrega">Productos comprometidos</h2>
        <ul>${mi.productos.map((x) => `<li>${esc(x.replace(/^[a-d]\)\s*/, ""))}</li>`).join("")}</ul>
      </section>

      <section class="tarjeta" data-pestana="evidencia" aria-labelledby="t-campo">
        <p class="pregunta">Qué muestran las cámaras de dIAra</p>
        <h2 id="t-campo">Solo hay 5 días de imágenes, de junio y julio de 2024</h2>
        ${aviso(f.nivel, `Evidencia de hace ${tiempoLegible(f.dias)}.`, " No sirve para saber cómo está la obra hoy. La mostramos para que se vea qué tipo de dato existe.")}
        ${conGuia(`<div id="g-lineas" class="grafico"></div>
        <ul class="leyenda">
          <li><span class="muestra linea" style="background:var(--serie-1)"></span>Personas</li>
          <li><span class="muestra linea" style="background:var(--serie-2)"></span>Tractores</li>
          <li><span class="muestra linea" style="background:var(--serie-3)"></span>Aplanadoras</li>
        </ul>`, {
          muestra: "Cuántas personas, tractores y aplanadoras detectó la IA, en promedio por foto, en los 5 días con imágenes (unas 310 fotos por día).",
          lee: "Cada línea es un tipo de detección y cada punto, un día. Más alto = más detecciones por foto. Están ordenados por fecha; el tablero original los mostraba desordenados.",
          dice: "Hubo trabajo con maquinaria pesada a mediados de 2024. No dice nada de cómo está la obra hoy.",
        })}
        ${aviso("aviso", "El tablero original no coincide con sus propios datos.", ` Cita máximos y mínimos de días que no publica (${d.fechas_citadas_ausentes.map(G.fCorta).join(", ")}) y su promedio de personas (${num(d.contraste.personas.promedio_publicado, 2)}) no sale de los 5 días publicados (${num(d.contraste.personas.promedio_de_la_serie, 2)}). Por eso no mostramos esos resúmenes.`)}
        ${detallesTabla("Ver los datos en tabla", tablaHTML(["Fecha", "Personas", "Tractores", "Aplanadoras", "Imágenes"], d.serie.map((x) => [G.fLarga(x.fecha), num(x.personas, 2), num(x.tractores, 2), num(x.aplanadoras, 2), x.imagenes]), [1, 2, 3, 4]))}
      </section>

      <section class="tarjeta" data-pestana="evidencia" aria-labelledby="t-sat">
        <p class="pregunta">¿Y desde el espacio? Evidencia que no depende de una cámara</p>
        <h2 id="t-sat">El satélite Sentinel-2 sí muestra cambios después de 2024</h2>
        <p class="bajada">Mismo recuadro de 1,5 km × 1,5 km centrado en la intersección, en tres fechas sin nubes. Cada píxel mide 10 m: sirve para ver movimiento de tierras y el trazado, no detalles de la obra.</p>
        <div class="satelite">
          ${[["2020-01-11", "Antes de la obra: una vía sencilla."], ["2023-01-10", "Tierra removida en la intersección."], ["2026-11-25", "Se distingue el intercambio con su ramal curvo."]].map(([f, t]) => `
          <figure><img src="medios/satelite/taras_${f}.jpg" alt="Imagen satelital Sentinel-2 de la intersección Taras–La Lima del ${G.fLarga(f)}: ${t}" loading="lazy" width="900" height="900"><figcaption><strong>${G.fLarga(f)}</strong> · ${t}</figcaption></figure>`).join("")}
        </div>
        ${aviso("info", "Muestra que algo se construyó, no cuánto falta.", " Con 10 m por píxel no se puede medir el avance físico. Pero a diferencia de las cámaras, el satélite pasa cada 5 días y es gratis: podría avisar cuando una obra deja de cambiar.")}
        <p class="nota">Imágenes: Copernicus Sentinel-2 (ESA), nivel L2A, leídas del catálogo abierto STAC de Element 84 con <code>pipeline/satelite_sentinel2.py</code>. Herramienta tomada de la lista de Pablo Robles.</p>
      </section>

      <section class="tarjeta" data-pestana="compartir" aria-labelledby="t-wa">
        <p class="pregunta">Compartir con la comunidad</p>
        <h2 id="t-wa">Alerta para WhatsApp</h2>
        <div id="wa"></div>
      </section>

      <section class="tarjeta" data-pestana="fuentes">
        <p class="pregunta">De dónde salen estos datos</p>
        <h2>Fuentes</h2>
        <ul>
          <li>Plan, costo y avance: <a href="${mi.url}" rel="noopener">MapaInversiones, proyecto 18394</a> (MIDEPLAN).</li>
          <li>Imágenes y conteos: <a href="${o.url_origen}" rel="noopener">tablero Taras–La Lima</a> en obrapublica.info (CGR, dIAra).</li>
          <li>Cómo unimos ambas fuentes: ${esc(cruce.justificacion)} Confianza del cruce: ${esc(cruce.confianza.toLowerCase())}.</li>
        </ul>
      </section>`);
    organizarPestanas("obra/taras-la-lima", [
      { id: "resumen", titulo: "Resumen", icono: "resumen", desc: "Estado, plazo contra avance y ficha" },
      { id: "plazos", titulo: "Plazos y entregas", icono: "plazos", desc: "Fases del proyecto y lo comprometido" },
      { id: "evidencia", titulo: "Cámaras y satélite", icono: "satelite", desc: "Lo que se ve desde el sitio y desde el espacio" },
      { id: "compartir", titulo: "Compartir", icono: "compartir", desc: "Mensaje listo para WhatsApp" },
      { id: "fuentes", titulo: "Fuentes", icono: "fuentes", desc: "De dónde salen los datos" },
    ], sub, "Secciones de la obra");

    grafico("g-plazo", (c) => G.plazoVsAvance(c, filasPlazo));
    grafico("g-gantt", (c) => G.gantt(c, mi.fases, hoy));
    grafico("g-lineas", (c) => G.lineas(c, d.serie, [
      { clave: "personas", nombre: "Personas", color: "var(--serie-1)" },
      { clave: "tractores", nombre: "Tractores", color: "var(--serie-2)" },
      { clave: "aplanadoras", nombre: "Aplanadoras", color: "var(--serie-3)" },
    ], { descripcion: "Líneas: promedio diario de personas, tractores y aplanadoras detectados, del 25 de junio al 1 de julio de 2024" }));

    const msg = [
      `🚧 ObraClara · ${o.nombre} (${o.ubicacion})`,
      "",
      vencido ? `🔴 Fuera de plazo: la construcción debía terminar el ${G.fLarga(p.ejecucion_fin_previsto)} (hace ${mesesAtraso} meses).` : `Plazo vigente hasta el ${G.fLarga(p.ejecucion_fin_previsto)}.`,
      `• Avance físico reportado: ${num(p.avance_fisico)} % (MIDEPLAN no indica la fecha de esa medición)`,
      `• Dinero gastado: ${num(p.avance_financiero, 1)} % de ₡${num(p.costo_millones_crc)} millones`,
      `• Imágenes de cámara: las últimas son del ${G.fLarga(o.evidencia_hasta)}`,
      "",
      `Detalle y fuentes: ${urlBase()}#/obra/${o.id}`,
    ].join("\n");
    ponerWA(msg);
  }

  /* =========================================================
     Vista: Puente sobre el rio Maria Aguilar (Circunvalacion)
     ========================================================= */
  const usd = (v) => `US$ ${num(v / 1e6, 2)} millones`;

  async function vistaCircunvalacion(sub) {
    const [{ obras, cruces, fecha_corte }, P, V] = await Promise.all([cargar("obras"), cargar("puente"), cargarOpcional("vision")]);
    const o = obras.find((x) => x.id === "puente-circunvalacion");
    const c = cruces.find((x) => x.obra === "puente-circunvalacion");
    const pp = o.plan_prensa;
    const plan = P.plan, cam = P.camara, bc = P.blockchain, reg = bc.registros[0];
    const hoy = hoyISO();
    const f = frescura(o.evidencia_hasta);
    const sube = Math.round(100 * (pp.monto_final_usd / pp.monto_inicial_usd - 1));
    const diasUsados = diasEntre(pp.inicio, pp.apertura);
    const sinFotos = diasEntre(cam.ultimo_dia, pp.apertura);
    const datoPrensa = (k) => plan.datos.find((d) => d.clave === k);
    const MEDIO = { observador: "El Observador", elmundo: "El Mundo CR", crhoy: "CRHoy" };
    const nombreNota = (n) => { const [m, f] = n.split("_"); return `${MEDIO[m] || m}, ${G.fLarga(f)}`; };
    const fuenteDe = (k) => { const d = datoPrensa(k); return d && d.url ? `<a href="${d.url}" rel="noopener">${esc(nombreNota(d.nota))}</a>${d.verificado ? "" : " (no verificado)"}` : ""; };
    document.title = `ObraClara · ${o.nombre}`;

    main.innerHTML = heroObra(o, estadoObra(o, fecha_corte)) + marcoPestanas(`
      <section class="tarjeta" data-pestana="resumen" aria-labelledby="t-plan">
        <p class="pregunta">¿Va según lo planeado?</p>
        <p class="respuesta" id="t-plan">Ya abrió, ${pp.dias_despues_del_plazo > 0 ? `${pp.dias_despues_del_plazo} días después del plazo anunciado al inicio` : "dentro del plazo anunciado al inicio"}, y costó ${sube} % más de lo anunciado.</p>
        ${conGuia(`<div id="g-cron" class="grafico"></div>
        <ul class="leyenda">
          <li><span class="muestra" style="background:var(--serie-1)"></span>plazo anunciado</li>
          <li><span class="muestra" style="background:var(--aviso)"></span>lo que tardó</li>
          <li><span class="muestra" style="background:var(--seq-3)"></span>fotos de la cámara</li>
          <li><span class="muestra rayado"></span>obra sin cámara</li>
        </ul>`, {
          muestra: "El plan que se anunció al iniciar la obra, al lado de lo que pasó en realidad.",
          lee: "La barra azul es el plazo anunciado y la amarilla, lo que tardó hasta abrir: si la amarilla es más larga, la obra se atrasó. Los puntos de abajo son eventos; pase el cursor o el dedo para ver el detalle y la fuente.",
          dice: `Abrió ${pp.dias_despues_del_plazo} días después del plazo anunciado, y la cámara se apagó ${sinFotos} días antes de la apertura.`,
        })}
        <div class="cifras">
          <div class="cifra"><div class="valor">${pp.avance_reportado} %<small> vs ${num(pp.plazo_transcurrido_al_reporte)} %</small></div><div class="etiqueta">avance informado el ${G.fLarga(pp.fecha_avance)} frente al plazo ya transcurrido ese día</div></div>
          <div class="cifra"><div class="valor">${diasUsados}<small> de ${pp.plazo_dias} días</small></div><div class="etiqueta">desde el inicio hasta la apertura</div></div>
          <div class="cifra"><div class="valor">+${sube} %</div><div class="etiqueta">de costo: de ${usd(pp.monto_inicial_usd)} a más de ${usd(pp.monto_final_usd)}</div></div>
          <div class="cifra"><div class="valor">${sinFotos}<small> días</small></div><div class="etiqueta">de obra sin fotos: la cámara se apagó el ${G.fLarga(cam.ultimo_dia)}</div></div>
        </div>
        ${aviso("aviso", "El plazo oficial no está publicado.", ` Al iniciar, el MOPT anunció ${pp.plazo_dias} días; al abrir dijo que terminó “antes de lo previsto”. Ambas cosas solo cuadran si el plazo se amplió, y esa ampliación no aparece en ninguna fuente abierta. Por eso comparamos contra el plazo anunciado y lo decimos.`)}
        ${detallesTabla("Ver los datos del plan y su fuente", tablaHTML(["Dato", "Valor", "Fuente", "¿Comprobado?"],
          plan.datos.map((d) => [esc(d.texto), esc(typeof d.valor === "number" && d.valor > 1000 ? usd(d.valor) : String(d.valor)) + (d.fecha ? `<br><small>${G.fLarga(d.fecha)}</small>` : ""),
            d.url ? `<a href="${d.url}" rel="noopener">${esc(nombreNota(d.nota))}</a><br><small>“${esc(d.frase)}”</small>` : esc(d.nota), d.verificado ? "Sí" : "No"])))}
      </section>

      <section class="tarjeta" data-pestana="resumen" aria-labelledby="t-ficha">
        <p class="pregunta">Qué se construye y dónde</p>
        <h2 id="t-ficha">Ficha de la obra</h2>
        <dl class="ficha-meta">
          <dt>Qué es</dt><dd>${esc(o.que_es)} ${fuenteDe("ancho_m")}</dd>
          <dt>Dónde</dt><dd>${esc(o.ubicacion)} · <a href="https://www.openstreetmap.org/?mlat=${o.lat}&mlon=${o.lon}#map=18/${o.lat}/${o.lon}" rel="noopener">ver en el mapa</a></dd>
          <dt>Quién ejecuta</dt><dd>${esc(o.ejecutor)}</dd>
          <dt>Costo</dt><dd>${usd(pp.monto_inicial_usd)} al iniciar → más de ${usd(pp.monto_final_usd)} al abrir (+${sube} %) · ${fuenteDe("monto_contrato_usd")}, ${fuenteDe("monto_final_usd")}</dd>
          <dt>En obrapublica.info</dt><dd>“${esc(o.nombre_alterno.replace(" (obrapublica.info)", ""))}”: un punto en el mapa, sin tablero ni conteos</dd>
        </dl>
        ${aviso("info", "Antes decíamos que no había datos de esta obra.", ` Seguimos buscando y encontramos tres fuentes: la carpeta pública de la cámara en el Drive de dIAra (${num(cam.fotos_en_control)} fotos), un registro en blockchain con una evaluación de riesgo por IA y las notas de prensa del MOPT con el plan. MapaInversiones sigue sin tener ficha de esta obra.`)}
      </section>
      ${seccionAtajos()}

      <section class="tarjeta" data-pestana="crecida" aria-labelledby="t-crecida">
        <p class="pregunta">¿Qué riesgo tuvo la obra?</p>
        <h2 id="t-crecida">El ${G.fLarga(reg.fecha_analisis)} una crecida repentina inundó la excavación</h2>
        <p>Una IA analizó el video de la cámara y lo calificó como riesgo <strong>${esc(reg.riesgos.map((r) => r.severidad.toLowerCase()).includes("crítica") ? "crítico" : "alto")}</strong>. Estimó que el agua subió ${esc(reg.medicion_agua?.estimacion || "")} sobre el fondo del cauce. La evaluación quedó registrada en una cadena de bloques el ${G.fLarga(reg.registrado.slice(0, 10))}.</p>
        <ul class="riesgos">${reg.riesgos.map((r) => `<li><span class="etiqueta-sev ${r.severidad === "Crítica" ? "critica" : ""}">${esc(r.severidad)}</span> <strong>${esc(r.categoria)}.</strong> ${esc(r.descripcion)}</li>`).join("")}</ul>
        <details><summary>Acciones que recomendó la evaluación</summary><ul>${reg.acciones_inmediatas.concat(reg.acciones_preventivas).map((a) => `<li>${esc(a)}</li>`).join("")}</ul></details>
        ${V?.obras?.["puente-circunvalacion"] ? galeriaCrecida(V.obras["puente-circunvalacion"]) : ""}
        ${aviso("info", "Qué garantiza la cadena de bloques y qué no.", ` El registro (red de pruebas ${esc(bc.red)}, <a href="${bc.explorador}" rel="noopener">contrato ${esc(bc.contrato.slice(0, 10))}…</a>) prueba que la evaluación no se cambió después del ${G.fLarga(reg.registrado.slice(0, 10))}. No prueba que la IA haya acertado: la altura del agua es una estimación a ojo de la IA, no una medición.`)}
        <p class="nota">Video original: <a href="${esc(reg.video)}" rel="noopener">YouTube</a>. Para seguir el riesgo de crecidas en tiempo real existen el <a href="https://sites.research.google/floods/" rel="noopener">Google Flood Hub</a> y el <a href="https://portal.gfm.eodc.eu/" rel="noopener">Global Flood Monitoring de Copernicus</a> (ambos de la lista de herramientas de Pablo Robles).</p>
      </section>

      <section class="tarjeta" data-pestana="fotos" aria-labelledby="t-camara">
        <p class="pregunta">¿Cuánta evidencia hay?</p>
        <h2 id="t-camara">${num(cam.fotos_en_control)} fotos en ${cam.dias_con_carpeta} días, pero ninguna después del ${G.fLarga(cam.ultimo_dia)}</h2>
        ${conGuia(`<div id="g-fotos" class="grafico"></div>`, {
          muestra: "Cuántas fotos guardó la cámara de dIAra cada día, según su bitácora (control.csv).",
          lee: "Cada barra es un día; cuanto más alta, más fotos. Donde no hay barra, la cámara no envió nada. La línea roja marca el día de la crecida. La cámara toma una foto cada 5 minutos de día y una por hora de noche.",
          dice: `La cámara funcionó del ${G.fLarga(cam.primer_dia)} al ${G.fLarga(cam.ultimo_dia)}. Los últimos ${sinFotos} días de obra no tienen fotos.`,
        })}
        ${aviso(f.nivel, `La última foto tiene ${tiempoLegible(f.dias)}.`, ` La cámara dejó de enviar fotos ${sinFotos} días antes de que abriera el puente: los últimos meses de obra no tienen evidencia de campo.`)}
        <p class="nota">La bitácora llega hasta el ${G.fLarga(cam.control_hasta)}; la carpeta tiene días hasta el ${G.fLarga(cam.ultimo_dia)}. La cámara está montada al revés: las fotos que mostramos aquí están giradas 180°.</p>
      </section>

      ${V?.obras?.["puente-circunvalacion"] ? seccionVision(V, "puente-circunvalacion", "fotos") : ""}

      <section class="tarjeta" data-pestana="compartir" aria-labelledby="t-wa">
        <p class="pregunta">Compartir con la comunidad</p>
        <h2 id="t-wa">Mensaje para WhatsApp</h2>
        <div id="wa"></div>
      </section>

      <section class="tarjeta" data-pestana="fuentes">
        <p class="pregunta">De dónde salen estos datos</p>
        <h2>Fuentes y cómo identificamos la obra</h2>
        <ul>
          <li>Fotos: <a href="${cam.carpeta}" rel="noopener">carpeta “${esc(cam.nombre_carpeta)}”</a> en el Drive público de dIAra (CGR).</li>
          <li>Evaluación de la crecida: <a href="https://www.obrapublica.info/blockchain" rel="noopener">obrapublica.info/blockchain</a>.</li>
          <li>Plan, monto y apertura: notas de prensa (fuente secundaria), cada dato comprobado contra la copia descargada.</li>
          <li>Cómo la identificamos: ${esc(c.justificacion)}</li>
        </ul>
        ${detallesTabla(`Ver los ${c.candidatos.length} proyectos de MapaInversiones que revisamos`, tablaHTML(["Proyecto", "Nombre"], c.candidatos.map((x) => [`<a href="https://rendircuentas.mideplan.go.cr/proyecto/perfilproyecto/${x.id}" rel="noopener">${x.id}</a>`, esc(x.nombre)])))}
      </section>`);
    organizarPestanas("obra/puente-circunvalacion", [
      { id: "resumen", titulo: "Resumen", icono: "resumen", desc: "Estado, plan contra realidad y ficha" },
      { id: "crecida", titulo: "La crecida", icono: "crecida", desc: "El día que el río inundó la obra" },
      { id: "fotos", titulo: "Fotos y cambios", icono: "fotos", desc: "Cámara, timelapse y lo que vio la IA" },
      { id: "compartir", titulo: "Compartir", icono: "compartir", desc: "Mensaje listo para WhatsApp" },
      { id: "fuentes", titulo: "Fuentes", icono: "fuentes", desc: "De dónde salen los datos y cómo identificamos la obra" },
    ], sub, "Secciones de la obra");

    grafico("g-cron", (el) => G.cronologia(el, [
      { etiqueta: `Plazo anunciado: ${pp.plazo_dias} días`, desde: pp.inicio, hasta: pp.fin_previsto, color: "var(--serie-1)",
        tip: `<b>Plazo anunciado</b><br>${G.fLarga(pp.inicio)} → ${G.fLarga(pp.fin_previsto)} (${pp.plazo_dias} días).<br>Fuente: prensa, julio de 2025.` },
      { etiqueta: `Lo que tardó: ${diasUsados} días`, desde: pp.inicio, hasta: pp.apertura, color: "var(--aviso)",
        tip: `<b>Hasta la apertura</b><br>${G.fLarga(pp.inicio)} → ${G.fLarga(pp.apertura)} (${diasUsados} días).<br>${pp.dias_despues_del_plazo} días después del plazo anunciado.` },
      { etiqueta: "Fotos de la cámara de dIAra", desde: cam.primer_dia, hasta: cam.ultimo_dia, color: "var(--seq-3)",
        tip: `<b>Cámara de dIAra</b><br>${G.fLarga(cam.primer_dia)} → ${G.fLarga(cam.ultimo_dia)}<br>${num(cam.fotos_en_control)} fotos.` },
      { etiqueta: "Obra sin cámara", desde: cam.ultimo_dia, hasta: pp.apertura, color: "var(--texto-3)", rayado: true,
        tip: `<b>Sin evidencia de campo</b><br>${sinFotos} días sin fotos antes de la apertura.` },
    ], [
      { fecha: reg.fecha_analisis, texto: "crecida", color: "var(--critico)" },
      { fecha: pp.fecha_avance, texto: `${pp.avance_reportado} % de avance`, color: "var(--serie-1)" },
      { fecha: datoPrensa("fases_reorganizadas").fecha, texto: "de 4 a 3 fases", color: "var(--texto-2)" },
      { fecha: pp.apertura, texto: "abre a 8 carriles", color: "var(--bien)" },
    ], hoy, { descripcion: "Cronología del puente: plazo anunciado, tiempo real hasta la apertura, periodo con fotos de la cámara y eventos." }));

    grafico("g-fotos", (el) => G.serieFechas(el, cam.dias.filter((d) => d.fotos != null), {
      clave: "fotos", color: "var(--seq-4)", desde: cam.primer_dia, hasta: cam.ultimo_dia,
      descripcion: "Barras: fotos por día de la cámara del puente",
      marcas: [{ fecha: reg.fecha_analisis, texto: "crecida", color: "var(--critico)" }],
      tip: (d) => `<b>${fechaLarga(d.fecha)}</b><br>${d.fotos} fotos`,
    }));
    if (V?.obras?.["puente-circunvalacion"]) montarVision(V, "puente-circunvalacion");

    const msg = [
      `🌉 ObraClara · ${o.nombre} (Circunvalación, Y Griega)`,
      "",
      `✅ Abrió a ocho carriles el ${G.fLarga(pp.apertura)}, ${pp.dias_despues_del_plazo} días después del plazo anunciado (${pp.plazo_dias} días).`,
      `• Costo: de ${usd(pp.monto_inicial_usd)} a más de ${usd(pp.monto_final_usd)} (+${sube} %).`,
      `• ${G.fLarga(reg.fecha_analisis)}: una crecida inundó la excavación (riesgo crítico según la IA de dIAra).`,
      `• La cámara dejó de enviar fotos el ${G.fLarga(cam.ultimo_dia)}, ${sinFotos} días antes de la apertura.`,
      "",
      "Fuente del plan: prensa (la obra no tiene ficha en MapaInversiones).",
      `Detalle y fuentes: ${urlBase()}#/obra/${o.id}`,
    ].join("\n");
    ponerWA(msg);
  }

  async function cargarOpcional(nombre) {
    try { return await cargar(nombre); } catch { return null; }
  }

  function galeriaCrecida(R) {
    const dia = R.fotos.find((f) => f.crecida);
    if (!dia || !dia.crecida.length) return "";
    const sel = dia.crecida.filter((_, i, a) => i % Math.ceil(a.length / 8) === 0).slice(0, 8);
    return `<p class="bajada">Fotos de la cámara esa tarde, cada ~20 minutos. La IA ubicó el pico de la crecida hacia las 14:47.</p>
      <div class="tira">${sel.map((x) => `<figure><img src="${x.mini}" alt="Foto de la obra el ${G.fLarga(dia.fecha)} a las ${x.hora}" loading="lazy"><figcaption>${x.hora}</figcaption></figure>`).join("")}</div>`;
  }

  /* ---------- seccion de vision por computadora (DINOv2 + Swin2SR) ---------- */
  function seccionVision(V, obra, pestana) {
    const R = V.obras[obra];
    const fotos = R.fotos;
    const enc = R.encuadres.length - 1;
    const cuenta = (c) => fotos.filter((x) => x.calidad === c).length;
    const borrosas = cuenta("borrosa"), inservibles = cuenta("oscura") + cuenta("sobreexpuesta");
    const nit = V.nitidez.filter((n) => n.obra === obra);
    return `
      <section class="tarjeta" data-pestana="${pestana}" aria-labelledby="t-vit-${obra}">
        <p class="pregunta">¿Cambió algo en la obra? Lo que ve un modelo de visión</p>
        <h2 id="t-vit-${obra}">Un modelo de visión revisó ${fotos.length} fotos, una por día</h2>
        <p>Usamos <strong>DINOv2</strong>, un <em>vision transformer</em> de Meta, que resume cada foto en una lista de números. Si dos fotos se parecen, sus números se parecen. Con eso medimos cuánto cambió la escena de un día al siguiente, sin que nadie tenga que revisar las fotos una por una.</p>
        ${conGuia(`<div id="g-vit-${obra}" class="grafico"></div>
        <ul class="leyenda">
          <li><span class="muestra" style="background:var(--serie-1);border-radius:50%;width:10px;height:10px"></span>foto útil</li>
          <li><span class="muestra" style="background:var(--serie-2);border-radius:50%;width:10px;height:10px"></span>borrosa (cambio poco confiable)</li>
          <li><span class="muestra" style="background:var(--texto-2);width:2px;height:14px"></span>la cámara cambió de encuadre</li>
        </ul>`, {
          muestra: "Cuánto cambió la escena de la cámara de un día al siguiente.",
          lee: "Cada punto es un día. Cuanto más alto, más distinta se ve la foto respecto del día anterior (0 = igual, 1 = totalmente distinta). Pase el cursor sobre un punto para ver la foto.",
          dice: "Los puntos altos señalan días que vale la pena mirar. Pueden ser obra nueva, pero también lluvia, sombras o un camión: cambio no es avance.",
        })}
        ${aviso("aviso", "Cambio no es avance.", ` Un día de lluvia, una sombra o un camión estacionado también cuentan como cambio. ${enc ? `Además, la cámara cambió de encuadre ${enc} ${enc === 1 ? "vez" : "veces"}: esos saltos no son obra.` : ""} ${inservibles ? `${inservibles} fotos salieron oscuras o totalmente blancas (sobreexpuestas) y no se compararon; otras ${borrosas} salieron borrosas.` : borrosas ? `${borrosas} fotos salieron borrosas.` : ""} Úselo para saber qué días mirar, no para medir.`)}
        ${R.mapas_cambio.length ? `
        <h3>¿Dónde cambió? Mapa de cambio por mes</h3>
        <p class="bajada">El modelo divide cada foto en 256 cuadritos y compara el primero y el último día útil del mes. En naranja, el 30 % de la foto que más cambió: la escala es relativa a cada mes, porque la luz y el color de la cámara también cambian. Un camión que llega o se va cuenta igual que una pared nueva.</p>
        <label for="sel-mapa-${obra}">Mes</label>
        <select id="sel-mapa-${obra}">${R.mapas_cambio.map((m, i) => `<option value="${i}"${i === R.mapas_cambio.length - 1 ? " selected" : ""}>${G.MESES[+m.mes.slice(5) - 1]} ${m.mes.slice(0, 4)}</option>`).join("")}</select>
        <figure class="mapa-cambio" id="mapa-${obra}"></figure>` : ""}
        ${R.timelapse ? `
        <h3>La obra en ${Math.round(fotos.filter((x) => x.calidad === "ok" || x.calidad === "borrosa").length / 6)} segundos</h3>
        <video class="timelapse" controls muted playsinline preload="none" poster="${R.timelapse.replace(".mp4", ".jpg")}" aria-label="Timelapse: una foto por día desde el ${G.fLarga(fotos[0].fecha)} hasta el ${G.fLarga(fotos[fotos.length - 1].fecha)}">
          <source src="${R.timelapse}" type="video/mp4"></video>
        <p class="nota">Una foto por día (la más cercana a las 11:00), armado con FFmpeg. Las fotos oscuras o totalmente blancas se omiten.</p>` : ""}
        ${nit.map((n, i) => `
        <h3>Ver mejor una foto borrosa</h3>
        <p class="bajada">${esc(n.que_muestra)} (${G.fLarga(n.fecha)}, ${n.hora}). Arrastre el control para comparar la foto original ampliada con la versión que reconstruyó <strong>Swin2SR</strong>, un transformer entrenado para limpiar fotos comprimidas.</p>
        <div class="comparador" style="--corte:50%">
          <img src="${n.antes}" alt="Recorte original ampliado, con bloques de compresión">
          <img class="despues" src="${n.despues}" alt="El mismo recorte reconstruido por el modelo Swin2SR">
          <span class="rotulo izq">Original</span><span class="rotulo der">Con IA</span>
        </div>
        <label class="sr" for="corte-${obra}-${i}">Mover la división entre original y versión con IA</label>
        <input type="range" id="corte-${obra}-${i}" class="corte" min="0" max="100" value="50">
        ${aviso("aviso", "La IA también inventa y borra.", ` Quita los bloques de compresión, pero también puede inventar bordes o borrar detalles finos: en nuestras pruebas borró parte de las varillas de acero. Nitidez medida: ${n.nitidez_antes} antes, ${n.nitidez_despues} después. Sirve para mirar mejor, nunca para contar personas ni medir.`)}`).join("")}
        ${detallesTabla("Ver los datos en tabla", tablaHTML(["Fecha", "Hora", "Cambio vs. día anterior", "Nitidez", "Calidad"],
          fotos.map((x) => [G.fLarga(x.fecha), x.hora, x.cambio_dia_previo == null ? "—" : num(x.cambio_dia_previo, 2), num(x.nitidez), x.calidad + (x.nuevo_encuadre ? " · nuevo encuadre" : "")]), [2, 3]))}
        <p class="nota">Modelos: ${esc(V.modelos.vit)} y ${esc(V.modelos.super_resolucion)} (Hugging Face), ejecutados por <code>pipeline/p4_vision.py</code>. La idea de usar DINOv2 viene del mapa mundial de altura de árboles de Meta (Global Canopy Height), de la lista de herramientas de Pablo Robles.</p>
      </section>`;
  }

  function montarVision(V, obra) {
    const R = V.obras[obra];
    grafico(`g-vit-${obra}`, (el) => G.serieFechas(el, R.fotos.filter((x) => x.cambio_dia_previo != null), {
      clave: "cambio_dia_previo", tipo: "puntos", max: Math.max(0.6, ...R.fotos.map((x) => x.cambio_dia_previo || 0)),
      formatoY: (t) => num(t, 1), descripcion: "Puntos: índice de cambio visual de cada día respecto del día anterior",
      color: (x) => (x.calidad === "ok" ? "var(--serie-1)" : "var(--serie-2)"),
      marcas: R.fotos.filter((x) => x.nuevo_encuadre).map((x) => ({ fecha: x.fecha, texto: "", color: "var(--texto-2)" })),
      tip: (x) => `<b>${fechaLarga(x.fecha)}</b> · ${x.hora}<br>Cambio: ${num(x.cambio_dia_previo, 2)} · ${x.calidad}<br><img src="${x.mini}" alt="" width="200">`,
    }));
    const sel = document.getElementById(`sel-mapa-${obra}`);
    if (sel) {
      const pintar = () => {
        const m = R.mapas_cambio[+sel.value];
        document.getElementById(`mapa-${obra}`).innerHTML = `<img src="${m.imagen}" alt="Izquierda: foto del ${G.fLarga(m.desde)}. Derecha: foto del ${G.fLarga(m.hasta)} con las zonas que cambiaron en naranja" loading="lazy">
          <figcaption>${G.fLarga(m.desde)} (izquierda) → ${G.fLarga(m.hasta)} (derecha, con el cambio en naranja). Cambio medio: ${num(m.cambio_medio, 2)}.</figcaption>`;
      };
      sel.addEventListener("change", pintar);
      pintar();
    }
    main.querySelectorAll(".corte").forEach((r) => r.addEventListener("input", () => r.previousElementSibling.previousElementSibling.style.setProperty("--corte", `${r.value}%`)));
  }

  /* =========================================================
     Vista: fuentes y metodo
     ========================================================= */
  async function vistaFuentes(sub) {
    const [P, { fecha_corte }] = await Promise.all([cargar("procedencia"), cargar("obras")]);
    document.title = "ObraClara · Fuentes y método";
    const arch = P.descargas.archivos;
    const porFuente = {};
    arch.forEach((a) => {
      const f = (porFuente[a.fuente] = porFuente[a.fuente] || { n: 0, bytes: 0, ultima: "" });
      f.n++; f.bytes += a.bytes; if (a.descargado > f.ultima) f.ultima = a.descargado;
    });
    main.innerHTML = `
      <header class="hero hero-pagina">
        <div class="hero-texto">
          <h1>Fuentes y método</h1>
          <p class="hero-bajada">Todo lo que muestra ObraClara sale de datos públicos, descargados y procesados con un programa que cualquier persona puede volver a ejecutar. Aquí está el registro.</p>
        </div>
        ${arte("fuentes", "hero-arte arte-fuentes")}
      </header>` + marcoPestanas(`
      <section class="tarjeta" data-pestana="fuentes">
        <p class="pregunta">De dónde salen los datos</p>
        <h2>Fuentes consultadas</h2>
        ${tablaHTML(["Fuente", "Archivos", "Tamaño", "Última descarga"], Object.entries(porFuente).map(([k, v]) => [esc(k), v.n, `${num(v.bytes / 1024)} KB`, v.ultima.replace("T", " ").slice(0, 16)]), [1, 2])}
        <p class="nota">Cada archivo crudo se guarda sin cambios, con su URL, fecha y hora de descarga, estado HTTP y huella SHA-256 (para detectar si la fuente cambió). Datos procesados el ${G.fLarga(fecha_corte)}.</p>
        ${detallesTabla(`Ver los ${arch.length} archivos descargados`, tablaHTML(["Archivo", "Descargado", "Bytes", "SHA-256"], arch.map((a) => [`<a href="${a.url}" rel="noopener">${esc(a.archivo)}</a>`, a.descargado.slice(0, 16).replace("T", " "), num(a.bytes), `<code>${a.sha256.slice(0, 12)}…</code>`]), [2]))}
      </section>

      <section class="tarjeta" data-pestana="limpieza">
        <p class="pregunta">Cómo se limpiaron</p>
        <h2>Bitácora de limpieza y transformación</h2>
        <p class="bajada">Ninguna corrección se hace a mano. Cada regla queda registrada con el número de registros que cambió. Las inconsistencias se marcan, no se esconden.</p>
        ${tablaHTML(["Fuente", "Regla", "Registros", "Detalle"], P.bitacora.map((b) => [esc(b.etapa), esc(b.regla), b.registros_afectados ?? "", esc(b.detalle || "")]), [2])}
      </section>

      <section class="tarjeta" data-pestana="cruce">
        <p class="pregunta">Cómo se unieron</p>
        <h2>Cruce entre la evidencia de campo y el plan oficial</h2>
        <p class="bajada">dIAra muestra lo que se ve en la obra y MapaInversiones lo que dice el plan. No comparten un identificador, así que el cruce se hace por nombre y ubicación, y se declara la confianza.</p>
        ${tablaHTML(["Obra", "Método", "Decisión", "Confianza"], P.cruces.map((c) => [esc(c.obra), esc(c.metodo), `<strong>${esc(c.decision)}.</strong> ${esc(c.justificacion)}`, esc(c.confianza)]))}
      </section>

      <section class="tarjeta" data-pestana="limitaciones">
        <p class="pregunta">Lo que no se puede saber</p>
        <h2>Limitaciones</h2>
        <ul>
          <li>dIAra no publica dónde detectó a cada persona o máquina ni con cuánta seguridad; por eso no podemos marcar las detecciones sobre la foto.</li>
          <li>El archivo que usa el chatbot de obrapublica.info (<code>predictions_final.csv</code>) no se puede descargar.</li>
          <li>MapaInversiones no publica la fecha de corte del avance físico ni un cronograma por actividades.</li>
          <li>La Escuela de Limoncito no tiene plan público: no se puede calcular un atraso.</li>
          <li>Los indicadores de actividad (personas, maquinaria) no miden avance físico.</li>
          <li>El plan del puente sobre el río María Aguilar sale de la prensa (fuente secundaria): no hay contrato ni cronograma oficial publicados. Cada cifra se comprobó contra la copia descargada de la nota.</li>
          <li>La cadena de bloques prueba que una evaluación no se alteró después de registrarla; no prueba que sea correcta.</li>
          <li>El índice de cambio del modelo de visión mide cuánto cambió la escena, no el avance: la lluvia, las sombras o un camión también cuentan. La versión nítida de Swin2SR puede inventar o borrar detalles.</li>
          <li>Las cámaras de dIAra dejaron de subir fotos en abril de 2026; desde entonces no hay evidencia de campo de ninguna de las tres obras.</li>
        </ul>
      </section>

      <section class="tarjeta" data-pestana="herramientas" aria-labelledby="t-pablo">
        <p class="pregunta">Herramientas del invitado</p>
        <h2 id="t-pablo">Lo que usamos de la lista de herramientas de Pablo Robles</h2>
        <p class="bajada">De <a href="https://josepablorobles.com/tools.html" rel="noopener">josepablorobles.com/tools</a> tomamos herramientas para ver la obra sin depender de una sola cámara ni de una sola persona revisando fotos.</p>
        ${tablaHTML(["Herramienta", "Cómo la usamos", "Dónde"], [
          ["Copernicus / Sentinel-2", "Imágenes satelitales abiertas (10 m) de la intersección Taras–La Lima en 2020, 2023 y 2026.", `<a href="#/obra/taras-la-lima">Taras–La Lima</a>`],
          ["Global Canopy Height (Meta + WRI)", "Ese mapa usa DINOv2, un <em>vision transformer</em>. Usamos el mismo modelo para medir cuánto cambia cada foto de obra y dónde.", `<a href="#/obra/puente-circunvalacion">Puente</a> · <a href="#/obra/limoncito">Limoncito</a>`],
          ["FFmpeg", "Arma el timelapse de una foto por día.", "Puente · Limoncito"],
          ["Google Flood Hub y Global Flood Monitoring", "Enlazados para seguir el riesgo de crecida del río María Aguilar, el riesgo que la IA de dIAra marcó como crítico.", `<a href="#/obra/puente-circunvalacion">Puente</a>`],
        ])}
        <p class="nota">También usamos Swin2SR (super-resolución) para ver mejor fotos comprimidas. No está en la lista; lo indicamos para no atribuirlo de más.</p>
      </section>

      <section class="tarjeta" data-pestana="actualizacion">
        <p class="pregunta">Cómo se actualiza</p>
        <h2>Actualización automática</h2>
        <p>El programa <code>pipeline/ejecutar.py</code> descarga las fuentes, aplica la limpieza, integra y regenera estos archivos. Un flujo de GitHub Actions lo ejecuta todos los días temprano en la mañana, publica los cambios y envía el <a href="#/avisos">resumen</a> al canal comunitario. Si una fuente cambia, su huella SHA-256 cambia y queda en el historial.</p>
        <p>El paso de visión (<code>pipeline/p4_vision.py</code>, con PyTorch) no corre en GitHub Actions: es pesado y las cámaras ya no suben fotos. Se ejecuta a mano con <code>python pipeline/ejecutar.py --vision</code>.</p>
      </section>`);
    organizarPestanas("fuentes", [
      { id: "fuentes", titulo: "Fuentes consultadas", icono: "fuentes", desc: "" },
      { id: "limpieza", titulo: "Limpieza", icono: "limpieza", desc: "" },
      { id: "cruce", titulo: "Cruce de fuentes", icono: "cruce", desc: "" },
      { id: "limitaciones", titulo: "Limitaciones", icono: "limites", desc: "" },
      { id: "herramientas", titulo: "Herramientas", icono: "herramientas", desc: "" },
      { id: "actualizacion", titulo: "Actualización", icono: "actualizar", desc: "" },
    ], sub, "Secciones de fuentes y método");
  }

  /* =========================================================
     Vista: avisos (canal comunitario)
     ========================================================= */
  async function vistaAvisos() {
    const [A, C] = await Promise.all([cargarOpcional("avisos"), cargarOpcional("canal")]);
    document.title = "ObraClara · Avisos";
    const avisos = (A?.avisos || []).slice().reverse();
    const ult = avisos[0];
    const enlace = (url, txt) => (url ? `<a class="btn" href="${esc(url)}" rel="noopener">${txt}</a>` : "");
    const estadoEnvio = (e) => Object.entries(e || {}).map(([k, v]) => `${k === "whatsapp" ? "WhatsApp" : "Telegram"}: ${v.simulacion ? "no enviado (sin canal configurado)" : v.ok ? "enviado" : `falló (HTTP ${v.estado_http})`}`).join(" · ");
    main.innerHTML = `
      <header class="hero hero-pagina">
        <div class="hero-texto">
          <h1>Avisos para la comunidad</h1>
          <p class="hero-bajada">Todos los días ObraClara escribe solo un resumen de las tres obras y lo publica en el canal. Nadie tiene que acordarse de enviarlo. Si una fuente pública cambió algo, el aviso lo dice primero.</p>
          <div class="acciones">${enlace(C?.whatsapp, "Seguir en WhatsApp").replace('class="btn"', 'class="btn wa grande"')}</div>
        </div>
        ${arte("avisos", "hero-arte arte-avisos")}
      </header>
      <div class="dos-columnas">
      <div>
      <section class="tarjeta" aria-labelledby="t-seguir">
        <p class="pregunta">Seguir el canal</p>
        <h2 id="t-seguir">Recíbalo donde ya está</h2>
        <div class="canales">
          ${enlace(C?.whatsapp, "Seguir en WhatsApp")}
          ${enlace(C?.telegram, "Seguir en Telegram")}
          <a class="btn" href="avisos.xml">Suscribirse por RSS</a>
        </div>
        ${C?.whatsapp ? "" : aviso("info", "El canal de WhatsApp todavía no está abierto.", " El envío ya está programado; falta crear el canal y conectarlo. Mientras tanto, cada aviso queda en esta página y en el RSS.")}
      </section>
      <section class="tarjeta">
        <p class="pregunta">Cómo funciona</p>
        <h2>Del dato al teléfono, sin intervención</h2>
        <ol>
          <li>GitHub Actions ejecuta el pipeline a las 5:23 (hora de Costa Rica), con una corrida de respaldo a las 8:47 por si GitHub se salta la primera. Durante la demostración corre todos los días, porque el plan de prueba de Whapi.Cloud dura solo cinco días; en uso real lo dejaríamos semanal, porque las fuentes cambian poco de un día a otro.</li>
          <li><code>pipeline/p5_avisos.py</code> compara las fuentes con las del aviso anterior y escribe el mensaje.</li>
          <li>Lo publica en el canal de WhatsApp (con Whapi.Cloud, porque WhatsApp no tiene una API oficial para canales) y, si se configura, en Telegram (API oficial de bots).</li>
          <li>No repite un aviso el mismo día y guarda todo en el historial y en el RSS.</li>
        </ol>
      </section>
      </div>
      <div>
      ${ult ? `
      <section class="tarjeta telefono" aria-labelledby="t-ultimo">
        <p class="pregunta">Último aviso</p>
        <h2 id="t-ultimo">${fechaLarga(ult.fecha)}</h2>
        ${bloqueWhatsApp(ult.texto)}
        <p class="nota">${ult.novedades ? `${ult.novedades} novedades en las fuentes.` : "Sin novedades en las fuentes."} ${estadoEnvio(ult.envio)}.</p>
      </section>` : aviso("info", "Todavía no hay avisos.", " El primero se genera en la próxima actualización.")}
      </div>
      </div>
      ${avisos.length > 1 ? `
      <section class="tarjeta">
        <p class="pregunta">Historial</p>
        <h2>Avisos anteriores</h2>
        ${avisos.slice(1).map((a) => `<details><summary>${fechaLarga(a.fecha)} · ${a.novedades} novedades</summary><p class="mensaje-wa">${esc(a.texto)}</p></details>`).join("")}
      </section>` : ""}`;
  }

  /* ---------------- enrutador ---------------- */
  const RUTAS = {
    "": vistaInicio,
    "obra/limoncito": vistaLimoncito,
    "obra/taras-la-lima": vistaTaras,
    "obra/puente-circunvalacion": vistaCircunvalacion,
    fuentes: vistaFuentes,
    avisos: vistaAvisos,
  };
  /* "obra/limoncito/fotos" -> vista de "obra/limoncito", pestana "fotos" */
  function resolver(ruta) {
    if (RUTAS[ruta]) return { base: ruta, sub: null };
    const k = ruta.lastIndexOf("/");
    if (k > 0 && RUTAS[ruta.slice(0, k)]) return { base: ruta.slice(0, k), sub: ruta.slice(k + 1) };
    return { base: "", sub: null };
  }
  let baseAnterior = null;
  async function navegar() {
    const ruta = location.hash.replace(/^#\/?/, "").replace(/\/$/, "");
    const { base, sub } = resolver(ruta);
    const mismaPagina = base === baseAnterior && base !== "";
    baseAnterior = base;
    redibujar = [];
    cerrarMenu();
    document.querySelectorAll(".barra .menu a").forEach((a) => {
      const r = a.getAttribute("href").replace(/^#\/?/, "");
      if (r === base) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    document.getElementById("btn-obras").classList.toggle("activo", base.startsWith("obra/"));
    const pestanasAntes = mismaPagina ? document.querySelector(".con-pestanas")?.getBoundingClientRect().top : null;
    try {
      await RUTAS[base](sub);
    } catch (e) {
      console.error(e);
      main.innerHTML = aviso("critico", "No se pudieron cargar los datos.", ` ${esc(e.message)}. Si abrió el archivo directamente, sírvalo con un servidor web (vea el README).`);
    }
    animarAlLlegar();
    // Al cambiar de pestana dentro de la misma pagina, se queda a la altura del menu de pestanas.
    const cp = document.querySelector(".con-pestanas");
    if (mismaPagina && cp && pestanasAntes != null && pestanasAntes < 0) window.scrollTo(0, cp.getBoundingClientRect().top + window.scrollY - 70);
    else if (!mismaPagina) window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
  window.addEventListener("hashchange", navegar);

  /* Los bloques aparecen con un desvanecido corto al entrar en pantalla.
     Los de una misma fila (tarjetas, accesos) entran escalonados. */
  const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)");
  const observador = "IntersectionObserver" in window ? new IntersectionObserver((entradas) => {
    entradas.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visible"); observador.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }) : null;
  function animarAlLlegar() {
    if (!observador || sinMovimiento.matches) return;
    main.querySelectorAll(".tarjeta, .obras > li, .estados-guia > li, .atajo, .banda-canal, .titulo-bloque").forEach((el) => {
      const hermanos = el.parentElement ? [...el.parentElement.children] : [];
      const i = hermanos.indexOf(el);
      if (["UL", "DIV"].includes(el.parentElement?.tagName) && el.parentElement.matches(".obras, .estados-guia, .atajos")) el.style.setProperty("--retraso", `${Math.min(i, 4) * 0.08}s`);
      el.classList.add("revelar");
      observador.observe(el);
    });
  }

  /* Enlaces internos a una seccion de la misma pagina (sin romper el enrutador) */
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-ir]");
    if (!a) return;
    const ir = () => document.getElementById(a.dataset.ir)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    if (resolver(location.hash.replace(/^#\/?/, "").replace(/\/$/, "")).base === "") { e.preventDefault(); ir(); }
    else { e.preventDefault(); location.hash = "#/"; setTimeout(ir, 250); }
  });

  /* Menu desplegable "Obras" */
  const btnObras = document.getElementById("btn-obras");
  const menuObras = document.getElementById("menu-obras");
  function cerrarMenu() { menuObras.hidden = true; btnObras.setAttribute("aria-expanded", "false"); }
  btnObras.addEventListener("click", (e) => {
    e.stopPropagation();
    const abrir = menuObras.hidden;
    menuObras.hidden = !abrir;
    btnObras.setAttribute("aria-expanded", String(abrir));
    if (abrir) menuObras.querySelector("a")?.focus();
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".desplegable")) cerrarMenu(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menuObras.hidden) { cerrarMenu(); btnObras.focus(); } });
  cargar("obras").then(({ obras }) => {
    menuObras.innerHTML = obras.map((o) => `<li><a href="#/obra/${o.id}"><strong>${esc(o.nombre)}</strong><small>${esc(o.ubicacion.split(",")[0])}</small></a></li>`).join("");
  }).catch(() => {});
  let tRes;
  window.addEventListener("resize", () => { clearTimeout(tRes); tRes = setTimeout(() => redibujar.forEach((f) => f()), 150); });

  /* texto grande (preferencia local, opcional) */
  const btnTexto = document.getElementById("btn-texto");
  const aplicarTexto = (on) => { document.documentElement.classList.toggle("texto-grande", on); btnTexto.setAttribute("aria-pressed", String(on)); };
  try { aplicarTexto(localStorage.getItem("obraclara-texto") === "1"); } catch { /* sin almacenamiento */ }
  btnTexto.addEventListener("click", () => {
    const on = btnTexto.getAttribute("aria-pressed") !== "true";
    aplicarTexto(on);
    try { localStorage.setItem("obraclara-texto", on ? "1" : "0"); } catch { /* sin almacenamiento */ }
    redibujar.forEach((f) => f());
  });

  /* tema: claro por defecto; oscuro solo si la persona lo elige */
  const btnTema = document.getElementById("btn-tema");
  const aplicarTema = (oscuro) => {
    if (oscuro) document.documentElement.dataset.theme = "dark"; else delete document.documentElement.dataset.theme;
    btnTema.setAttribute("aria-pressed", String(oscuro));
    btnTema.title = oscuro ? "Usar tema claro" : "Usar tema oscuro";
  };
  aplicarTema(document.documentElement.dataset.theme === "dark");
  btnTema.addEventListener("click", () => {
    const oscuro = btnTema.getAttribute("aria-pressed") !== "true";
    aplicarTema(oscuro);
    try { localStorage.setItem("obraclara-tema", oscuro ? "oscuro" : "claro"); } catch { /* sin almacenamiento */ }
    redibujar.forEach((f) => f());
  });

  navegar();
})();
