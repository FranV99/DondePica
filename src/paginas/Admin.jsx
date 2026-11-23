import { useEffect, useMemo, useState } from 'react'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import Cabecera from '../components/Cabecera.jsx'
import { IcoAportar, IcoCerrar, IcoGota, IcoMosca, IcoPez, IcoUsuarios } from '../components/Iconos.jsx'
import { api, ESTADOS_APORTE, ROLES } from '../lib/api.js'
import { useAuth } from '../lib/sesion.js'
import { tipoAporte, TIPOS_APORTE } from '../lib/contribuir.js'
import { CAMPOS_ESPECIE, ceboOriginal, cargarDatosRemotos, especieOriginal, fotoOriginal, IDS_CEBOS_ORIGINALES } from '../lib/remoto.js'
import { ESPECIES, FAMILIAS, ORIGENES, UICN } from '../data/especies.js'
import { FOTOS } from '../data/fotos.js'
import { FOTOS_CEBOS } from '../data/fotosCebos.js'
import { norm, TIPOS } from '../lib/util.js'
import { buscar, cargarIndice, masaPorId } from '../lib/catalogo.js'
import { prepararFoto } from '../lib/foto.js'
import { Link } from 'react-router-dom'
import { ChipEstado } from './Perfil.jsx'
import { fecha } from '../lib/formato.js'

const slug = (t) =>
  norm(t || '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40)

/** Ventana modal sencilla para los formularios de edición */
function Modal({ titulo, cerrar, children }) {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && cerrar()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [cerrar])
  return (
    <div className="modal-fondo" onClick={cerrar}>
      <div className="modal modal-gestion" role="dialog" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="modal-barra">
          <span className="pi-tab">{titulo.toUpperCase()}</span>
          <button onClick={cerrar} aria-label="Cerrar">
            <IcoCerrar />
          </button>
        </div>
        <div className="gestion-cuerpo">{children}</div>
      </div>
    </div>
  )
}

function Campo({ etiqueta, children, ancho, ayuda }) {
  return (
    <label className={`campo ${ancho ? 'ancho' : ''}`}>
      <span>{etiqueta}</span>
      {children}
      {ayuda && <small>{ayuda}</small>}
    </label>
  )
}

