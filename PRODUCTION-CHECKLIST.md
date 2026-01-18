# 🔍 Checklist de Producción - CoinEstate Wiki

## Estado: Funciona en localhost pero NO en producción (Vercel)

---

## 1. ✅ Variables de Entorno en Vercel

### Verificar en Vercel Dashboard > Settings > Environment Variables:

| Variable | Requerida | Dónde obtenerla |
|----------|-----------|-----------------|
| `CONVEX_DEPLOYMENT` | ✅ Sí | Convex Dashboard → Settings → URL de deployment |
| `NEXT_PUBLIC_CONVEX_URL` | ✅ Sí | Convex Dashboard → Settings → Deployment URL |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | ✅ Sí | Clerk Dashboard → API Keys |
| `CLERK_SECRET_KEY` | ✅ Sí | Clerk Dashboard → API Keys |
| `OPENROUTER_API_KEY` | Para AI Chat | OpenRouter Dashboard |

### Comandos para verificar:
```bash
# Ver variables de Convex local
cat .env.local
```

---

## 2. ✅ Configuración de Convex

### A. Verificar que estás usando el deployment CORRECTO

```bash
# Ver tu deployment actual
npx convex dashboard
```

En el Convex Dashboard:
1. ¿Tienes deployment de **producción** separado de **desarrollo**?
2. ¿El `NEXT_PUBLIC_CONVEX_URL` en Vercel apunta al de producción?

### B. Verificar deploy exitoso
```bash
# Deploy a producción
npx convex deploy
```

Debería mostrar:
- ✅ "Uploading functions to Convex..."
- ✅ Nombre del deployment (ejemplo: `piper-217.convex.cloud`)

### C. Verificar en Convex Dashboard > Logs
- ¿Hay errores al ejecutar mutations/queries?
- ¿Se están recibiendo requests de producción?

---

## 3. ✅ Configuración de Clerk

### En Clerk Dashboard:

#### A. Dominios Permitidos
1. Ve a **Clerk Dashboard → Configure → Domains**
2. Agrega tu dominio de Vercel:
   - `https://tu-app.vercel.app`
   - `https://tu-dominio-custom.com` (si aplica)

#### B. URLs de Redirect
1. Ve a **Clerk Dashboard → Configure → Paths**
2. Verifica que estas URLs estén configuradas correctamente:
   - Sign-in URL: `/sign-in`
   - Sign-up URL: `/sign-up`
   - After sign-in URL: `/`
   - After sign-up URL: `/`

#### C. JWT Template para Convex
1. Ve a **Clerk Dashboard → Configure → JWT Templates**
2. Debe existir un template llamado `convex`
3. Contenido del template:
```json
{
  "aud": "convex",
  "iat": {{iat}},
  "exp": {{exp}},
  "iss": "https://{{clerk_domain}}",
  "sub": "{{user.id}}"
}
```

#### D. Modo de Producción
1. Ve a **Clerk Dashboard → Configure → Instance**
2. Verifica que **NO esté en modo desarrollo** si es producción
3. Las claves de API deben ser las de **producción** (no las de test)

---

## 4. ✅ Configuración de Convex Auth

### En `convex/auth.config.ts` (si existe):
```typescript
export default {
  providers: [
    {
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN,
      applicationID: "convex",
    },
  ],
};
```

### En Convex Dashboard > Settings > Authentication:
1. Ve a **Authentication Providers**
2. Verifica que Clerk esté configurado
3. El **Issuer Domain** debe coincidir con tu dominio de Clerk

---

## 5. ✅ Verificar Build de Vercel

### En Vercel Dashboard > Deployments:
1. ¿El último deploy fue exitoso? ✅
2. ¿Hay errores en los logs de build?
3. ¿Está usando el commit correcto?

### Build Output:
- El build debería mostrar conexión a Convex
- No debería haber errores de TypeScript

---

## 6. ✅ Diagnóstico en Consola del Navegador

### En producción (Chrome DevTools):

#### A. Errores de Convex
```
[CONVEX] Error: ...
```
- Si ves errores de auth: problema con Clerk/JWT
- Si ves "Not authorized": problema de permisos

#### B. Errores de Red (Network Tab)
1. Filtrar por `convex`
2. Verificar que las requests a Convex:
   - No retornen 401 (Unauthorized)
   - No retornen 403 (Forbidden)
   - No retornen 500 (Server Error)

