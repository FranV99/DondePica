# Cuentas, contribuciones y gestión (Supabase)

DóndePica usa [Supabase](https://supabase.com) para las cuentas, las aportaciones con foto y el
panel de gestión. El plan gratuito sobra para empezar. El visor funciona igual sin Supabase: solo
desaparecen el registro, los favoritos y la gestión.

## Probarlo sin Supabase

Crea un archivo `.env` en la raíz con:

```
VITE_MODO_DEMO=1
```

y arranca con `npm.cmd run dev`. Todo se guarda en tu navegador. **La primera cuenta que crees
será administradora**, así que puedes probar también la gestión. Para empezar de cero, borra los
datos del sitio en el navegador (o `localStorage.removeItem('dondepica-demo')` en la consola).

## Configurarlo de verdad (unos 15 minutos)

### 1. Crear el proyecto

1. Entra en [supabase.com](https://supabase.com), crea una cuenta y pulsa **New project**.
2. Elige un nombre (`dondepica`), una contraseña para la base de datos (guárdala) y la región
   **West EU (Ireland)** o **Central EU (Frankfurt)**.

### 2. Crear las tablas

1. En el menú de la izquierda, abre **SQL Editor → New query**.
2. Copia todo el contenido de [`supabase/esquema.sql`](supabase/esquema.sql), pégalo y pulsa **Run**.
   Si en el futuro hay cambios en ese archivo, puedes volver a ejecutarlo: no borra nada.

### 3. Conectar la web

1. En **Project Settings → API** copia la **Project URL** y la clave **anon public**.
2. Crea el archivo `.env` (copia de `.env.example`) con:

   ```
   VITE_SUPABASE_URL=https://xxxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```

3. Si publicas la web en Vercel o Netlify, añade esas mismas dos variables en su panel
   (*Environment Variables*) y vuelve a desplegar.

> La clave *anon* es pública por diseño: lo que cada persona puede leer o cambiar lo deciden las
> reglas de la base de datos (*Row Level Security*), que ya vienen en `esquema.sql`. **Nunca**
> pongas en la web la clave *service_role*.

### 4. Ajustar el inicio de sesión

En **Authentication → URL Configuration**:

- **Site URL**: la dirección de tu web (por ejemplo `https://dondepica.vercel.app`).
- **Redirect URLs**: añade `https://tu-web/**` y, para desarrollo, `http://localhost:5173/**`.

Así funcionan los enlaces de confirmación de cuenta y de «He olvidado la contraseña».
En **Authentication → Email Templates** puedes traducir los correos al castellano.

### 5. Hazte administrador

1. Abre tu web, pulsa **Entrar → Crear cuenta** y confirma el correo.
2. En el **SQL Editor** ejecuta (con tu correo):

   ```sql
   update public.perfiles set rol = 'admin'
   where id = (select id from auth.users where email = 'tu@correo.com');
   ```

3. Vuelve a entrar en la web: en el menú de tu cuenta aparecerá **Gestión**. Desde
   **Gestión → Usuarios** puedes nombrar moderadores sin volver a tocar SQL.

## Roles

| Rol | Puede |
| --- | --- |
| Sin cuenta | Usar todo el visor |
| Usuario | Contribuir (con fotos), guardar favoritos y seguir sus aportaciones |
| Moderador | Además, revisar aportaciones y editar especies, señuelos y cebos |
| Administrador | Además, gestionar los usuarios y sus roles |

## Añadir al mapa un pez que te han enviado

1. **Gestión → Aportaciones**: en la aportación, pulsa **Añadir al mapa**. La masa de agua, la
   especie, la foto y el autor vienen ya puestos; revísalos y pulsa **Añadir al mapa y aprobar**.
2. La especie aparece en el panel de esa masa (con la etiqueta *Aportada por la comunidad*), en
   *Capturas de la comunidad* con su foto y en el mapa de «dónde vive» de esa especie.
3. Si te llegó por correo o por otra vía, usa **Gestión → Peces añadidos → Añadir un pez a una
   masa de agua** y sube la foto desde tu ordenador.
4. Para deshacerlo: **Gestión → Peces añadidos → Quitar**.

> Si creaste la base de datos antes de que existiera esta función, vuelve a ejecutar
> `supabase/esquema.sql` en el SQL Editor (no borra nada; añade la tabla `citas`).

## Avisos por correo y en GitHub (opcional)

La función [`supabase/functions/aviso-aportacion`](supabase/functions/aviso-aportacion/index.ts)
te avisa de cada aportación nueva:

- **por correo**, con todos los datos del formulario y la foto adjunta;
- **en GitHub**, abriendo un issue con la foto ya puesta (si le das un token).

Pasos:

1. Crea una cuenta gratuita en [resend.com](https://resend.com) y una **API key**. Sin dominio
   propio, Resend solo deja enviar a tu propio correo, que es justo lo que hace falta.
2. Instala la [CLI de Supabase](https://supabase.com/docs/guides/cli) y, en la carpeta del proyecto:

   ```bash
   npx supabase login
   npx supabase link --project-ref TU_REF          # TU_REF está en la URL del proyecto
   npx supabase secrets set AVISO_SECRETO=inventa-un-texto-largo RESEND_API_KEY=re_xxx AVISO_CORREO=tu@correo.com
   # opcional, para los issues:
   npx supabase secrets set GITHUB_TOKEN=github_pat_xxx GITHUB_REPO=tu-usuario/dondepica
   npx supabase functions deploy aviso-aportacion --no-verify-jwt
   ```

   El token de GitHub debe ser *fine-grained*, solo para tu repositorio y con el permiso
   **Issues: Read and write**.

3. En Supabase, **Database → Webhooks → Create a new hook**:
   - Tabla `aportaciones`, evento **Insert**.
   - Tipo **Supabase Edge Functions**, función `aviso-aportacion`, método POST.
   - Cabecera HTTP `x-dondepica-secreto` con el mismo texto que pusiste en `AVISO_SECRETO`.

## Publicar la web

Con cuentas, la web tiene varias direcciones (`/mapa`, `/entrar`, `/perfil`, `/admin`…), así que
el servidor debe devolver `index.html` para todas. Ya está preparado para:

- **Vercel**: `vercel.json`.
- **Netlify**: `public/_redirects`.

En GitHub Pages no se puede configurar eso; usa Vercel o Netlify (los dos son gratis y se
despliegan solos con cada push).
