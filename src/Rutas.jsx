import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider } from './lib/auth.jsx'
import { useAuth } from './lib/sesion.js'
import Landing from './paginas/Landing.jsx'
import Acceso from './paginas/Acceso.jsx'
import Cargando from './paginas/Cargando.jsx'

// el visor y la gestión son pesados: se cargan solo al entrar en ellos
const App = lazy(() => import('./App.jsx'))
const Perfil = lazy(() => import('./paginas/Perfil.jsx'))
const Admin = lazy(() => import('./paginas/Admin.jsx'))
const NuevaClave = lazy(() => import('./paginas/NuevaClave.jsx'))

/** Visor: antes de abrirlo se aplican los cambios hechos desde la gestión */
function Visor() {
  const [listo, setListo] = useState(false)
  useEffect(() => {
    import('./lib/remoto.js').then((m) => m.cargarDatosRemotos()).finally(() => setListo(true))
  }, [])
  return listo ? <App /> : <Cargando texto="Preparando el mapa…" />
}

/** Páginas que necesitan sesión (y, si se indica, un rol) */
function Protegida({ children, rol }) {
  const { usuario, perfil, cargando, hayCuentas, staff } = useAuth()
  const loc = useLocation()
  if (!hayCuentas) return <Navigate to="/" replace />
  if (cargando || (usuario && !perfil && rol)) return <Cargando />
  if (!usuario) return <Navigate to={`/entrar?volver=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  if (rol === 'staff' && !staff) return <Navigate to="/perfil" replace />
  return children
}

// cada página empieza arriba
function ArribaAlCambiar() {
  const { pathname } = useLocation()
  useEffect(() => {
    document.getElementById('root')?.scrollTo?.(0, 0)
  }, [pathname])
  return null
}

export default function Rutas() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
      <AuthProvider>
        <ArribaAlCambiar />
        <Suspense fallback={<Cargando />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/mapa" element={<Visor />} />
            <Route path="/entrar" element={<Acceso modo="entrar" />} />
            <Route path="/registro" element={<Acceso modo="registro" />} />
            <Route path="/recuperar" element={<Acceso modo="recuperar" />} />
            <Route path="/nueva-clave" element={<NuevaClave />} />
            <Route
              path="/perfil"
              element={
                <Protegida>
                  <Perfil />
                </Protegida>
              }
            />
            <Route
              path="/admin/*"
              element={
                <Protegida rol="staff">
                  <Admin />
                </Protegida>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  )
}
