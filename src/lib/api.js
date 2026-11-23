// Cuentas y datos compartidos de DóndePica.
//
// Tres modos, según las variables de entorno (archivo .env, ver .env.example):
//   supabase     VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY → cuentas y datos reales (Supabase)
//   demo         VITE_MODO_DEMO=1 → todo se guarda en este navegador (para probar sin servidor;
//                la primera cuenta que se crea es administradora)
//   sin-cuentas  ninguna de las dos → el visor funciona igual, pero sin registro ni gestión
//
// El resto de la aplicación solo usa las funciones exportadas aquí, así que no sabe en qué
// modo está.
import { createClient } from '@supabase/supabase-js'

const URL_SB = import.meta.env.VITE_SUPABASE_URL
const CLAVE_SB = import.meta.env.VITE_SUPABASE_ANON_KEY
export const MODO = import.meta.env.VITE_MODO_DEMO === '1' ? 'demo' : URL_SB && CLAVE_SB ? 'supabase' : 'sin-cuentas'
export const HAY_CUENTAS = MODO !== 'sin-cuentas'

export const ROLES = {
  usuario: 'Usuario',
  moderador: 'Moderador',
  admin: 'Administrador',
}
export const ESTADOS_APORTE = {
  pendiente: 'Pendiente',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
}
export const esStaff = (perfil) => perfil?.rol === 'admin' || perfil?.rol === 'moderador'
export const esAdmin = (perfil) => perfil?.rol === 'admin'

const BUCKET = 'aportes'
const urlBase = () => `${window.location.origin}${import.meta.env.BASE_URL}`

// mensajes de error de Supabase en castellano
const ERRORES = [
  [/invalid login credentials/i, 'Correo o contraseña incorrectos.'],
  [/already registered|already exists/i, 'Ya hay una cuenta con ese correo. Prueba a entrar o a recuperar la contraseña.'],
  [/email not confirmed/i, 'Todavía no has confirmado tu correo: revisa tu bandeja de entrada (y la de spam).'],
  [/password should be at least (\d+)/i, (m) => `La contraseña debe tener al menos ${m[1]} caracteres.`],
  [/unable to validate email|invalid email/i, 'El correo no es válido.'],
  [/rate limit|too many/i, 'Demasiados intentos. Espera unos minutos y vuelve a probar.'],
  [/duplicate key.*alias|perfiles_alias_key/i, 'Ese alias ya está en uso. Elige otro.'],
  [/new password should be different/i, 'La contraseña nueva tiene que ser distinta de la anterior.'],
  [/jwt|not authenticated|auth session missing/i, 'Tu sesión ha caducado. Vuelve a entrar.'],
  [/row-level security|permission denied/i, 'No tienes permiso para hacer esto.'],
  [/failed to fetch|network/i, 'No se ha podido conectar con el servidor. Revisa tu conexión.'],
]
function error(e) {
  const msg = e?.message || String(e)
  for (const [re, txt] of ERRORES) {
    const m = msg.match(re)
    if (m) return new Error(typeof txt === 'function' ? txt(m) : txt)
  }
  return new Error(msg)
}
const ok = ({ data, error: e }) => {
  if (e) throw error(e)
  return data
}

