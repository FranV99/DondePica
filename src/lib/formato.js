// Pequeñas utilidades de formato compartidas por las páginas

/** «12 nov 2026» */
export const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '')

/** Enlace al visor que abre un favorito (masa de agua, especie o zona de pesca) */
export const enlaceFavorito = (f) => `/mapa?${f.tipo}=${encodeURIComponent(f.ref)}`

/** Inicial del alias (o del correo) para el avatar */
export const inicial = (perfil, usuario) => (perfil?.alias || usuario?.email || '?').trim().charAt(0).toUpperCase()
