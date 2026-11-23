// Sesión del usuario disponible en toda la aplicación: useAuth() → { usuario, perfil, cargando, … }
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Contexto } from './sesion.js'
import { api, esAdmin, esStaff, HAY_CUENTAS } from './api.js'

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const [cargando, setCargando] = useState(HAY_CUENTAS)
  const [favoritos, setFavoritos] = useState([])

  const cargarPerfil = useCallback(async (u) => {
    if (!u) {
      setPerfil(null)
      setFavoritos([])
      return
    }
    try {
      const [p, f] = await Promise.all([api.perfil(), api.favoritos().catch(() => [])])
      setPerfil(p)
      setFavoritos(f)
    } catch {
      setPerfil(null)
    }
  }, [])

  useEffect(() => {
    if (!HAY_CUENTAS) return
    let vivo = true
    api.sesion().then(async (u) => {
      if (!vivo) return
      setUsuario(u)
      await cargarPerfil(u)
      if (vivo) setCargando(false)
    })
    const quitar = api.alCambiar((u) => {
      setUsuario(u)
      // fuera del callback de Supabase, que no admite llamadas que esperen dentro
      setTimeout(() => cargarPerfil(u), 0)
    })
    return () => {
      vivo = false
      quitar()
    }
  }, [cargarPerfil])

  const esFavorito = useCallback((tipo, ref) => favoritos.some((f) => f.tipo === tipo && f.ref === ref), [favoritos])
  const alternarFavorito = useCallback(
    async (fav) => {
      const activo = esFavorito(fav.tipo, fav.ref)
      // cambio inmediato en pantalla; si falla se deshace
      setFavoritos((l) =>
        activo ? l.filter((f) => !(f.tipo === fav.tipo && f.ref === fav.ref)) : [{ ...fav, creado: new Date().toISOString() }, ...l],
      )
      try {
        await api.alternarFavorito(fav, activo)
      } catch (e) {
        setFavoritos(await api.favoritos().catch(() => []))
        throw e
      }
    },
    [esFavorito],
  )

  const valor = useMemo(
    () => ({
      hayCuentas: HAY_CUENTAS,
      usuario,
      perfil,
      cargando,
      staff: esStaff(perfil),
      admin: esAdmin(perfil),
      favoritos,
      esFavorito,
      alternarFavorito,
      recargarPerfil: () => cargarPerfil(usuario),
      setPerfil,
      salir: () => api.salir(),
    }),
    [usuario, perfil, cargando, favoritos, esFavorito, alternarFavorito, cargarPerfil],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}
