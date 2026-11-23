import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Cabecera from '../components/Cabecera.jsx'
import { api, MODO } from '../lib/api.js'
import { useAuth } from '../lib/sesion.js'

const TITULOS = {
  entrar: ['Entra en tu cuenta', 'Para contribuir al mapa, guardar favoritos y seguir tus aportaciones.'],
  registro: ['Crea tu cuenta', 'Es gratis. El mapa se puede usar sin cuenta; con ella podrás contribuir y guardar tus favoritos.'],
  recuperar: ['¿Has olvidado la contraseña?', 'Escribe tu correo y te enviaremos un enlace para crear una nueva.'],
}

/** Solo se vuelve a rutas internas (evita redirecciones a otras webs) */
const destinoSeguro = (v) => (v && v.startsWith('/') && !v.startsWith('//') ? v : '/mapa')

export function CampoClave({ valor, onChange, nueva = false, etiqueta = 'Contraseña', id = 'clave' }) {
  const [ver, setVer] = useState(false)
  return (
    <label className="campo" htmlFor={id}>
      <span>{etiqueta}</span>
      <span className="campo-clave">
        <input
          id={id}
          type={ver ? 'text' : 'password'}
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={nueva ? 'new-password' : 'current-password'}
          minLength={nueva ? 8 : undefined}
          required
        />
        <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
          {ver ? 'Ocultar' : 'Ver'}
        </button>
      </span>
      {nueva && <small>Al menos 8 caracteres. Mejor si mezclas palabras, números y símbolos.</small>}
    </label>
  )
}

export default function Acceso({ modo }) {
  const { hayCuentas, usuario, cargando } = useAuth()
  const [params] = useSearchParams()
  const volver = destinoSeguro(params.get('volver'))
  const ir = useNavigate()
  const [email, setEmail] = useState('')
  const [clave, setClave] = useState('')
  const [alias, setAlias] = useState('')
  const [acepto, setAcepto] = useState(false)
  const [estado, setEstado] = useState({ enviando: false, error: '', hecho: '' })

  // con la sesión ya iniciada no tiene sentido estar aquí
  useEffect(() => {
    if (!cargando && usuario && modo !== 'recuperar') ir(volver, { replace: true })
  }, [cargando, usuario, modo, volver, ir])

  const enviar = async (e) => {
    e.preventDefault()
    setEstado({ enviando: true, error: '', hecho: '' })
    try {
      if (modo === 'entrar') {
        await api.entrar(email.trim(), clave)
        ir(volver, { replace: true })
      } else if (modo === 'registro') {
        const { confirmar } = await api.registrar(email.trim(), clave, alias.trim())
        if (confirmar)
          setEstado({
            enviando: false,
            error: '',
            hecho: `Te hemos enviado un correo a ${email.trim()}. Abre el enlace para confirmar tu cuenta y después entra.`,
          })
        else ir(volver, { replace: true })
        return
      } else {
        await api.recuperar(email.trim())
        setEstado({
          enviando: false,
          error: '',
          hecho: `Si hay una cuenta con ${email.trim()}, te llegará un correo con un enlace para cambiar la contraseña.`,
        })
        return
      }
    } catch (err) {
      setEstado({ enviando: false, error: err.message, hecho: '' })
      return
    }
    setEstado({ enviando: false, error: '', hecho: '' })
  }

  const conVolver = (ruta) => (params.get('volver') ? `${ruta}?volver=${encodeURIComponent(volver)}` : ruta)
  const [titulo, subtitulo] = TITULOS[modo]

  return (
    <div className="pagina pagina-acceso">
      <Cabecera />
      <main className="acceso">
        <div className="acceso-tarjeta">
          {!hayCuentas ? (
            <>
              <h1>Las cuentas no están activadas</h1>
              <p className="acceso-sub">
                Esta instalación de DóndePica no tiene configurado el servidor de cuentas. El mapa funciona igual: puedes usarlo sin
                registrarte.
              </p>
              <Link className="lp-btn lp-btn-principal" to="/mapa">
                Abrir el mapa
              </Link>
            </>
          ) : (
            <>
              {modo !== 'recuperar' && (
                <div className="acceso-pestanas" role="tablist">
                  <Link
                    role="tab"
                    aria-selected={modo === 'entrar'}
                    className={modo === 'entrar' ? 'on' : ''}
                    to={conVolver('/entrar')}
                    replace
                  >
                    Entrar
                  </Link>
                  <Link
                    role="tab"
                    aria-selected={modo === 'registro'}
                    className={modo === 'registro' ? 'on' : ''}
                    to={conVolver('/registro')}
                    replace
                  >
                    Crear cuenta
                  </Link>
                </div>
              )}
              <h1>{titulo}</h1>
              <p className="acceso-sub">{subtitulo}</p>
              {MODO === 'demo' && (
                <p className="acceso-demo">
                  <b>Modo de prueba:</b> las cuentas se guardan solo en este navegador. La primera que crees será administradora.
                </p>
              )}

              {estado.hecho ? (
                <div className="acceso-hecho" role="status">
                  <p>{estado.hecho}</p>
                  <Link to={conVolver('/entrar')}>Volver a entrar</Link>
                </div>
              ) : (
                <form onSubmit={enviar} className="acceso-form">
                  {modo === 'registro' && (
                    <label className="campo" htmlFor="alias">
                      <span>Alias</span>
                      <input
                        id="alias"
                        value={alias}
                        onChange={(e) => setAlias(e.target.value)}
                        placeholder="Como quieres aparecer en los créditos"
                        minLength={2}
                        maxLength={40}
                        required
                        autoComplete="nickname"
                      />
                    </label>
                  )}
                  <label className="campo" htmlFor="email">
                    <span>Correo electrónico</span>
                    <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
                  </label>
                  {modo !== 'recuperar' && <CampoClave valor={clave} onChange={setClave} nueva={modo === 'registro'} />}
                  {modo === 'entrar' && (
                    <Link className="acceso-olvido" to={conVolver('/recuperar')}>
                      ¿Has olvidado la contraseña?
                    </Link>
                  )}
                  {modo === 'registro' && (
                    <label className="acceso-acepto">
                      <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} required />
                      <span>
                        Acepto que DóndePica guarde mi correo y mi alias para gestionar la cuenta. Las aportaciones que envíe se publicarán
                        con mi alias y con licencia libre (CC BY 4.0).
                      </span>
                    </label>
                  )}
                  {estado.error && (
                    <p className="acceso-error" role="alert">
                      {estado.error}
                    </p>
                  )}
                  <button className="lp-btn lp-btn-principal acceso-enviar" disabled={estado.enviando}>
                    {estado.enviando
                      ? 'Un momento…'
                      : modo === 'entrar'
                        ? 'Entrar'
                        : modo === 'registro'
                          ? 'Crear cuenta'
                          : 'Enviar enlace'}
                  </button>
                  {modo === 'recuperar' && (
                    <Link className="acceso-olvido" to={conVolver('/entrar')}>
                      ← Volver a entrar
                    </Link>
                  )}
                </form>
              )}
              <p className="acceso-pie">
                ¿Solo quieres mirar? <Link to="/mapa">Abre el mapa sin cuenta</Link>.
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  )
}
