import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/sesion.js'
import { ROLES } from '../lib/api.js'
import { PROYECTO } from '../lib/contribuir.js'
import { inicial } from '../lib/formato.js'
import { IcoAbajo, IcoMapa, Logo } from './Iconos.jsx'

/** Botón de cuenta: «Entrar» o el avatar con su menú (perfil, gestión, salir) */
export function MenuCuenta({ claro = false }) {
  const { hayCuentas, usuario, perfil, staff, salir, cargando } = useAuth()
  const [abierto, setAbierto] = useState(false)
  const caja = useRef(null)
  const loc = useLocation()
  const ir = useNavigate()
  useEffect(() => {
    if (!abierto) return
    const fuera = (e) => !caja.current?.contains(e.target) && setAbierto(false)
    const esc = (e) => e.key === 'Escape' && setAbierto(false)
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', fuera)
      document.removeEventListener('keydown', esc)
    }
  }, [abierto])
  if (!hayCuentas || cargando) return null
  if (!usuario)
    return (
      <Link className={`cuenta-entrar ${claro ? 'claro' : ''}`} to={`/entrar?volver=${encodeURIComponent(loc.pathname + loc.search)}`}>
        Entrar
      </Link>
    )
  return (
    <div className={`cuenta ${claro ? 'claro' : ''}`} ref={caja}>
      <button className="cuenta-boton" onClick={() => setAbierto(!abierto)} aria-expanded={abierto} aria-haspopup="menu" title="Tu cuenta">
        <span className="avatar">{inicial(perfil, usuario)}</span>
        <span className="cuenta-alias">{perfil?.alias || 'Mi cuenta'}</span>
        <IcoAbajo width={14} height={14} />
      </button>
      {abierto && (
        <div className="cuenta-menu" role="menu">
          <div className="cuenta-quien">
            <b>{perfil?.alias}</b>
            <small>{usuario.email}</small>
            {perfil?.rol && perfil.rol !== 'usuario' && <span className="chip-rol">{ROLES[perfil.rol]}</span>}
          </div>
          <Link role="menuitem" to="/perfil" onClick={() => setAbierto(false)}>
            Mi perfil
          </Link>
          <Link role="menuitem" to="/perfil#favoritos" onClick={() => setAbierto(false)}>
            Mis favoritos
          </Link>
          <Link role="menuitem" to="/perfil#aportaciones" onClick={() => setAbierto(false)}>
            Mis aportaciones
          </Link>
          {staff && (
            <Link role="menuitem" to="/admin" onClick={() => setAbierto(false)}>
              Gestión
            </Link>
          )}
          <button
            role="menuitem"
            onClick={async () => {
              setAbierto(false)
              await salir()
              if (loc.pathname.startsWith('/perfil') || loc.pathname.startsWith('/admin')) ir('/')
            }}
          >
            Salir
          </button>
        </div>
      )}
    </div>
  )
}

/** Cabecera de las páginas públicas (portada, acceso, perfil y gestión) */
export default function Cabecera({ enlaces = [] }) {
  return (
    <header className="cabecera">
      <Link to="/" className="cab-marca" aria-label={`${PROYECTO.nombre}: inicio`}>
        <Logo className="cab-logo" />
        <span className="marca-logo">
          Dónde<span>Pica</span>
        </span>
      </Link>
      {enlaces.length > 0 && (
        <nav className="cab-enlaces" aria-label="Secciones">
          {enlaces.map(([href, texto]) => (
            <a key={href} href={href}>
              {texto}
            </a>
          ))}
        </nav>
      )}
      <div className="cab-acciones">
        <Link className="btn-mapa" to="/mapa">
          <IcoMapa width={17} height={17} /> <span>Abrir el mapa</span>
        </Link>
        <MenuCuenta />
      </div>
    </header>
  )
}