// ═════════════════════════════════════════════ Supabase
function apiSupabase() {
  const sb = createClient(URL_SB, CLAVE_SB, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  const uid = async () => {
    const { data } = await sb.auth.getSession()
    const id = data.session?.user?.id
    if (!id) throw new Error('Tienes que entrar en tu cuenta.')
    return id
  }
  const usuario = (u) => (u ? { id: u.id, email: u.email } : null)

  return {
    // ── cuenta
    async sesion() {
      const { data } = await sb.auth.getSession()
      return usuario(data.session?.user)
    },
    alCambiar(cb) {
      const { data } = sb.auth.onAuthStateChange((evento, s) => cb(usuario(s?.user), evento))
      return () => data.subscription.unsubscribe()
    },
    async entrar(email, clave) {
      ok(await sb.auth.signInWithPassword({ email, password: clave }))
    },
    async registrar(email, clave, alias) {
      const data = ok(await sb.auth.signUp({ email, password: clave, options: { data: { alias }, emailRedirectTo: `${urlBase()}perfil` } }))
      return { confirmar: !data.session }
    },
    async salir() {
      ok(await sb.auth.signOut())
    },
    async recuperar(email) {
      ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: `${urlBase()}nueva-clave` }))
    },
    async nuevaClave(clave) {
      ok(await sb.auth.updateUser({ password: clave }))
    },
    async perfil() {
      const id = await uid()
      return ok(await sb.from('perfiles').select('id, alias, nombre, rol, creado').eq('id', id).maybeSingle())
    },
    async actualizarPerfil({ alias, nombre }) {
      const id = await uid()
      return ok(await sb.from('perfiles').update({ alias, nombre }).eq('id', id).select().single())
    },

    // ── favoritos
    async favoritos() {
      return ok(await sb.from('favoritos').select('tipo, ref, nombre, creado').order('creado', { ascending: false }))
    },
    async alternarFavorito({ tipo, ref, nombre }, activo) {
      const id = await uid()
      if (activo) ok(await sb.from('favoritos').delete().match({ usuario_id: id, tipo, ref }))
      else ok(await sb.from('favoritos').insert({ usuario_id: id, tipo, ref, nombre }))
      return !activo
    },

    // ── aportaciones
    async enviarAportacion({ tipo, titulo, datos, foto }) {
      const id = await uid()
      let foto_path = null
      if (foto) {
        foto_path = `${id}/${crypto.randomUUID()}.jpg`
        ok(await sb.storage.from(BUCKET).upload(foto_path, foto, { contentType: 'image/jpeg', upsert: false }))
      }
      return ok(await sb.from('aportaciones').insert({ usuario_id: id, tipo, titulo, datos, foto_path }).select().single())
    },
    async misAportaciones() {
      const id = await uid()
      return ok(await sb.from('aportaciones').select('*').eq('usuario_id', id).order('creado', { ascending: false }))
    },
    async aportaciones({ estado } = {}) {
      let q = sb.from('aportaciones').select('*, autor:perfiles!aportaciones_usuario_id_fkey(alias)').order('creado', { ascending: false }).limit(200)
      if (estado) q = q.eq('estado', estado)
      return ok(await q).map((a) => ({ ...a, alias: a.autor?.alias || null }))
    },
    async revisarAportacion(id, estado, nota = null) {
      const yo = await uid()
      return ok(
        await sb
          .from('aportaciones')
          .update({ estado, nota_revision: nota, revisado_por: yo, revisado: new Date().toISOString() })
          .eq('id', id)
          .select()
          .single(),
      )
    },
    urlFoto(path) {
      return path ? sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl : null
    },

    // ── usuarios (solo administradores)
    async usuarios() {
      return ok(await sb.rpc('listar_usuarios'))
    },
    async cambiarRol(id, rol) {
      ok(await sb.from('perfiles').update({ rol }).eq('id', id))
    },

    // ── catálogo editable (especies y señuelos/cebos)
    async especiesRemotas() {
      return ok(await sb.from('especies').select('id, datos, actualizado'))
    },
    async guardarEspecie(id, datos) {
      const yo = await uid()
      ok(await sb.from('especies').upsert({ id, datos, actualizado: new Date().toISOString(), actualizado_por: yo }))
    },
    async borrarEspecie(id) {
      ok(await sb.from('especies').delete().eq('id', id))
    },
    async cebosRemotos() {
      return ok(await sb.from('cebos').select('id, nombre, tipo, descripcion, foto, actualizado'))
    },
    async guardarCebo(fila) {
      const yo = await uid()
      ok(await sb.from('cebos').upsert({ ...fila, actualizado: new Date().toISOString(), actualizado_por: yo }))
    },
    async borrarCebo(id) {
      ok(await sb.from('cebos').delete().eq('id', id))
    },

    // ── citas: peces añadidos a una masa de agua desde una aportación
    async citas() {
      return ok(await sb.from('citas').select('*').order('creado', { ascending: false }))
    },
    async crearCita(fila) {
      const yo = await uid()
      return ok(await sb.from('citas').insert({ ...fila, creado_por: yo }).select().single())
    },
    async borrarCita(id) {
      ok(await sb.from('citas').delete().eq('id', id))
    },
    /** Sube una foto (JPEG ya preparado) y devuelve su dirección pública */
    async subirFoto(blob) {
      const id = await uid()
      const path = `${id}/${crypto.randomUUID()}.jpg`
      ok(await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false }))
      return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
    },
  }
}

