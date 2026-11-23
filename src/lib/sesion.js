// Contexto de la sesión (lo rellena AuthProvider, en auth.jsx)
import { createContext, useContext } from 'react'

export const Contexto = createContext(null)

/** { hayCuentas, usuario, perfil, cargando, staff, admin, favoritos, esFavorito, alternarFavorito, … } */
export const useAuth = () => useContext(Contexto)
