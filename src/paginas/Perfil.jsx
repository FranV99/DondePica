import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import Cabecera from '../components/Cabecera.jsx'
import { api, ESTADOS_APORTE, ROLES } from '../lib/api.js'
import { useAuth } from '../lib/sesion.js'
import { tipoAporte } from '../lib/contribuir.js'
import { CampoClave } from './Acceso.jsx'
import { enlaceFavorito, fecha, inicial } from '../lib/formato.js'

const TIPOS_FAV = { masa: 'Aguas', especie: 'Especies', zona: 'Zonas de pesca' }

function Datos() {
  const { usuario, perfil, setPerfil } = useAuth()
  const [alias, setAlias] = useState(perfil?.alias || '')
  const [nombre, setNombre] = useState(perfil?.nombre || '')
  const [estado, setEstado] = useState({ enviando: false, error: '', ok: false })
  const cambiado = alias.trim() !== (perfil?.alias || '') || nombre.trim() !== (perfil?.nombre || '')
  const guardar = async (e) => {
    e.preventDefault()
    setEstado({ enviando: true, error: '', ok: false })
    try {
      const p = await api.actualizarPerfil({ alias: alias.trim(), nombre: nombre.trim() })
      setPerfil((v) => ({ ...v, ...p }))
      setEstado({ enviando: false, error: '', ok: true })
    } catch (err) {
      setEstado({ enviando: false, error: err.message, ok: false })
    }
  }
  return (
    <section className="tarjeta-pagina">
      <h2>Tus datos</h2>
      <form className="form-rejilla" onSubmit={guardar}>
        <label className="campo">
          <span>Alias (aparece en los créditos)</span>
          <input value={alias} onChange={(e) => setAlias(e.target.value)} minLength={2} maxLength={40} required />
        </label>
        <label className="campo">
          <span>Nombre (opcional, no se publica)</span>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} />
        </label>
        <label className="campo">
          <span>Correo</span>
          <input value={usuario?.email || ''} disabled />
        </label>
        <div className="campo">
          <span>Cuenta</span>
          <p className="campo-texto">
            {ROLES[perfil?.rol] || 'Usuario'} · desde {fecha(perfil?.creado)}
          </p>
        </div>
        <div className="form-pie">
          {estado.error && <p className="acceso-error">{estado.error}</p>}
          {estado.ok && !cambiado && <p className="aviso-ok">Guardado.</p>}
          <button className="lp-btn lp-btn-principal" disabled={!cambiado || estado.enviando}>
            {estado.enviando ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </section>
  )
}

function Clave() {
  const [clave, setClave] = useState('')
  const [estado, setEstado] = useState({ enviando: false, error: '', ok: false })
  const enviar = async (e) => {
    e.preventDefault()
    setEstado({ enviando: true, error: '', ok: false })
    try {
      await api.nuevaClave(clave)
      setClave('')
      setEstado({ enviando: false, error: '', ok: true })
    } catch (err) {
      setEstado({ enviando: false, error: err.message, ok: false })
    }
  }
  return (
    <section className="tarjeta-pagina">
      <h2>Contraseña</h2>
      <form className="form-linea" onSubmit={enviar}>
        <CampoClave valor={clave} onChange={setClave} nueva etiqueta="Contraseña nueva" id="clave-nueva" />
        <button className="lp-btn" disabled={estado.enviando || clave.length < 8}>
          {estado.enviando ? 'Cambiando…' : 'Cambiar contraseña'}
        </button>
      </form>
      {estado.error && <p className="acceso-error">{estado.error}</p>}
      {estado.ok && <p className="aviso-ok">Contraseña cambiada.</p>}
    </section>
  )
}

function Favoritos() {
  const { favoritos, alternarFavorito } = useAuth()
  const grupos = Object.entries(TIPOS_FAV)
    .map(([t, nombre]) => [t, nombre, favoritos.filter((f) => f.tipo === t)])
    .filter(([, , l]) => l.length)
  return (
    <section className="tarjeta-pagina" id="favoritos">
      <h2>Tus favoritos</h2>
      {grupos.length === 0 ? (
        <p className="vacio">
          Todavía no tienes favoritos. En el <Link to="/mapa">mapa</Link>, pulsa la estrella de un río, un embalse o una especie para
          guardarlo aquí.
        </p>
      ) : (
        grupos.map(([t, nombre, lista]) => (
          <div key={t} className="fav-grupo">
            <h3>{nombre}</h3>
            <ul className="fav-lista">
              {lista.map((f) => (
                <li key={f.ref}>
                  <Link to={enlaceFavorito(f)}>{f.nombre || f.ref}</Link>
                  <button onClick={() => alternarFavorito(f)} aria-label={`Quitar ${f.nombre} de favoritos`} title="Quitar de favoritos">
                    ★
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  )
}

export function ChipEstado({ estado }) {
  return <span className={`chip-estado ${estado}`}>{ESTADOS_APORTE[estado] || estado}</span>
}

function Aportaciones() {
  const [lista, setLista] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api.misAportaciones().then(setLista, (e) => setError(e.message))
  }, [])
  return (
    <section className="tarjeta-pagina" id="aportaciones">
      <h2>Tus aportaciones</h2>
      {error && <p className="acceso-error">{error}</p>}
      {!lista && !error && <p className="vacio">Cargando…</p>}
      {lista?.length === 0 && (
        <p className="vacio">
          Aún no has enviado ninguna. Desde el <Link to="/mapa">mapa</Link>, pulsa <b>Contribuir</b> o <b>Comparte tu captura</b>.
        </p>
      )}
      {lista?.length > 0 && (
        <ul className="aporte-lista">
          {lista.map((a) => (
            <li key={a.id}>
              {a.foto_path ? (
                <img src={api.urlFoto(a.foto_path)} alt="" loading="lazy" />
              ) : (
                <span className="aporte-sin-foto" aria-hidden />
              )}
              <div>
                <b>{a.titulo || tipoAporte(a.tipo).titulo}</b>
                <small>
                  {tipoAporte(a.tipo).titulo} · {fecha(a.creado)}
                </small>
                {a.nota_revision && <p className="aporte-nota">Revisión: {a.nota_revision}</p>}
              </div>
              <ChipEstado estado={a.estado} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function Perfil() {
  const { usuario, perfil } = useAuth()
  const [params] = useSearchParams()
  const { hash } = useLocation()
  // los enlaces del menú (#favoritos, #aportaciones) bajan a su sección
  useEffect(() => {
    if (!hash) return
    const t = setTimeout(() => document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150)
    return () => clearTimeout(t)
  }, [hash])
  return (
    <div className="pagina pagina-perfil">
      <Cabecera />
      <main className="contenido-pagina">
        <div className="perfil-cab">
          <span className="avatar grande">{inicial(perfil, usuario)}</span>
          <div>
            <h1>Hola, {perfil?.alias || 'pescador'}</h1>
            <p>Gracias por formar parte de DóndePica.</p>
          </div>
        </div>
        {params.get('clave') === 'ok' && <p className="aviso-ok banda">Contraseña cambiada correctamente.</p>}
        <div className="perfil-rejilla">
          <div>
            <Favoritos />
            <Aportaciones />
          </div>
          <div>
            <Datos key={perfil?.id} />
            <Clave />
          </div>
        </div>
      </main>
    </div>
  )
}
