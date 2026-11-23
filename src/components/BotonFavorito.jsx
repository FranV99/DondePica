import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/sesion.js'
import { IcoEstrella } from './Iconos.jsx'

/**
 * Estrella para guardar una masa de agua, especie o zona en favoritos. Sin sesión, lleva a
 * entrar y después vuelve a lo que se estaba viendo.
 */
export default function BotonFavorito({ tipo, refId, nombre, className = '' }) {
  const { hayCuentas, usuario, esFavorito, alternarFavorito } = useAuth()
  const ir = useNavigate()
  const [error, setError] = useState('')
  if (!hayCuentas) return null
  const activo = usuario && esFavorito(tipo, refId)
  const titulo = !usuario ? 'Entra en tu cuenta para guardar favoritos' : activo ? 'Quitar de favoritos' : 'Guardar en favoritos'
  return (
    <button
      type="button"
      className={`btn-favorito ${activo ? 'on' : ''} ${className}`}
      aria-pressed={!!activo}
      aria-label={titulo}
      title={error || titulo}
      onClick={async (e) => {
        e.stopPropagation()
        if (!usuario) return ir(`/entrar?volver=${encodeURIComponent(`/mapa?${tipo}=${refId}`)}`)
        try {
          setError('')
          await alternarFavorito({ tipo, ref: refId, nombre })
        } catch (err) {
          setError(err.message)
        }
      }}
    >
      <IcoEstrella llena={!!activo} width={18} height={18} />
    </button>
  )
}
