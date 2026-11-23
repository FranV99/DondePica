// DóndePica · aviso de aportación nueva (Supabase Edge Function, opcional)
//
// Se ejecuta con un «Database Webhook» cada vez que alguien envía una aportación y:
//   1. te manda un correo con todos los datos del formulario y la foto adjunta (Resend)
//   2. si configuras GITHUB_TOKEN y GITHUB_REPO, abre un issue con la foto ya puesta
//
// Secretos (Supabase → Edge Functions → Secrets):
//   AVISO_SECRETO       texto inventado; el webhook lo envía en la cabecera x-dondepica-secreto
//   RESEND_API_KEY      clave de https://resend.com (plan gratuito)
//   AVISO_CORREO        tu correo (donde llegan los avisos)
//   AVISO_REMITENTE     opcional, p. ej. "DóndePica <avisos@tudominio.es>" (dominio verificado en Resend)
//   GITHUB_TOKEN        opcional: token «fine-grained» con permiso Issues: read and write en el repositorio
//   GITHUB_REPO         opcional: usuario/repositorio
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya existen en todas las funciones.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { encodeBase64 } from 'jsr:@std/encoding@1/base64'

const env = (k: string) => Deno.env.get(k) || ''
const ETIQUETAS: Record<string, string> = {
  especie: 'Especie',
  masa: 'Masa de agua o zona',
  fecha: 'Fecha',
  lugar: 'Lugar',
  ccaa: 'Comunidad autónoma',
  fuente: 'Fuente o enlace',
  autor: 'Autor de la foto',
  contexto: 'Enviado desde',
}
const TIPOS: Record<string, string> = {
  captura: 'captura',
  'especie-masa': 'distribución',
  masa: 'masa de agua',
  tecnica: 'técnica',
  normativa: 'normativa',
  foto: 'fotos',
  otro: 'idea',
}
const escapar = (t: unknown) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Solo POST', { status: 405 })
  if (!env('AVISO_SECRETO') || req.headers.get('x-dondepica-secreto') !== env('AVISO_SECRETO')) return new Response('No autorizado', { status: 401 })

  const { type, record: a } = await req.json()
  if (type !== 'INSERT' || !a) return new Response('Nada que hacer')

  const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
  const { data: perfil } = await sb.from('perfiles').select('alias').eq('id', a.usuario_id).maybeSingle()
  const { data: usuario } = await sb.auth.admin.getUserById(a.usuario_id)
  const alias = perfil?.alias || 'usuario'
  const email = usuario?.user?.email || ''
  const datos = a.datos || {}
  const fotoUrl = a.foto_path ? `${env('SUPABASE_URL')}/storage/v1/object/public/aportes/${a.foto_path}` : null
  const titulo = a.titulo || 'Aportación'
  const filas = Object.entries(ETIQUETAS).filter(([k]) => datos[k])
  const resultado: Record<string, string> = {}

  // ── 1. correo con la foto adjunta
  if (env('RESEND_API_KEY') && env('AVISO_CORREO')) {
    const adjuntos = []
    if (fotoUrl) {
      const r = await fetch(fotoUrl)
      if (r.ok) adjuntos.push({ filename: a.foto_path.split('/').pop(), content: encodeBase64(new Uint8Array(await r.arrayBuffer())) })
    }
    const html = `
      <h2 style="font-family:Georgia,serif;color:#23362a">${escapar(titulo)}</h2>
      <p>Nueva aportación de <b>${escapar(alias)}</b>${email ? ` (${escapar(email)})` : ''} · tipo <b>${escapar(a.tipo)}</b></p>
      <table cellpadding="6" style="border-collapse:collapse">${filas.map(([k, t]) => `<tr><td style="color:#6b6451">${t}</td><td>${escapar(datos[k])}</td></tr>`).join('')}</table>
      ${datos.descripcion ? `<p style="white-space:pre-wrap">${escapar(datos.descripcion)}</p>` : ''}
      ${fotoUrl ? `<p><img src="${fotoUrl}" alt="Foto" style="max-width:520px;border-radius:4px"></p>` : ''}
      <p style="color:#6b6451;font-size:13px">Revísala en la gestión de DóndePica (Aportaciones).</p>`
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env('AVISO_REMITENTE') || 'DóndePica <onboarding@resend.dev>',
        to: [env('AVISO_CORREO')],
        reply_to: email || undefined,
        subject: `[DóndePica] ${titulo}`,
        html,
        attachments: adjuntos,
      }),
    })
    resultado.correo = r.ok ? 'enviado' : `error ${r.status}: ${await r.text()}`
  }

  // ── 2. issue de GitHub con la foto ya puesta
  if (env('GITHUB_TOKEN') && env('GITHUB_REPO')) {
    const cuerpo = [
      `**Tipo:** ${a.tipo}`,
      ...filas.map(([k, t]) => `**${t}:** ${datos[k]}`),
      '',
      '### Descripción',
      datos.descripcion || '_(sin descripción)_',
      ...(fotoUrl ? ['', '### Foto', `![Foto de la aportación](${fotoUrl})`, '', `Autor: ${datos.autor || alias} · Licencia: CC BY 4.0`] : []),
      '',
      `<sub>Enviado por ${alias} desde DóndePica · aportación n.º ${a.id}</sub>`,
    ].join('\n')
    const r = await fetch(`https://api.github.com/repos/${env('GITHUB_REPO')}/issues`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env('GITHUB_TOKEN')}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      body: JSON.stringify({ title: `[${TIPOS[a.tipo] || a.tipo}] ${titulo}`, body: cuerpo, labels: [TIPOS[a.tipo] || 'aportación', ...(fotoUrl ? ['fotos'] : [])] }),
    })
    resultado.github = r.ok ? (await r.json()).html_url : `error ${r.status}: ${await r.text()}`
  }

  return Response.json(resultado)
})
