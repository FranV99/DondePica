import { useEffect, useMemo, useRef, useState } from 'react'
import {
  IcoAportar,
  IcoCamara,
  IcoCerrar,
  IcoCompartir,
  IcoCopiar,
  IcoCorreo,
  IcoDescargar,
  IcoDocumento,
  IcoGithub,
  IcoGota,
  IcoIdea,
  IcoMosca,
  IcoPez,
  IcoSubirFoto,
} from './Iconos.jsx'
import { copiarFoto, descargarFoto, prepararFoto, puedeCompartirFoto, slug, tamano } from '../lib/foto.js'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/sesion.js'
import { api } from '../lib/api.js'

const ICONOS = { pez: IcoPez, gota: IcoGota, mosca: IcoMosca, documento: IcoDocumento, camara: IcoCamara, idea: IcoIdea }
const Medallon = ({ icono }) => {
  const I = ICONOS[icono] || IcoIdea
  return (
    <span className="medallon" aria-hidden>
      <I />
    </span>
  )
}
import { LICENCIA_FOTOS, PROYECTO, TIPOS_APORTE, cuerpoAporte, tipoAporte, tituloAporte, urlCorreo, urlIssue } from '../lib/contribuir.js'

const ETIQUETA = { masa: 'Masa de agua o zona', especie: 'Especie', fecha: 'Fecha (aprox.)', lugar: 'Lugar', ccaa: 'Comunidad autónoma' }
const EJEMPLO = {
  masa: 'Río Tormes, coto de…',
  especie: 'Barbo, black-bass…',
  fecha: 'Primavera 2026',
  lugar: 'Municipio o coordenadas',
  ccaa: 'Cataluña, Aragón…',
}

/**
 * Formulario para contribuir. `inicial` = { tipo, masa, especie, contexto } para abrirlo ya
 * rellenado desde la ficha de una especie o el panel de una masa de agua.
 */
/** Zona para elegir, arrastrar o pegar una foto, con vista previa */
function CampoFoto({ foto, procesando, error, obligatoria, onArchivo, quitar }) {
  const [encima, setEncima] = useState(false)
  const input = useRef(null)
  const soltar = (e) => {
    e.preventDefault()
    setEncima(false)
    const f = [...(e.dataTransfer?.files || [])].find((x) => x.type.startsWith('image/'))
    if (f) onArchivo(f)
  }
  return (
    <div className="contrib-campo ancho">
      <span>Foto {obligatoria ? <em>(obligatoria)</em> : <em className="opcional">(opcional)</em>}</span>
      {foto ? (
        <div className="cf-previa">
          <img src={foto.url} alt="Foto que vas a enviar" />
          <div className="cf-datos">
            <b>{foto.nombre}</b>
            <small>
              {foto.ancho}×{foto.alto} px · {tamano(foto.jpeg.size)}
            </small>
            <small className="cf-privado">✓ Sin ubicación GPS ni datos de la cámara</small>
            <div className="cf-botones">
              <button type="button" className="btn-texto" onClick={() => input.current?.click()}>
                Cambiar
              </button>
              <button type="button" className="btn-texto" onClick={quitar}>
                Quitar
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={`cf-zona ${encima ? 'encima' : ''}`}
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setEncima(true)
          }}
          onDragLeave={() => setEncima(false)}
          onDrop={soltar}
          disabled={procesando}
        >
          <IcoSubirFoto width={30} height={30} />
          <b>{procesando ? 'Preparando la foto…' : 'Elige una foto o arrástrala aquí'}</b>
          <small>También puedes pegarla con Ctrl+V. JPG, PNG o HEIC del móvil, hasta 25 MB.</small>
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onArchivo(f)
          e.target.value = ''
        }}
      />
      {error && <p className="cf-error">{error}</p>}
    </div>
  )
}