#### C. WebSocket Connection
1. En Network Tab, filtrar por `WS`
2. Debería haber una conexión WebSocket a Convex
3. Si no hay conexión: problema de URL o CORS

---

## 7. ✅ Archivos de Configuración

### `next.config.js` / `next.config.ts`:
```javascript
// Verificar que no haya configuraciones que bloqueen Convex
module.exports = {
  // ...
}
```

### `.env.local` vs `.env.production`:
- Vercel usa las variables configuradas en su dashboard
- NO usa `.env.local` (ese es solo para desarrollo)

---

## 8. ✅ Comandos de Diagnóstico

### Verificar estado de Convex:
```bash
# Ver logs en tiempo real
npx convex logs

# Ver estado del deployment
npx convex dashboard

# Verificar funciones desplegadas
npx convex functions
```

### Verificar variables en Vercel:
```bash
# Si tienes Vercel CLI
vercel env ls
```

## 🔍 Hallazgos de tu Configuración (Actualizado)

Basado en tus capturas de pantalla:

1.  **Clerk (Modo Desarrollo)**:
    *   Estás usando `pk_test_...` en Producción. **Esto es válido**, pero significa que tu auth funcionará en "Modo Desarrollo".
    *   ⚠️ **CRÍTICO**: En `convex/auth.config.ts` tienes hardcoded el dominio `https://bold-bullfrog-16.clerk.accounts.dev`. Esto **TIENE** que coincidir. Como estás usando keys de prueba, debería funcionar.
    *   ❌ **Riesgo**: Si cambias a `pk_live_` en el futuro, auth dejará de funcionar hasta que actualices ese archivo.

2.  **Variable Faltante**:
    *   No veo `AI_MODEL` en tu lista de Vercel.
    *   *Impacto*: Usará el default (`llama-3.3-70b-instruct:free`). Si quieres cambiarlo, agrégala.

3.  **Convex URL (El sospechoso habitual)**:
    *   Tienes `NEXT_PUBLIC_CONVEX_URL` configurado.
    *   ❓ **Pregunta Clave**: ¿Es `...quirky-puma-993...` (dev) o una nueva URL de prod?
    *   Si es la misma de dev, asegúrate de que al hacer `npx convex deploy` no te haya creado una nueva instancia vacía.

---

## 9. 🔴 Problemas Comunes

### A. "Authentication required" en producción
**Causa**: Clerk JWT no está llegando a Convex
**Solución**: 
1. Verificar JWT Template en Clerk
2. Verificar CLERK_SECRET_KEY en Vercel
3. Agregar dominio de Vercel en Clerk

### B. Queries funcionan pero mutations no
**Causa**: Problema de autenticación parcial
**Solución**: Verificar que el usuario esté autenticado antes de mutations

### C. Funciona en dev pero no en prod
**Causa**: URLs de Convex diferentes
**Solución**: Verificar `NEXT_PUBLIC_CONVEX_URL`

### D. WebSocket no conecta
**Causa**: CORS o URL incorrecta
**Solución**: Verificar URL de Convex y dominios permitidos

---

## 10. 📝 Pasos para Debuggear

1. **Abrir consola en producción** (Chrome DevTools)
2. **Verificar errores** en Console y Network
3. **Comparar con localhost** - ¿qué requests son diferentes?
4. **Verificar Convex Dashboard** - ¿llegan las requests?
5. **Verificar Clerk Dashboard** - ¿hay sesiones activas?

---

## 🚀 Acción Inmediata

Por favor, responde a estas preguntas:

1. ¿Qué error específico ves en la consola del navegador en producción?
2. ¿El usuario puede hacer login correctamente en producción?
3. ¿Las páginas cargan pero no se actualizan, o no cargan en absoluto?
4. ¿Tienes el mismo `NEXT_PUBLIC_CONVEX_URL` en Vercel que en `.env.local`?
5. ¿Cuál es tu URL de producción de Convex? (ejemplo: `something.convex.cloud`)

---

## 📋 Quick Checks

Ejecuta estos comandos ahora:

```bash
# 1. Ver tu URL de Convex actual
cat .env.local | grep CONVEX

# 2. Ver deployment de Convex
npx convex dashboard

# 3. Verificar si hay errores en logs de Convex
npx convex logs --tail
```