/** Campos de una foto con licencia (url, autor, licencia y página de origen) y su vista previa */
function CamposFoto({ foto, setFoto }) {
  const set = (k) => (e) => setFoto({ ...foto, [k]: e.target.value })
  return (
    <fieldset className="campos-foto ancho">
      <legend>Foto</legend>
      <div className="campos-foto-rejilla">
        <div className="campos-foto-previa">{foto.url ? <img src={foto.url} alt="Vista previa" /> : <span>Sin foto</span>}</div>
        <div className="form-rejilla">
          <Campo etiqueta="Dirección de la imagen (URL)" ancho>
            <input type="url" value={foto.url || ''} onChange={set('url')} placeholder="https://upload.wikimedia.org/…" />
          </Campo>
          <Campo etiqueta="Autor">
            <input value={foto.autor || ''} onChange={set('autor')} />
          </Campo>
          <Campo etiqueta="Licencia">
            <input value={foto.licencia || ''} onChange={set('licencia')} placeholder="CC BY 4.0, dominio público…" list="licencias" />
          </Campo>
          <Campo
            etiqueta="Página de origen"
            ancho
            ayuda="Donde se puede comprobar el autor y la licencia (Wikimedia Commons, iNaturalist…)."
          >
            <input type="url" value={foto.fuente || ''} onChange={set('fuente')} />
          </Campo>
        </div>
      </div>
      <datalist id="licencias">
        {['Dominio público', 'CC0', 'CC BY 4.0', 'CC BY-SA 4.0', 'CC BY 3.0', 'CC BY-SA 3.0'].map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
    </fieldset>
  )
}

// ───────────────────────────────────────────── añadir un pez a una masa de agua (cita)
// el catálogo completo de masas se carga una vez, al abrir el formulario
let indiceCargado = null
const cargarCatalogo = () => (indiceCargado ||= cargarIndice())

/** Especie que mejor encaja con un texto libre («trucha», «Barbo común»…) */
function especieDeTexto(texto) {
  const t = norm(texto || '').trim()
  if (!t) return ''
  const exacta = ESPECIES.find((e) => norm(e.comun) === t || norm(e.cientifico) === t)
  if (exacta) return exacta.id
  const parcial = ESPECIES.find((e) => norm(`${e.comun} ${e.alias || ''}`).split(/[\s,/]+/).some((p) => p.length > 3 && t.includes(p)))
  return parcial?.id || ''
}

/** Masa de agua de una aportación: por su id (si se envió desde el panel de esa masa) o por el nombre */
function masaDeAportacion(a) {
  const id = a?.datos?.contexto?.match(/masa (\S+)/)?.[1]
  return (id && masaPorId(id)) || null
}

function FormCita({ aportacion, cerrar, guardado }) {
  const d = aportacion?.datos || {}
  const fotoAporte = aportacion ? api.urlFoto(aportacion.foto_path) : null
  const [catalogo, setCatalogo] = useState(!!indiceCargado)
  const [masa, setMasa] = useState(null)
  const [qMasa, setQMasa] = useState(() => (d.masa || '').replace(/\s*\(.*\)\s*$/, ''))
  const [especie, setEspecie] = useState(() => especieDeTexto(d.especie))
  const [qEsp, setQEsp] = useState('')
  const [autor, setAutor] = useState(d.autor || aportacion?.alias || '')
  const [fecha, setFecha] = useState(d.fecha || '')
  const [nota, setNota] = useState('')
  const [usarFoto, setUsarFoto] = useState(!!fotoAporte)
  const [archivo, setArchivo] = useState(null) // foto subida a mano (cuando la aportación llegó por correo)
  const [estado, setEstado] = useState({ enviando: false, error: '' })

  useEffect(() => {
    let vivo = true
    cargarCatalogo().then(() => {
      if (!vivo) return
      setCatalogo(true)
      const m = masaDeAportacion(aportacion)
      if (m) setMasa(m)
    })
    return () => {
      vivo = false
    }
  }, [aportacion])

  const candidatas = useMemo(() => (catalogo && !masa && qMasa.trim().length >= 2 ? buscar(qMasa, { limite: 12 }).res : []), [catalogo, masa, qMasa])
  const especies = useMemo(() => {
    const t = norm(qEsp.trim())
    return [...ESPECIES].filter((e) => !t || norm(`${e.comun} ${e.cientifico} ${e.alias || ''}`).includes(t)).sort((a, b) => a.comun.localeCompare(b.comun, 'es'))
  }, [qEsp])
  const previa = usarFoto ? fotoAporte : archivo?.url || null

  const guardar = async (e) => {
    e.preventDefault()
    if (!masa) return setEstado({ enviando: false, error: 'Elige la masa de agua.' })
    if (!especie) return setEstado({ enviando: false, error: 'Elige la especie.' })
    setEstado({ enviando: true, error: '' })
    try {
      const foto_url = usarFoto ? fotoAporte : archivo ? await api.subirFoto(archivo.jpeg) : null
      await api.crearCita({
        masa_id: masa.id,
        masa_nombre: masa.nombre,
        especie_id: especie,
        foto_url,
        autor: autor.trim() || null,
        fecha: fecha.trim() || null,
        nota: nota.trim() || null,
        aportacion_id: aportacion?.id || null,
      })
      if (aportacion && aportacion.estado !== 'aprobada') await api.revisarAportacion(aportacion.id, 'aprobada', `Añadida al mapa en ${masa.nombre}. ¡Gracias!`)
      await cargarDatosRemotos(true)
      guardado()
    } catch (err) {
      setEstado({ enviando: false, error: err.message })
    }
  }

  return (
    <Modal titulo="Añadir un pez a una masa de agua" cerrar={cerrar}>
      <form className="form-rejilla" onSubmit={guardar}>
        <p className="ancho form-ayuda">
          La especie aparecerá en el panel de esa masa de agua y en el mapa de «dónde vive», con la foto y el nombre de quien la pescó.
        </p>

        <div className="campo ancho">
          <span>Masa de agua</span>
          {masa ? (
            <div className="masa-elegida">
              <IcoGota width={18} height={18} />
              <span>
                <b>{masa.nombre}</b>
                <small>
                  {TIPOS[masa.tipo]?.singular} · {masa.cuenca}
                </small>
              </span>
              <button type="button" className="btn-texto" onClick={() => setMasa(null)}>
                Cambiar
              </button>
            </div>
          ) : (
            <>
              <input value={qMasa} onChange={(e) => setQMasa(e.target.value)} placeholder={catalogo ? 'Busca el río, embalse o laguna…' : 'Cargando el catálogo…'} disabled={!catalogo} autoFocus />
              {candidatas.length > 0 && (
                <ul className="masa-resultados">
                  {candidatas.map((m) => (
                    <li key={m.id}>
                      <button type="button" onClick={() => setMasa(m)}>
                        <b>{m.nombre}</b>
                        <small>
                          {TIPOS[m.tipo]?.singular} · {m.cuenca}
                          {m.subcuenca ? ` · ${m.subcuenca.toLowerCase()}` : ''}
                        </small>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {catalogo && qMasa.trim().length >= 2 && candidatas.length === 0 && <small>No hay ninguna masa de agua con ese nombre.</small>}
            </>
          )}
        </div>

        <div className="campo ancho">
          <span>Especie</span>
          <div className="especie-elegir">
            <input type="search" value={qEsp} onChange={(e) => setQEsp(e.target.value)} placeholder="Filtrar…" />
            <select value={especie} onChange={(e) => setEspecie(e.target.value)} required>
              <option value="">Elige la especie…</option>
              {especies.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.comun} ({e.cientifico})
                </option>
              ))}
            </select>
          </div>
          {d.especie && <small>En la aportación pone: «{d.especie}»</small>}
        </div>

        <div className="campo ancho">
          <span>Foto</span>
          <div className="cita-foto">
            <div className="campos-foto-previa">{previa ? <img src={previa} alt="Foto de la captura" /> : <span>Sin foto</span>}</div>
            <div className="cita-foto-opciones">
              {fotoAporte && (
                <label className="cf-cede">
                  <input type="checkbox" checked={usarFoto} onChange={(e) => setUsarFoto(e.target.checked)} />
                  <span>Usar la foto de la aportación</span>
                </label>
              )}
              {!usarFoto && (
                <label className="lp-btn subir-foto">
                  {archivo ? 'Cambiar la foto' : 'Subir una foto'}
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={async (e) => {
                      const f = e.target.files?.[0]
                      e.target.value = ''
                      if (!f) return
                      try {
                        setArchivo(await prepararFoto(f, 'cita'))
                      } catch (err) {
                        setEstado({ enviando: false, error: err.message })
                      }
                    }}
                  />
                </label>
              )}
              {!usarFoto && <small>Por ejemplo, la que te llegó por correo. Se reduce y se le quita la ubicación GPS.</small>}
            </div>
          </div>
        </div>

        <Campo etiqueta="Autor (créditos de la foto)">
          <input value={autor} onChange={(e) => setAutor(e.target.value)} placeholder="Alias de quien la pescó" />
        </Campo>
        <Campo etiqueta="Fecha">
          <input value={fecha} onChange={(e) => setFecha(e.target.value)} placeholder="Primavera de 2026" />
        </Campo>
        <Campo etiqueta="Nota (opcional)" ancho>
          <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Tramo, cebo, si se devolvió al agua…" maxLength={500} />
        </Campo>

        <div className="form-pie ancho">
          {estado.error && <p className="acceso-error">{estado.error}</p>}
          <button type="button" className="lp-btn" onClick={cerrar}>
            Cancelar
          </button>
          <button className="lp-btn lp-btn-principal" disabled={estado.enviando || !catalogo}>
            {estado.enviando ? 'Añadiendo…' : aportacion && aportacion.estado !== 'aprobada' ? 'Añadir al mapa y aprobar' : 'Añadir al mapa'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function Citas() {
  const [lista, setLista] = useState(null)
  const [error, setError] = useState('')
  const [nueva, setNueva] = useState(false)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let vivo = true
    api.citas().then(
      (l) => vivo && setLista(l),
      (e) => vivo && setError(e.message),
    )
    return () => {
      vivo = false
    }
  }, [version])
  const quitar = async (c) => {
    const e = ESPECIES.find((x) => x.id === c.especie_id)
    if (!window.confirm(`¿Quitar ${e?.comun || c.especie_id} de ${c.masa_nombre || c.masa_id}?`)) return
    try {
      await api.borrarCita(c.id)
      await cargarDatosRemotos(true)
      setVersion((n) => n + 1)
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <>
      <div className="gestion-cab">
        <h1>Peces añadidos</h1>
        <p>
          Especies que se han añadido a una masa de agua a partir de las aportaciones. Aparecen en el panel de esa masa y en el mapa de
          «dónde vive» cada especie, con su foto.
        </p>
      </div>
      <div className="gestion-filtros">
        <button className="lp-btn lp-btn-principal" onClick={() => setNueva(true)}>
          + Añadir un pez a una masa de agua
        </button>
      </div>
      {error && <p className="acceso-error">{error}</p>}
      {!lista && !error && <p className="vacio">Cargando…</p>}
      {lista?.length === 0 && <p className="vacio">Todavía no se ha añadido ninguno. Hazlo desde una aportación con «Añadir al mapa» o con el botón de arriba.</p>}
      {lista?.length > 0 && (
        <div className="tabla-envoltorio">
          <table className="tabla">
            <thead>
              <tr>
                <th aria-label="Foto" />
                <th>Especie</th>
                <th>Masa de agua</th>
                <th>Autor</th>
                <th>Añadida</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => {
                const e = ESPECIES.find((x) => x.id === c.especie_id)
                return (
                  <tr key={c.id}>
                    <td>{c.foto_url ? <img className="tabla-foto" src={c.foto_url} alt="" loading="lazy" /> : <span className="tabla-foto vacia" />}</td>
                    <td>
                      <b>{e?.comun || c.especie_id}</b>
                      <br />
                      <em>{e?.cientifico}</em>
                    </td>
                    <td>{c.masa_nombre || c.masa_id}</td>
                    <td>
                      {c.autor || '—'}
                      {c.fecha && <small className="tabla-tenue"> · {c.fecha}</small>}
                    </td>
                    <td>{fecha(c.creado)}</td>
                    <td className="tabla-acciones">
                      <Link className="btn-texto" to={`/mapa?masa=${encodeURIComponent(c.masa_id)}`}>
                        Ver en el mapa
                      </Link>
                      <button className="btn-texto" onClick={() => quitar(c)}>
                        Quitar
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {nueva && (
        <FormCita
          cerrar={() => setNueva(false)}
          guardado={() => {
            setNueva(false)
            setVersion((n) => n + 1)
          }}
        />
      )}
    </>
  )
}

// ───────────────────────────────────────────── aportaciones
const CAMPOS_DATOS = {
  especie: 'Especie',
  masa: 'Masa de agua o zona',
  fecha: 'Fecha',
  lugar: 'Lugar',
  ccaa: 'Comunidad',
  fuente: 'Fuente o enlace',
  autor: 'Autor',
}

function Aportaciones() {
  const [estado, setEstado] = useState('pendiente')
  const [tipo, setTipo] = useState('')
  const [res, setRes] = useState({ de: null, lista: null }) // lista y filtro con el que se pidió
  const [error, setError] = useState('')
  const [notas, setNotas] = useState({})
  const [anadiendo, setAnadiendo] = useState(null) // aportación que se está añadiendo al mapa
  const [enMapa, setEnMapa] = useState(() => new Set()) // ids de aportaciones ya añadidas
  const [versionCitas, setVersionCitas] = useState(0)
  useEffect(() => {
    let vivo = true
    api.citas().then(
      (l) => vivo && setEnMapa(new Set(l.map((c) => c.aportacion_id).filter(Boolean))),
      () => {},
    )
    return () => {
      vivo = false
    }
  }, [versionCitas])
  useEffect(() => {
    let vivo = true
    api.aportaciones({ estado: estado || undefined }).then(
      (lista) => vivo && setRes({ de: estado, lista }),
      (e) => vivo && setError(e.message),
    )
    return () => {
      vivo = false
    }
  }, [estado])
  const lista = res.de === estado ? res.lista : null
  const setLista = (f) => setRes((r) => ({ ...r, lista: f(r.lista) }))
  const revisar = async (a, nuevo) => {
    try {
      const fila = await api.revisarAportacion(a.id, nuevo, notas[a.id]?.trim() || a.nota_revision || null)
      setLista((l) => (estado && nuevo !== estado ? l.filter((x) => x.id !== a.id) : l.map((x) => (x.id === a.id ? { ...x, ...fila } : x))))
    } catch (e) {
      setError(e.message)
    }
  }
  const visibles = (lista || []).filter((a) => !tipo || a.tipo === tipo)
  return (
    <>
      <div className="gestion-cab">
        <h1>Aportaciones</h1>
        <p>Revisa lo que envía la comunidad. Lo aprobado puede incorporarse al mapa y aparece como aprobado en el perfil de su autor.</p>
      </div>
      <div className="gestion-filtros">
        <div className="segmentado" role="tablist">
          {[
            ['pendiente', 'Pendientes'],
            ['aprobada', 'Aprobadas'],
            ['rechazada', 'Rechazadas'],
            ['', 'Todas'],
          ].map(([k, t]) => (
            <button key={k} role="tab" aria-selected={estado === k} className={estado === k ? 'on' : ''} onClick={() => setEstado(k)}>
              {t}
            </button>
          ))}
        </div>
        <select value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo de aportación">
          <option value="">Todos los tipos</option>
          {TIPOS_APORTE.map((t) => (
            <option key={t.id} value={t.id}>
              {t.titulo}
            </option>
          ))}
        </select>
      </div>
      {error && <p className="acceso-error">{error}</p>}
      {!lista && !error && <p className="vacio">Cargando…</p>}
      {lista && visibles.length === 0 && (
        <p className="vacio">No hay aportaciones {estado ? ESTADOS_APORTE[estado].toLowerCase() + 's' : ''}.</p>
      )}
      <div className="gestion-aportes">
        {visibles.map((a) => {
          const url = api.urlFoto(a.foto_path)
          const d = a.datos || {}
          return (
            <article key={a.id} className="ga-tarjeta">
              {url ? (
                <a className="ga-foto" href={url} target="_blank" rel="noreferrer" title="Ver la foto a tamaño completo">
                  <img src={url} alt="Foto enviada" loading="lazy" />
                </a>
              ) : (
                <div className="ga-foto vacia">Sin foto</div>
              )}
              <div className="ga-cuerpo">
                <div className="ga-cab">
                  <span className="ga-tipo">{tipoAporte(a.tipo).titulo}</span>
                  <ChipEstado estado={a.estado} />
                </div>
                <h3>{a.titulo || tipoAporte(a.tipo).titulo}</h3>
                <p className="ga-meta">
                  Por <b>{a.alias || 'usuario'}</b> · {fecha(a.creado)}
                </p>
                <dl className="ga-datos">
                  {Object.entries(CAMPOS_DATOS)
                    .filter(([k]) => d[k])
                    .map(([k, t]) => (
                      <div key={k}>
                        <dt>{t}</dt>
                        <dd>
                          {k === 'fuente' && /^https?:/.test(d[k]) ? (
                            <a href={d[k]} target="_blank" rel="noreferrer">
                              {d[k]}
                            </a>
                          ) : (
                            d[k]
                          )}
                        </dd>
                      </div>
                    ))}
                </dl>
                {d.descripcion && <p className="ga-texto">{d.descripcion}</p>}
                <textarea
                  rows={2}
                  placeholder="Nota para el autor (opcional): qué falta, por qué se rechaza…"
                  value={notas[a.id] ?? a.nota_revision ?? ''}
                  onChange={(e) => setNotas((n) => ({ ...n, [a.id]: e.target.value }))}
                />
                <div className="ga-acciones">
                  {['captura', 'especie-masa', 'foto'].includes(a.tipo) &&
                    (enMapa.has(a.id) ? (
                      <span className="ga-en-mapa">✓ Añadida al mapa</span>
                    ) : (
                      <button className="lp-btn lp-btn-principal" onClick={() => setAnadiendo(a)} title="Añade la especie a la masa de agua con esta foto">
                        <IcoPez width={16} height={16} /> Añadir al mapa
                      </button>
                    ))}
                  {a.estado !== 'aprobada' && (
                    <button className="lp-btn" onClick={() => revisar(a, 'aprobada')}>
                      Aprobar
                    </button>
                  )}
                  {a.estado !== 'rechazada' && (
                    <button className="lp-btn" onClick={() => revisar(a, 'rechazada')}>
                      Rechazar
                    </button>
                  )}
                  {a.estado !== 'pendiente' && (
                    <button className="btn-texto" onClick={() => revisar(a, 'pendiente')}>
                      Volver a pendiente
                    </button>
                  )}
                </div>
              </div>
            </article>
          )
        })}
      </div>
      {anadiendo && (
        <FormCita
          aportacion={anadiendo}
          cerrar={() => setAnadiendo(null)}
          guardado={() => {
            const a = anadiendo
            setAnadiendo(null)
            setVersionCitas((n) => n + 1)
            setLista((l) => (estado && estado !== 'aprobada' ? l.filter((x) => x.id !== a.id) : l.map((x) => (x.id === a.id ? { ...x, estado: 'aprobada' } : x))))
          }}
        />
      )}
    </>
  )
}

// ───────────────────────────────────────────── especies
function FormEspecie({ inicial, remota, cerrar, guardado }) {
  const nueva = !inicial
  const orig = inicial ? especieOriginal(inicial.id) : null
  const [id, setId] = useState(inicial?.id || '')
  const [v, setV] = useState(() => Object.fromEntries(CAMPOS_ESPECIE.map((k) => [k, inicial?.[k] ?? ''])))
  const [foto, setFoto] = useState(() => ({ ...(inicial ? FOTOS[inicial.id] || {} : {}) }))
  const [estado, setEstado] = useState({ enviando: false, error: '' })
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))
  const idFinal = nueva ? id || slug(v.comun) : inicial.id

  const guardar = async (e) => {
    e.preventDefault()
    if (nueva && ESPECIES.some((x) => x.id === idFinal))
      return setEstado({ enviando: false, error: `Ya existe una especie con el identificador «${idFinal}».` })
    // solo se guarda lo que cambia respecto al original (así las mejoras del código siguen llegando)
    const datos = {}
    for (const k of CAMPOS_ESPECIE) {
      const valor = typeof v[k] === 'string' ? v[k].trim() : v[k]
      const base = orig?.[k] ?? ''
      if (nueva ? valor : (valor || '') !== (base || '')) datos[k] = valor || null
    }
    const fo = fotoOriginal(idFinal) || {}
    if (foto.url && (foto.url !== fo.url || foto.autor !== fo.autor || foto.licencia !== fo.licencia || foto.fuente !== fo.fuente))
      datos.foto = foto
    if (!Object.keys(datos).length) {
      if (remota) await api.borrarEspecie(idFinal)
      return guardado()
    }
    setEstado({ enviando: true, error: '' })
    try {
      await api.guardarEspecie(idFinal, datos)
      guardado()
    } catch (err) {
      setEstado({ enviando: false, error: err.message })
    }
  }
  return (
    <Modal titulo={nueva ? 'Nueva especie' : `Editar ${inicial.comun}`} cerrar={cerrar}>
      <form className="form-rejilla" onSubmit={guardar}>
        <Campo etiqueta="Nombre común">
          <input value={v.comun} onChange={set('comun')} required />
        </Campo>
        <Campo etiqueta="Nombre científico">
          <input value={v.cientifico} onChange={set('cientifico')} required />
        </Campo>
        {nueva && (
          <Campo etiqueta="Identificador" ayuda="Se usa en los enlaces y en los datos. No se puede cambiar después.">
            <input value={id} onChange={(e) => setId(slug(e.target.value))} placeholder={slug(v.comun) || 'barbo_comun'} />
          </Campo>
        )}
        <Campo etiqueta="Otros nombres">
          <input value={v.alias || ''} onChange={set('alias')} placeholder="Nombres locales, separados por comas" />
        </Campo>
        <Campo etiqueta="Familia">
          <input value={v.familia || ''} onChange={set('familia')} list="familias" />
        </Campo>
        <Campo etiqueta="Origen">
          <select value={v.origen || ''} onChange={set('origen')} required>
            <option value="">Elige…</option>
            {Object.entries(ORIGENES).map(([k, o]) => (
              <option key={k} value={k}>
                {o.label}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="UICN">
          <select value={v.uicn || ''} onChange={set('uicn')}>
            <option value="">Sin dato / no aplica</option>
            {Object.entries(UICN).map(([k, o]) => (
              <option key={k} value={k}>
                {k} · {o.label}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Catálogo Español de Especies Amenazadas">
          <input value={v.ceea || ''} onChange={set('ceea')} placeholder="Vulnerable, En peligro de extinción…" />
        </Campo>
        <Campo etiqueta="Nota" ancho>
          <textarea rows={3} value={v.nota || ''} onChange={set('nota')} />
        </Campo>
        {(v.origen === 'invasora' || v.notaEEI) && (
          <Campo etiqueta="Nota sobre el catálogo de invasoras" ancho>
            <textarea rows={2} value={v.notaEEI || ''} onChange={set('notaEEI')} />
          </Campo>
        )}
        <CamposFoto foto={foto} setFoto={setFoto} />
        <datalist id="familias">
          {Object.keys(FAMILIAS).map((f) => (
            <option key={f} value={f} />
          ))}
        </datalist>
        <div className="form-pie ancho">
          {estado.error && <p className="acceso-error">{estado.error}</p>}
          <button type="button" className="lp-btn" onClick={cerrar}>
            Cancelar
          </button>
          <button className="lp-btn lp-btn-principal" disabled={estado.enviando}>
            {estado.enviando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function Especies() {
  const [remotas, setRemotas] = useState(null)
  const [q, setQ] = useState('')
  const [origen, setOrigen] = useState('')
  const [editando, setEditando] = useState(null) // especie, 'nueva' o null
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0) // sube al guardar: se vuelve a pedir y a aplicar
  useEffect(() => {
    let vivo = true
    Promise.all([api.especiesRemotas(), cargarDatosRemotos(true)]).then(
      ([r]) => vivo && setRemotas(new Map(r.map((x) => [x.id, x]))),
      (e) => vivo && setError(e.message),
    )
    return () => {
      vivo = false
    }
  }, [version])
  const cargar = () => setVersion((n) => n + 1)
  const lista = useMemo(() => {
    const t = norm(q.trim())
    return ESPECIES.filter(
      (e) => (!origen || e.origen === origen) && (!t || norm(`${e.comun} ${e.cientifico} ${e.alias || ''} ${e.familia}`).includes(t)),
    ).sort((a, b) => a.comun.localeCompare(b.comun, 'es'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, origen, remotas])
  const restaurar = async (e) => {
    const esNueva = !especieOriginal(e.id)
    if (
      !window.confirm(
        esNueva
          ? `¿Eliminar la especie «${e.comun}»? No se puede deshacer.`
          : `¿Deshacer los cambios de «${e.comun}» y volver a los datos originales?`,
      )
    )
      return
    try {
      await api.borrarEspecie(e.id)
      await cargar()
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <>
      <div className="gestion-cab">
        <h1>Especies</h1>
        <p>
          Corrige nombres, estado de conservación, notas y fotos, o añade especies nuevas. Solo se guarda lo que cambias: el resto sigue
          viniendo de los datos del proyecto.
        </p>
      </div>
      <div className="gestion-filtros">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, científico o familia…" />
        <select value={origen} onChange={(e) => setOrigen(e.target.value)} aria-label="Origen">
          <option value="">Todos los orígenes</option>
          {Object.entries(ORIGENES).map(([k, o]) => (
            <option key={k} value={k}>
              {o.label}
            </option>
          ))}
        </select>
        <button className="lp-btn lp-btn-principal" onClick={() => setEditando('nueva')}>
          + Nueva especie
        </button>
      </div>
      {error && <p className="acceso-error">{error}</p>}
      <p className="gestion-cuenta">
        {lista.length} especies{remotas && remotas.size > 0 ? ` · ${remotas.size} con cambios guardados` : ''}
      </p>
      <div className="tabla-envoltorio">
        <table className="tabla">
          <thead>
            <tr>
              <th aria-label="Foto" />
              <th>Especie</th>
              <th>Familia</th>
              <th>Origen</th>
              <th>UICN</th>
              <th>Estado</th>
              <th aria-label="Acciones" />
            </tr>
          </thead>
          <tbody>
            {lista.map((e) => {
              const remota = remotas?.get(e.id)
              const esNueva = !especieOriginal(e.id)
              return (
                <tr key={e.id}>
                  <td>
                    {FOTOS[e.id]?.url ? (
                      <img className="tabla-foto" src={FOTOS[e.id].url} alt="" loading="lazy" />
                    ) : (
                      <span className="tabla-foto vacia" />
                    )}
                  </td>
                  <td>
                    <b>{e.comun}</b>
                    <br />
                    <em>{e.cientifico}</em>
                  </td>
                  <td>{e.familia}</td>
                  <td>
                    <span className="punto" style={{ background: ORIGENES[e.origen]?.color }} /> {ORIGENES[e.origen]?.label}
                  </td>
                  <td>{e.uicn || '—'}</td>
                  <td>
                    {esNueva ? (
                      <span className="chip-estado aprobada">Nueva</span>
                    ) : remota ? (
                      <span className="chip-estado pendiente">Editada</span>
                    ) : (
                      <span className="tabla-tenue">Original</span>
                    )}
                  </td>
                  <td className="tabla-acciones">
                    <button className="btn-texto" onClick={() => setEditando(e)}>
                      Editar
                    </button>
                    {(remota || esNueva) && (
                      <button className="btn-texto" onClick={() => restaurar(e)}>
                        {esNueva ? 'Eliminar' : 'Deshacer'}
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {editando && (
        <FormEspecie
          inicial={editando === 'nueva' ? null : editando}
          remota={editando !== 'nueva' && remotas?.has(editando.id)}
          cerrar={() => setEditando(null)}
          guardado={async () => {
            setEditando(null)
            await cargar()
          }}
        />
      )}
    </>
  )
}

// ───────────────────────────────────────────── señuelos y cebos
const TIPOS_CEBO = { senuelo: 'Señuelo', mosca: 'Mosca', cebo: 'Cebo natural' }
const MOSCAS = new Set(['mosca_seca', 'ninfa', 'mosca_ahogada', 'streamer', 'hormiga'])
const SENUELOS = new Set(['ondulante', 'devon', 'cucharilla', 'spinnerbait', 'vinilo', 'minnow', 'crankbait', 'jig', 'popper', 'rana'])
const nombreDeId = (id) => id.charAt(0).toUpperCase() + id.slice(1).replace(/_/g, ' ')
const tipoDeId = (id) => (MOSCAS.has(id) ? 'mosca' : SENUELOS.has(id) ? 'senuelo' : 'cebo')

function FormCebo({ inicial, cerrar, guardado }) {
  const nuevo = !inicial
  const [v, setV] = useState({
    id: inicial?.id || '',
    nombre: inicial?.nombre || '',
    tipo: inicial?.tipo || 'senuelo',
    descripcion: inicial?.descripcion || '',
  })
  const [foto, setFoto] = useState({ ...(inicial?.foto || {}) })
  const [estado, setEstado] = useState({ enviando: false, error: '' })
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))
  const guardar = async (e) => {
    e.preventDefault()
    const id = nuevo ? v.id || slug(v.nombre) : inicial.id
    if (nuevo && (FOTOS_CEBOS[id] || IDS_CEBOS_ORIGINALES.includes(id))) return setEstado({ enviando: false, error: `Ya existe «${id}».` })
    if (nuevo && !foto.url) return setEstado({ enviando: false, error: 'Añade una foto: es lo que se muestra en las fichas.' })
    setEstado({ enviando: true, error: '' })
    try {
      await api.guardarCebo({
        id,
        nombre: v.nombre.trim(),
        tipo: v.tipo,
        descripcion: v.descripcion.trim() || null,
        foto: foto.url ? foto : null,
      })
      guardado()
    } catch (err) {
      setEstado({ enviando: false, error: err.message })
    }
  }
  return (
    <Modal titulo={nuevo ? 'Nuevo señuelo o cebo' : `Editar ${inicial.nombre}`} cerrar={cerrar}>
      <form className="form-rejilla" onSubmit={guardar}>
        <Campo etiqueta="Nombre" ayuda={nuevo ? 'La foto aparecerá en las técnicas de pesca que mencionen este nombre.' : undefined}>
          <input value={v.nombre} onChange={set('nombre')} required />
        </Campo>
        <Campo etiqueta="Tipo">
          <select value={v.tipo} onChange={set('tipo')}>
            {Object.entries(TIPOS_CEBO).map(([k, t]) => (
              <option key={k} value={k}>
                {t}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Descripción" ancho>
          <textarea rows={3} value={v.descripcion} onChange={set('descripcion')} placeholder="Cómo es, para qué peces y cómo se usa" />
        </Campo>
        <CamposFoto foto={foto} setFoto={setFoto} />
        <div className="form-pie ancho">
          {estado.error && <p className="acceso-error">{estado.error}</p>}
          <button type="button" className="lp-btn" onClick={cerrar}>
            Cancelar
          </button>
          <button className="lp-btn lp-btn-principal" disabled={estado.enviando}>
            {estado.enviando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function Cebos() {
  const [remotos, setRemotos] = useState(null)
  const [editando, setEditando] = useState(null)
  const [filtro, setFiltro] = useState('')
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let vivo = true
    Promise.all([api.cebosRemotos(), cargarDatosRemotos(true)]).then(
      ([r]) => vivo && setRemotos(new Map(r.map((x) => [x.id, x]))),
      (e) => vivo && setError(e.message),
    )
    return () => {
      vivo = false
    }
  }, [version])
  const cargar = () => setVersion((n) => n + 1)
  const lista = useMemo(() => {
    const ids = new Set([...IDS_CEBOS_ORIGINALES, ...(remotos ? remotos.keys() : [])])
    return [...ids]
      .map((id) => {
        const r = remotos?.get(id)
        return {
          id,
          nombre: r?.nombre || nombreDeId(id),
          tipo: r?.tipo || tipoDeId(id),
          descripcion: r?.descripcion || '',
          foto: r?.foto || ceboOriginal(id) || null,
          estado: !ceboOriginal(id) ? 'nuevo' : r ? 'editado' : 'original',
        }
      })
      .filter((c) => !filtro || c.tipo === filtro)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  }, [remotos, filtro])
  const quitar = async (c) => {
    if (!window.confirm(c.estado === 'nuevo' ? `¿Eliminar «${c.nombre}»?` : `¿Deshacer los cambios de «${c.nombre}»?`)) return
    try {
      await api.borrarCebo(c.id)
      await cargar()
    } catch (e) {
      setError(e.message)
    }
  }
  return (
    <>
      <div className="gestion-cab">
        <h1>Señuelos y cebos</h1>
        <p>Las fotos que acompañan a las técnicas de pesca de cada especie. Cambia una foto o añade señuelos y cebos nuevos.</p>
      </div>
      <div className="gestion-filtros">
        <div className="segmentado">
          {[['', 'Todos'], ...Object.entries(TIPOS_CEBO)].map(([k, t]) => (
            <button key={k} className={filtro === k ? 'on' : ''} onClick={() => setFiltro(k)}>
              {t}
            </button>
          ))}
        </div>
        <button className="lp-btn lp-btn-principal" onClick={() => setEditando('nuevo')}>
          + Nuevo
        </button>
      </div>
      {error && <p className="acceso-error">{error}</p>}
      <div className="gestion-cebos">
        {lista.map((c) => (
          <article key={c.id} className="gc-tarjeta">
            <div className="gc-foto">{c.foto?.url ? <img src={c.foto.url} alt={c.nombre} loading="lazy" /> : <span>Sin foto</span>}</div>
            <div className="gc-cuerpo">
              <b>{c.nombre}</b>
              <small>
                {TIPOS_CEBO[c.tipo]}
                {c.estado !== 'original' && ` · ${c.estado === 'nuevo' ? 'nuevo' : 'editado'}`}
              </small>
              {c.foto?.autor && <small className="tabla-tenue">Foto: {c.foto.autor}</small>}
              <div className="gc-acciones">
                <button className="btn-texto" onClick={() => setEditando(c)}>
                  Editar
                </button>
                {c.estado !== 'original' && (
                  <button className="btn-texto" onClick={() => quitar(c)}>
                    {c.estado === 'nuevo' ? 'Eliminar' : 'Deshacer'}
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
      {editando && (
        <FormCebo
          inicial={editando === 'nuevo' ? null : editando}
          cerrar={() => setEditando(null)}
          guardado={async () => {
            setEditando(null)
            await cargar()
          }}
        />
      )}
    </>
  )
}

// ───────────────────────────────────────────── usuarios
function Usuarios() {
  const { usuario } = useAuth()
  const [lista, setLista] = useState(null)
  const [q, setQ] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    api.usuarios().then(setLista, (e) => setError(e.message))
  }, [])
  const cambiar = async (u, rol) => {
    try {
      await api.cambiarRol(u.id, rol)
      setLista((l) => l.map((x) => (x.id === u.id ? { ...x, rol } : x)))
    } catch (e) {
      setError(e.message)
    }
  }
  const t = norm(q.trim())
  const visibles = (lista || []).filter((u) => !t || norm(`${u.alias || ''} ${u.email || ''}`).includes(t))
  return (
    <>
      <div className="gestion-cab">
        <h1>Usuarios</h1>
        <p>
          Los <b>moderadores</b> revisan aportaciones y editan especies, señuelos y cebos. Los <b>administradores</b> además gestionan los
          usuarios.
        </p>
      </div>
      <div className="gestion-filtros">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por alias o correo…" />
      </div>
      {error && <p className="acceso-error">{error}</p>}
      {!lista && !error && <p className="vacio">Cargando…</p>}
      {lista && (
        <div className="tabla-envoltorio">
          <table className="tabla">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Alta</th>
                <th>Último acceso</th>
                <th>Aportaciones</th>
                <th>Rol</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((u) => (
                <tr key={u.id}>
                  <td>
                    <b>{u.alias || '—'}</b>
                    <br />
                    <small className="tabla-tenue">{u.email}</small>
                  </td>
                  <td>{fecha(u.creado)}</td>
                  <td>{u.ultimo_acceso ? fecha(u.ultimo_acceso) : '—'}</td>
                  <td>{u.aportaciones ?? 0}</td>
                  <td>
                    <select
                      value={u.rol}
                      onChange={(e) => cambiar(u, e.target.value)}
                      disabled={u.id === usuario.id}
                      title={u.id === usuario.id ? 'No puedes cambiar tu propio rol' : undefined}
                    >
                      {Object.entries(ROLES).map(([k, r]) => (
                        <option key={k} value={k}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

export default function Admin() {
  const { admin } = useAuth()
  const secciones = [
    ['aportaciones', 'Aportaciones', IcoAportar],
    ['citas', 'Peces añadidos', IcoGota],
    ['especies', 'Especies', IcoPez],
    ['cebos', 'Señuelos y cebos', IcoMosca],
    ...(admin ? [['usuarios', 'Usuarios', IcoUsuarios]] : []),
  ]
  return (
    <div className="pagina pagina-gestion">
      <Cabecera />
      <div className="gestion">
        <nav className="gestion-menu" aria-label="Gestión">
          <p className="gestion-menu-tit">Gestión</p>
          {secciones.map(([k, t, I]) => (
            <NavLink key={k} to={`/admin/${k}`} className={({ isActive }) => (isActive ? 'on' : '')}>
              <I width={17} height={17} /> {t}
            </NavLink>
          ))}
        </nav>
        <main className="gestion-contenido">
          <Routes>
            <Route index element={<Navigate to="aportaciones" replace />} />
            <Route path="aportaciones" element={<Aportaciones />} />
            <Route path="citas" element={<Citas />} />
            <Route path="especies" element={<Especies />} />
            <Route path="cebos" element={<Cebos />} />
            {admin && <Route path="usuarios" element={<Usuarios />} />}
            <Route path="*" element={<Navigate to="aportaciones" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}
