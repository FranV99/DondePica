import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Cabecera from '../components/Cabecera.jsx'
import { api } from '../lib/api.js'
import { useAuth } from '../lib/sesion.js'
import { CampoClave } from './Acceso.jsx'

/** Página a la que lleva el enlace del correo de «He olvidado la contraseña» */
export default function NuevaClave() {
  const { usuario, cargando } = useAuth()
  const [clave, setClave] = useState('')
  const [repite, setRepite] = useState('')
  const [estado, setEstado] = useState({ enviando: false, error: '' })
  const ir = useNavigate()

  const enviar = async (e) => {
    e.preventDefault()
    if (clave !== repite) return setEstado({ enviando: false, error: 'Las dos contraseñas no coinciden.' })
    setEstado({ enviando: true, error: '' })
    try {
      await api.nuevaClave(clave)
      ir('/perfil?clave=ok', { replace: true })
    } catch (err) {
      setEstado({ enviando: false, error: err.message })
    }
  }

  return (
    <div className="pagina pagina-acceso">
      <Cabecera />
      <main className="acceso">
        <div className="acceso-tarjeta">
          <h1>Nueva contraseña</h1>
          {cargando ? (
            <p className="acceso-sub">Comprobando el enlace…</p>
          ) : !usuario ? (
            <>
              <p className="acceso-sub">El enlace no es válido o ha caducado. Pide otro y ábrelo en este mismo navegador.</p>
              <Link className="lp-btn lp-btn-principal" to="/recuperar">
                Pedir otro enlace
              </Link>
            </>
          ) : (
            <form onSubmit={enviar} className="acceso-form">
              <p className="acceso-sub">Escribe la contraseña nueva para {usuario.email}.</p>
              <CampoClave valor={clave} onChange={setClave} nueva etiqueta="Contraseña nueva" />
              <CampoClave valor={repite} onChange={setRepite} nueva etiqueta="Repítela" id="clave2" />
              {estado.error && (
                <p className="acceso-error" role="alert">
                  {estado.error}
                </p>
              )}
              <button className="lp-btn lp-btn-principal acceso-enviar" disabled={estado.enviando}>
                {estado.enviando ? 'Guardando…' : 'Guardar contraseña'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}