export default function Contribuir({ cerrar, inicial = {} }) {
  const [tipo, setTipo] = useState(inicial.tipo || null)
  const [datos, setDatos] = useState({
    masa: inicial.masa || '',
    especie: inicial.especie || '',
    ccaa: inicial.ccaa || '',
    contexto: inicial.contexto || '',
  })
  const [copiado, setCopiado] = useState(false)
  const t = tipo && tipoAporte(tipo)
  // con cuentas activadas, las aportaciones se envían a la base de datos con la sesión del usuario
  const { hayCuentas, usuario, perfil } = useAuth()
  const loc = useLocation()
  const volverAqui = encodeURIComponent(loc.pathname + loc.search)
  const [envio, setEnvio] = useState({ enviando: false, error: '', hecho: null })
  const set = (k) => (e) => setDatos((d) => ({ ...d, [k]: e.target.value }))

  // foto adjunta (se prepara en el navegador: tamaño razonable y sin metadatos)
  const [foto, setFoto] = useState(null)
  const [procesando, setProcesando] = useState(false)
  const [errorFoto, setErrorFoto] = useState('')
  const [cede, setCede] = useState(false)
  const [aviso, setAviso] = useState(null) // qué hacer después de enviar
  const conFoto = !!t?.foto
  const fotoObligatoria = t?.foto === 'obligatoria'
  const elegirFoto = async (archivo) => {
    setErrorFoto('')
    setProcesando(true)
    try {
      const base = ['dondepica', slug(datos.especie), slug(datos.masa)].filter(Boolean).join('-')
      const f = await prepararFoto(archivo, base)
      setFoto((vieja) => {
        if (vieja) URL.revokeObjectURL(vieja.url)
        return f
      })
    } catch (e) {
      setErrorFoto(e.message)
    } finally {
      setProcesando(false)
    }
  }
  const quitarFoto = () => {
    if (foto) URL.revokeObjectURL(foto.url)
    setFoto(null)
    setCede(false)
  }
  // al cerrar el formulario se libera la vista previa
  const fotoRef = useRef(null)
  useEffect(() => {
    fotoRef.current = foto
  }, [foto])
  useEffect(() => () => fotoRef.current && URL.revokeObjectURL(fotoRef.current.url), [])
  // pegar una imagen con Ctrl+V en cualquier parte del formulario
  const pegar = (e) => {
    if (!conFoto) return
    const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'))
    if (f) {
      e.preventDefault()
      elegirFoto(f)
    }
  }

  const datosEnvio = useMemo(
    () => ({
      ...datos,
      autor: datos.autor?.trim() || perfil?.alias || '',
      foto: foto ? { nombre: foto.nombre, ancho: foto.ancho, alto: foto.alto } : null,
    }),
    [datos, foto, perfil],
  )
  const hayTexto = !!datos.descripcion?.trim()
  const falta = !t
    ? null
    : fotoObligatoria && !foto
      ? 'Añade la foto para poder enviarla.'
      : !hayTexto && !(fotoObligatoria && foto && datos.especie?.trim())
        ? fotoObligatoria
          ? 'Indica al menos la especie o escribe unas líneas.'
          : 'Escribe tu aportación para poder enviarla.'
        : foto && !cede
          ? 'Marca la casilla de la licencia para enviar la foto.'
          : null
  const listo = !!t && !falta && !procesando
  const campoFoto = (
    <CampoFoto
      foto={foto}
      procesando={procesando}
      error={errorFoto}
      obligatoria={fotoObligatoria}
      onArchivo={elegirFoto}
      quitar={quitarFoto}
    />
  )
  const texto = useMemo(() => (t ? `${tituloAporte(tipo, datosEnvio)}\n\n${cuerpoAporte(tipo, datosEnvio)}` : ''), [t, tipo, datosEnvio])

  // GitHub no deja adjuntar archivos desde un enlace: se copia la foto y se pega en el issue
  const enviarGithub = async (e) => {
    if (!listo) return e.preventDefault()
    if (!foto) return setAviso(null) // sin foto, el enlace se abre solo
    e.preventDefault()
    const copiada = await copiarFoto(foto)
    if (!copiada) descargarFoto(foto)
    window.open(urlIssue(tipo, datosEnvio), '_blank', 'noopener')
    setAviso(copiada ? 'github' : 'github-descargada')
  }
  // por correo: en el móvil, menú de compartir con la foto adjunta; si no, se descarga para adjuntarla
  const enviarCorreo = async (e) => {
    if (!listo) return e.preventDefault()
    if (!foto) return
    e.preventDefault()
    if (puedeCompartirFoto(foto)) {
      try {
        await navigator.share({
          files: [foto.archivo],
          title: tituloAporte(tipo, datosEnvio),
          text: `${texto}\n\nEnviar a: ${PROYECTO.correo}`,
        })
        setAviso('compartida')
        return
      } catch (err) {
        if (err?.name === 'AbortError') return
      }
    }
    descargarFoto(foto)
    window.location.href = urlCorreo(tipo, datosEnvio)
    setAviso('correo')
  }

  // Escape cierra solo este formulario (no la ficha que pueda haber debajo)
  useEffect(() => {
    const onKey = (ev) => {
      if (ev.key !== 'Escape') return
      ev.stopImmediatePropagation()
      cerrar()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [cerrar])

  const enviarCuenta = async () => {
    if (!listo) return
    setEnvio({ enviando: true, error: '', hecho: null })
    try {
      const { foto: _f, medio: _m, ...resto } = datosEnvio
      const titulo = tituloAporte(tipo, datosEnvio).replace(/^\[[^\]]+\]\s*/, '')
      const fila = await api.enviarAportacion({ tipo, titulo, datos: resto, foto: foto?.jpeg || null })
      setEnvio({ enviando: false, error: '', hecho: fila })
    } catch (e) {
      setEnvio({ enviando: false, error: e.message, hecho: null })
    }
  }
  const otra = () => {
    quitarFoto()
    setDatos((d) => ({ masa: d.masa, especie: '', ccaa: d.ccaa, contexto: d.contexto }))
    setEnvio({ enviando: false, error: '', hecho: null })
    setTipo(null)
  }

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      setCopiado(false)
    }
  }

  return (
    <div className="modal-fondo" onClick={cerrar}>
      <div className="modal modal-contribuir" onClick={(e) => e.stopPropagation()} onPaste={pegar}>
        <div className="modal-barra">
          <span className="pi-tab">CONTRIBUIR</span>
          <button onClick={cerrar} aria-label="Cerrar">
            <IcoCerrar />
          </button>
        </div>
        <div className="contrib-cuerpo">
          {hayCuentas && !usuario ? (
            <div className="contrib-cuenta">
              <div className="contrib-intro">
                <h2>Este mapa lo hacemos entre todos</h2>
                <p>
                  Para enviar capturas, peces que faltan o trucos de pesca necesitas una cuenta. Es gratis, tarda un minuto y así tus
                  aportaciones aparecen con tu alias y puedes seguir su revisión.
                </p>
              </div>
              <div className="contrib-cuenta-botones">
                <Link className="lp-btn lp-btn-principal" to={`/registro?volver=${volverAqui}`}>
                  Crear cuenta gratis
                </Link>
                <Link className="lp-btn" to={`/entrar?volver=${volverAqui}`}>
                  Ya tengo cuenta
                </Link>
              </div>
              <p className="contrib-codigo">
                ¿Sabes programar? También puedes contribuir con código en{' '}
                <a href={PROYECTO.repo} target="_blank" rel="noreferrer">
                  GitHub
                </a>
                .
              </p>
            </div>
          ) : envio.hecho ? (
            <div className="contrib-hecho" role="status">
              <span className="medallon grande" aria-hidden>
                <IcoPez />
              </span>
              <h2>¡Gracias{perfil?.alias ? `, ${perfil.alias}` : ''}!</h2>
              <p>
                Hemos recibido tu aportación{envio.hecho.foto_path ? ' con la foto' : ''}. La revisaremos pronto y, cuando esté aprobada,
                aparecerá en el mapa con tu alias. Puedes seguir su estado en tu perfil.
              </p>
              <div className="contrib-cuenta-botones">
                <Link className="lp-btn lp-btn-principal" to="/perfil#aportaciones">
                  Ver mis aportaciones
                </Link>
                <button className="lp-btn" onClick={otra}>
                  Enviar otra
                </button>
              </div>
            </div>
          ) : !t ? (
            <>
              <div className="contrib-intro">
                <h2>Este mapa lo hacemos entre todos</h2>
                <p>
                  {PROYECTO.nombre} es un proyecto <b>abierto</b>: el código y los datos son libres y cualquiera puede mejorarlos. ¿Has
                  pescado un pez que no aparece? ¿Conoces un truco que funciona? Cuéntanoslo.
                </p>
              </div>
              <div className="contrib-tipos">
                {TIPOS_APORTE.map((x) => (
                  <button key={x.id} className="contrib-tipo" onClick={() => setTipo(x.id)}>
                    <Medallon icono={x.icono} />
                    <b>{x.titulo}</b>
                    <small>{x.desc}</small>
                  </button>
                ))}
              </div>
              <div className="contrib-pasos">
                <div>
                  <i>1</i>
                  <span>
                    <b>Elige qué quieres aportar</b> y rellena el formulario.
                  </span>
                </div>
                <div>
                  <i>2</i>
                  <span>
                    <b>Envíalo</b> como issue de GitHub o, si no usas GitHub, por correo.
                  </span>
                </div>
                <div>
                  <i>3</i>
                  <span>
                    <b>Lo revisamos</b> y aparece en el mapa con tu nombre en los créditos.
                  </span>
                </div>
              </div>
              <p className="contrib-codigo">
                ¿Sabes programar? El código está en{' '}
                <a href={PROYECTO.repo} target="_blank" rel="noreferrer">
                  GitHub
                </a>{' '}
                ({PROYECTO.licenciaCodigo}). Los datos se publican con licencia {PROYECTO.licenciaDatos}.
              </p>
            </>
          ) : (
            <>
              <button
                className="btn-texto contrib-volver"
                onClick={() => {
                  setTipo(null)
                  setAviso(null)
                }}
              >
                ← Elegir otro tipo
              </button>
              <h2 className="contrib-tit">
                <Medallon icono={t.icono} />
                {t.titulo}
              </h2>
              <p className="contrib-ayuda">{t.ayuda}</p>
              <div className="contrib-form">
                <label className="contrib-campo ancho">
                  <span>Título breve</span>
                  <input value={datos.titulo || ''} onChange={set('titulo')} placeholder={t.titulo} />
                </label>
                {t.campos.map((c) => (
                  <label key={c} className="contrib-campo">
                    <span>{ETIQUETA[c]}</span>
                    <input value={datos[c] || ''} onChange={set(c)} placeholder={EJEMPLO[c]} />
                  </label>
                ))}
                {/* en «Comparte tu captura» y «Una foto libre» la foto va primero: es lo principal */}
                {fotoObligatoria && campoFoto}
                <label className="contrib-campo ancho">
                  <span>Cuéntanos {fotoObligatoria ? <em className="opcional">(opcional)</em> : <em>(obligatorio)</em>}</span>
                  <textarea
                    rows={fotoObligatoria ? 3 : 5}
                    value={datos.descripcion || ''}
                    onChange={set('descripcion')}
                    placeholder={tipo === 'captura' ? 'Cebo o señuelo, tamaño, si lo devolviste al agua…' : 'Escribe aquí tu aportación…'}
                  />
                </label>
                {conFoto && !fotoObligatoria && campoFoto}
                <label className="contrib-campo ancho">
                  <span>{foto ? 'Enlace o fuente (opcional)' : 'Fuente, foto o enlace (opcional)'}</span>
                  <input value={datos.fuente || ''} onChange={set('fuente')} placeholder="https://…" />
                </label>
                <label className="contrib-campo ancho">
                  <span>
                    {foto
                      ? 'Tu nombre o alias: aparecerá como autor de la foto (opcional)'
                      : 'Tu nombre o alias para los créditos (opcional)'}
                  </span>
                  <input value={datos.autor || ''} onChange={set('autor')} placeholder="@tu_alias" />
                </label>
                {foto && (
                  <label className="cf-cede ancho">
                    <input type="checkbox" checked={cede} onChange={(e) => setCede(e.target.checked)} />
                    <span>
                      La foto es mía y acepto que {PROYECTO.nombre} la publique con licencia{' '}
                      <a href="https://creativecommons.org/licenses/by/4.0/deed.es" target="_blank" rel="noreferrer">
                        {LICENCIA_FOTOS}
                      </a>{' '}
                      (cualquiera puede usarla citando al autor). Si salen personas, tienen su permiso.
                    </span>
                  </label>
                )}
              </div>
              {hayCuentas ? (
                <div className="contrib-acciones">
                  <button
                    className={`btn-amarillo ${listo ? '' : 'desactivado'}`}
                    onClick={enviarCuenta}
                    disabled={!listo || envio.enviando}
                  >
                    <IcoAportar /> {envio.enviando ? (foto ? 'Subiendo la foto…' : 'Enviando…') : 'Enviar aportación'}
                  </button>
                </div>
              ) : (
                <div className="contrib-acciones">
                  <a
                    className={`btn-amarillo ${listo ? '' : 'desactivado'}`}
                    href={listo ? urlIssue(tipo, datosEnvio) : undefined}
                    target="_blank"
                    rel="noreferrer"
                    aria-disabled={!listo}
                    onClick={enviarGithub}
                  >
                    <IcoGithub /> {foto ? 'Copiar foto y abrir GitHub' : 'Abrir issue en GitHub'}
                  </a>
                  <a
                    className={`btn-borde ${listo ? '' : 'desactivado'}`}
                    href={listo ? urlCorreo(tipo, datosEnvio) : undefined}
                    aria-disabled={!listo}
                    onClick={enviarCorreo}
                  >
                    {foto && puedeCompartirFoto(foto) ? <IcoCompartir /> : <IcoCorreo />}{' '}
                    {foto && puedeCompartirFoto(foto) ? 'Compartir por correo…' : 'Enviar por correo'}
                  </a>
                  <button className={`btn-borde ${listo ? '' : 'desactivado'}`} onClick={listo ? copiar : undefined} disabled={!listo}>
                    <IcoCopiar /> {copiado ? '¡Copiado!' : 'Copiar texto'}
                  </button>
                  {foto && (
                    <button className="btn-borde" onClick={() => descargarFoto(foto)}>
                      <IcoDescargar /> Descargar foto
                    </button>
                  )}
                </div>
              )}
              {envio.error && <p className="contrib-falta">{envio.error}</p>}
              {falta && <p className="contrib-falta">{falta}</p>}
              {aviso === 'github' && (
                <div className="cf-aviso">
                  <b>Último paso: pega la foto en GitHub.</b> Ya la hemos copiado. En la pestaña que se ha abierto, haz clic en el cuadro de
                  la descripción, donde pone «Pega aquí la foto», y pulsa <kbd>Ctrl</kbd>+<kbd>V</kbd> (<kbd>⌘</kbd>+<kbd>V</kbd> en Mac).
                  Cuando termine de subir, pulsa «Submit new issue».
                </div>
              )}
              {aviso === 'github-descargada' && (
                <div className="cf-aviso">
                  <b>Último paso: añade la foto en GitHub.</b> Tu navegador no deja copiarla, así que la hemos descargado ({foto?.nombre}).
                  Arrástrala al cuadro de la descripción del issue y, cuando termine de subir, pulsa «Submit new issue».
                </div>
              )}
              {aviso === 'correo' && (
                <div className="cf-aviso">
                  <b>Último paso: adjunta la foto al correo.</b> La hemos descargado ({foto?.nombre}); arrástrala al mensaje que se ha
                  abierto o usa el clip de adjuntar.
                </div>
              )}
              {aviso === 'compartida' && (
                <div className="cf-aviso">
                  <b>¡Gracias!</b> Si la has compartido por correo, comprueba que va dirigida a {PROYECTO.correo}.
                </div>
              )}
              {hayCuentas ? (
                <p className="contrib-nota">
                  Se envía con tu cuenta ({perfil?.alias || usuario?.email}). La revisamos antes de publicarla y podrás seguir su estado en
                  tu perfil.{conFoto && ' Las fotos se publican con tu alias como autor.'}
                </p>
              ) : (
                <p className="contrib-nota">
                  No hace falta saber programar. Con GitHub se abre un issue ya rellenado (necesitas una cuenta gratuita); si no, envíalo
                  por correo o copia el texto.
                  {conFoto && ' Revisamos cada foto antes de publicarla en la web, con tu nombre en los créditos.'}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