// ═════════════════════════════════════════════ Demo (todo en este navegador)
function apiDemo() {
  const CLAVE = 'dondepica-demo'
  const vacio = () => ({ usuarios: [], sesion: null, favoritos: [], aportaciones: [], especies: {}, cebos: {}, citas: [], n: 1 })
  const leer = () => {
    try {
      return { ...vacio(), ...JSON.parse(localStorage.getItem(CLAVE) || '{}') }
    } catch {
      return vacio()
    }
  }
  const guardar = (d) => {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(d))
    } catch {
      throw new Error('El navegador no tiene sitio para guardar más datos de prueba (las fotos ocupan mucho). Borra alguna aportación.')
    }
  }
  const oyentes = new Set()
  const avisar = (d) => {
    const u = d.usuarios.find((x) => x.id === d.sesion)
    for (const cb of oyentes) cb(u ? { id: u.id, email: u.email } : null)
  }
  const espera = (ms = 250) => new Promise((r) => setTimeout(r, ms))
  const yo = (d) => {
    const u = d.usuarios.find((x) => x.id === d.sesion)
    if (!u) throw new Error('Tienes que entrar en tu cuenta.')
    return u
  }
  const staff = (d) => {
    const u = yo(d)
    if (!esStaff(u)) throw new Error('No tienes permiso para hacer esto.')
    return u
  }
  const aDataURL = (blob) =>
    new Promise((ok, mal) => {
      const r = new FileReader()
      r.onload = () => ok(r.result)
      r.onerror = mal
      r.readAsDataURL(blob)
    })

  return {
    async sesion() {
      const d = leer()
      const u = d.usuarios.find((x) => x.id === d.sesion)
      return u ? { id: u.id, email: u.email } : null
    },
    alCambiar(cb) {
      oyentes.add(cb)
      return () => oyentes.delete(cb)
    },
    async entrar(email, clave) {
      await espera()
      const d = leer()
      const u = d.usuarios.find((x) => x.email === email.trim().toLowerCase())
      if (!u || u.clave !== clave) throw new Error('Correo o contraseña incorrectos.')
      d.sesion = u.id
      guardar(d)
      avisar(d)
    },
    async registrar(email, clave, alias) {
      await espera()
      const d = leer()
      email = email.trim().toLowerCase()
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('El correo no es válido.')
      if (clave.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.')
      if (d.usuarios.some((x) => x.email === email))
        throw new Error('Ya hay una cuenta con ese correo. Prueba a entrar o a recuperar la contraseña.')
      if (alias && d.usuarios.some((x) => x.alias?.toLowerCase() === alias.toLowerCase()))
        throw new Error('Ese alias ya está en uso. Elige otro.')
      const u = {
        id: crypto.randomUUID(),
        email,
        clave,
        alias: alias || email.split('@')[0],
        nombre: '',
        rol: d.usuarios.length ? 'usuario' : 'admin',
        creado: new Date().toISOString(),
      }
      d.usuarios.push(u)
      d.sesion = u.id
      guardar(d)
      avisar(d)
      return { confirmar: false }
    },
    async salir() {
      const d = leer()
      d.sesion = null
      guardar(d)
      avisar(d)
    },
    async recuperar() {
      await espera()
      throw new Error('En el modo de prueba no se envían correos. Crea otra cuenta o borra los datos de prueba.')
    },
    async nuevaClave(clave) {
      const d = leer()
      if (clave.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.')
      yo(d).clave = clave
      guardar(d)
    },
    async perfil() {
      const d = leer()
      const u = d.usuarios.find((x) => x.id === d.sesion)
      return u ? { id: u.id, alias: u.alias, nombre: u.nombre, rol: u.rol, creado: u.creado } : null
    },
    async actualizarPerfil({ alias, nombre }) {
      await espera()
      const d = leer()
      const u = yo(d)
      if (alias && d.usuarios.some((x) => x.id !== u.id && x.alias?.toLowerCase() === alias.toLowerCase()))
        throw new Error('Ese alias ya está en uso. Elige otro.')
      Object.assign(u, { alias, nombre })
      guardar(d)
      return { id: u.id, alias, nombre, rol: u.rol, creado: u.creado }
    },
    async favoritos() {
      const d = leer()
      const u = yo(d)
      return d.favoritos.filter((f) => f.usuario_id === u.id).sort((a, b) => b.creado.localeCompare(a.creado))
    },
    async alternarFavorito({ tipo, ref, nombre }, activo) {
      const d = leer()
      const u = yo(d)
      if (activo) d.favoritos = d.favoritos.filter((f) => !(f.usuario_id === u.id && f.tipo === tipo && f.ref === ref))
      else d.favoritos.push({ usuario_id: u.id, tipo, ref, nombre, creado: new Date().toISOString() })
      guardar(d)
      return !activo
    },
    async enviarAportacion({ tipo, titulo, datos, foto }) {
      await espera(500)
      const d = leer()
      const u = yo(d)
      const fila = {
        id: d.n++,
        usuario_id: u.id,
        tipo,
        titulo,
        datos,
        foto_path: foto ? await aDataURL(foto) : null,
        estado: 'pendiente',
        nota_revision: null,
        creado: new Date().toISOString(),
      }
      d.aportaciones.unshift(fila)
      guardar(d)
      return fila
    },
    async misAportaciones() {
      const d = leer()
      const u = yo(d)
      return d.aportaciones.filter((a) => a.usuario_id === u.id)
    },
    async aportaciones({ estado } = {}) {
      const d = leer()
      staff(d)
      const alias = Object.fromEntries(d.usuarios.map((u) => [u.id, u.alias]))
      return d.aportaciones.filter((a) => !estado || a.estado === estado).map((a) => ({ ...a, alias: alias[a.usuario_id] || null }))
    },
    async revisarAportacion(id, estado, nota = null) {
      const d = leer()
      const u = staff(d)
      const a = d.aportaciones.find((x) => x.id === id)
      Object.assign(a, { estado, nota_revision: nota, revisado_por: u.id, revisado: new Date().toISOString() })
      guardar(d)
      return a
    },
    urlFoto(path) {
      return path || null // en el modo de prueba la foto se guarda como data: URL
    },
    async usuarios() {
      const d = leer()
      if (!esAdmin(yo(d))) throw new Error('No tienes permiso para hacer esto.')
      return d.usuarios.map(({ clave: _clave, ...u }) => ({
        ...u,
        ultimo_acceso: null,
        aportaciones: d.aportaciones.filter((a) => a.usuario_id === u.id).length,
      }))
    },
    async cambiarRol(id, rol) {
      const d = leer()
      if (!esAdmin(yo(d))) throw new Error('No tienes permiso para hacer esto.')
      d.usuarios.find((u) => u.id === id).rol = rol
      guardar(d)
    },
    async especiesRemotas() {
      return Object.entries(leer().especies).map(([id, v]) => ({ id, ...v }))
    },
    async guardarEspecie(id, datos) {
      const d = leer()
      staff(d)
      d.especies[id] = { datos, actualizado: new Date().toISOString() }
      guardar(d)
    },
    async borrarEspecie(id) {
      const d = leer()
      staff(d)
      delete d.especies[id]
      guardar(d)
    },
    async cebosRemotos() {
      return Object.values(leer().cebos)
    },
    async guardarCebo(fila) {
      const d = leer()
      staff(d)
      d.cebos[fila.id] = { ...fila, actualizado: new Date().toISOString() }
      guardar(d)
    },
    async borrarCebo(id) {
      const d = leer()
      staff(d)
      delete d.cebos[id]
      guardar(d)
    },
    async citas() {
      return [...(leer().citas || [])]
    },
    async crearCita(fila) {
      const d = leer()
      const u = staff(d)
      const c = { id: d.n++, ...fila, creado: new Date().toISOString(), creado_por: u.id }
      d.citas = [c, ...(d.citas || [])]
      guardar(d)
      return c
    },
    async borrarCita(id) {
      const d = leer()
      staff(d)
      d.citas = (d.citas || []).filter((c) => c.id !== id)
      guardar(d)
    },
    async subirFoto(blob) {
      yo(leer())
      return aDataURL(blob)
    },
  }
}

// ═════════════════════════════════════════════ Sin cuentas
function apiSinCuentas() {
  const no = async () => {
    throw new Error('Las cuentas no están activadas en esta instalación de DóndePica.')
  }
  return new Proxy(
    {
      sesion: async () => null,
      alCambiar: () => () => {},
      perfil: async () => null,
      especiesRemotas: async () => [],
      cebosRemotos: async () => [],
      citas: async () => [],
      urlFoto: () => null,
    },
    { get: (o, k) => (k in o ? o[k] : no) },
  )
}

export const api = MODO === 'supabase' ? apiSupabase() : MODO === 'demo' ? apiDemo() : apiSinCuentas()
