/* Lee y guarda roadmap.json en GitHub. Las tareas de Asana llegan en asana.json,
   y los cambios para Asana se dejan en pedidos/, que procesa GitHub Actions. */
{
  const cfg = window.ROADMAP, API = `https://api.github.com/repos/${cfg.dueno}/${cfg.repo}`, K = 'roadmap-brou-acceso', $ = i => document.getElementById(i);
  let acc = null, D = {}, A = { at: 0, tareas: {}, secciones: {}, hechos: {} }, cabeza = '', entro; const L = [], cola = new Map(), listo = new Promise(r => entro = r);
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const aTexto = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, '')), c => c.charCodeAt(0)));
  const aB64 = t => { let s = ''; for (const b of new TextEncoder().encode(t)) s += String.fromCharCode(b); return btoa(s) };
  async function gh(ruta, op = {}) {
    let r; try { r = await fetch(API + ruta, { cache: 'no-store', ...op, headers: { Authorization: `Bearer ${acc.clave}`, Accept: 'application/vnd.github+json', ...op.headers } }) } catch { throw { code: 'red' } }
    if (!r.ok) throw { code: r.status === 401 || r.status === 404 || r.status === 403 && r.headers.get('x-ratelimit-remaining') !== '0' ? 'permiso' : r.status === 409 || r.status === 422 ? 'choque' : 'red', estado: r.status };
    return r.json();
  }
  const leer = async n => { const f = await gh(`/contents/${n}?ref=${cfg.rama}`); return { sha: f.sha, d: JSON.parse(aTexto(f.content)) } };
  const subir = (n, d, sha, m) => gh('/contents/' + n, { method: 'PUT', body: JSON.stringify({ message: m, content: aB64(JSON.stringify(d, null, 1) + '\n'), branch: cfg.rama, ...(sha ? { sha } : {}) }) });
  const snap = c => ({ metadata: { fromCache: false }, docs: Object.keys(D).filter(p => p.startsWith(c + '/')).map(p => ({ id: p.slice(c.length + 1), data: () => D[p] })) });
  const avisa = () => L.forEach(l => l.f(snap(l.c)));
  const aplica = d => { for (const [p, q] of cola) if (q.v) d[p] = q.v; else delete d[p]; return d };

  // Junta los cambios y los combina con lo último que haya en GitHub: solo pisa las tarjetas que tocaste
  let subiendo = false;
  async function vaciar() {
    if (subiendo) return; subiendo = true; await espera(1200);
    while (cola.size) {
      const van = new Map(cola); let error;
      for (let i = 0; i < 6; i++) {
        try {
          const { sha, d } = await leer('roadmap.json');
          for (const [p, q] of van) if (q.v) d.datos[p] = q.v; else delete d.datos[p];
          d.datos = Object.fromEntries(Object.entries(d.datos).sort(([a], [b]) => a < b ? -1 : 1));
          await subir('roadmap.json', d, sha, 'Roadmap'); D = d.datos; error = null; break;
        } catch (e) { error = e; if (e.code !== 'choque') break; await espera(300 + Math.random() * 900 * (i + 1)) }
      }
      for (const [p, q] of van) { if (cola.get(p) === q) cola.delete(p); error ? q.no({ code: error.code === 'permiso' ? 'invalid_argument' : 'unavailable' }) : q.si() }
      aplica(D);
    }
    subiendo = false; avisa();
  }
  const pon = (p, v) => p.startsWith('asana/') ? Promise.resolve() : new Promise((si, no) => {
    const antes = cola.get(p); cola.set(p, { v, si: () => { antes?.si(); si() }, no: e => { antes?.no(e); no(e) } }); vaciar();
  });
  const db = { doc: p => ({ set: v => pon(p, v), delete: () => pon(p, null) }), collection: c => ({ onSnapshot: f => { L.push({ c, f }); listo.then(() => f(snap(c))) } }) };

  async function revisar() {
    const h = (await gh(`/git/ref/heads/${cfg.rama}`)).object.sha; if (h === cabeza) return;
    const [r, a] = await Promise.all([leer('roadmap.json'), leer('asana.json')]);
    cabeza = h; A = a.d; if (!subiendo) { D = aplica(r.d.datos); avisa() }
  }
  const ERR = { sin_configurar: 'Falta guardar la clave de Asana en GitHub', clave_asana: 'La clave de Asana venció o no es válida', espera: 'Asana pidió esperar un momento', sin_acceso: 'Esa tarea ya no está en los tableros' };
  async function pedir(accion, x = {}) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    try { for (let i = 0; ; i++) try { await subir(`pedidos/${id}.json`, { accion, ...x }, null, 'Asana'); break } catch (e) { if (e.code !== 'choque' || i > 4) throw e; await espera(500 + Math.random() * 1000) } }
    catch { throw { message: 'No se pudo enviar el cambio a Asana' } }
    for (const t0 = Date.now(); Date.now() - t0 < 180000;) {
      await espera(4000); try { await revisar() } catch {}
      if (Object.hasOwn(A.hechos, id)) { const h = A.hechos[id]; if (h.error) throw { message: ERR[h.error] || 'Asana no aceptó el cambio' }; return h.gid ? { gid: h.gid, tarea: A.tareas[h.gid] } : A }
    }
    throw { message: 'Asana no ha respondido. Revisa la pestaña Actions en GitHub.' };
  }
  const tareas = { listar: async () => A, actualizar: () => pedir('listar'), etiquetar: (tarea, epica, epicas) => pedir('etiquetar', { tarea, epica, epicas }), completar: (tarea, lista) => pedir('completar', { tarea, lista }), mover: (tarea, seccion) => pedir('mover', { tarea, seccion }), crear: (nombre, epica) => pedir('crear', { nombre, epica }) };
  const downloads = { save: async ({ filename, data }) => { const u = URL.createObjectURL(data), a = document.createElement('a'); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000) } };
  window.claude = { use: async n => { if (n === 'db' || n === 'tareas') await listo; return ({ db, downloads, tareas })[n] || null } };

  // El acceso viaja en el enlace, después de #: el navegador no envía esa parte a ningún servidor
  const dice = t => { $('acMsg').textContent = t }, enlace = () => location.href.split(/[?#]/)[0] + '#e=' + encodeURIComponent(acc.clave);
  const deUrl = () => { const m = /^#e=(.+)$/.exec(location.hash); if (!m) return ''; history.replaceState(null, '', location.pathname + location.search); try { return decodeURIComponent(m[1]) } catch { return '' } };
  const pide = t => { dice(t); $('acAdmin').hidden = false };
  const avisar = t => window.toast ? window.toast(t) : dice(t);
  const copiar = () => navigator.clipboard.writeText(enlace()).then(() => avisar('Enlace copiado. Quien lo tenga puede ver y editar el roadmap.')).catch(() => prompt('Copia el enlace del equipo:', enlace()));
  async function abrir() {
    try { await revisar() } catch (e) {
      if (e.code !== 'permiso') { dice('No se pudo conectar con GitHub. Reintentando…'); setTimeout(abrir, 5000); return false }
      acc = null; try { localStorage.removeItem(K) } catch {}
      pide('Este enlace ya no sirve. Pide el nuevo a quien administra el roadmap.'); return false
    }
    try { localStorage.setItem(K, JSON.stringify(acc)) } catch {}
    $('acceso').hidden = true; $('cuenta').hidden = false; entro();
    setInterval(() => { if (!document.hidden) revisar().catch(() => {}) }, 8000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) revisar().catch(() => {}) });
    addEventListener('beforeunload', e => { if (cola.size) e.preventDefault() });
    return true;
  }
  addEventListener('hashchange', () => { if (/^#e=./.test(location.hash)) location.reload() });
  addEventListener('DOMContentLoaded', () => {
    $('acForm').onsubmit = async e => { e.preventDefault(); $('acBtn').disabled = true; dice('Comprobando la clave…'); acc = { clave: $('acClave').value.trim() }; $('acClave').value = ''; if (await abrir()) copiar(); else if (!acc) dice('Esa clave no sirve o ya venció.'); $('acBtn').disabled = false };
    $('enlace').onclick = copiar;
    const c = deUrl(); if (c) acc = { clave: c }; else try { acc = JSON.parse(localStorage.getItem(K)) } catch {}
    if (acc?.clave) abrir(); else pide('Abre el roadmap con el enlace del equipo. Pídelo a quien lo administra.');
  });
}
