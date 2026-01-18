# 🔐 Guía: Configurar Auth Dinámico (Dev vs Prod)

¡Sí! Es la mejor práctica. Acabo de actualizar `convex/auth.config.ts` para que lea de la variable de entorno `CLERK_ISSUER_URL`.

Ahora debes configurar esa variable en tus dos entornos de Convex (Dev y Prod) con valores diferentes.

## 1. Configurar Entorno de Desarrollo (Local)
Tu entorno local (`dev:quirky-puma-993`) seguirá usando el dominio de prueba de Clerk.

Ejecuta este comando en tu terminal:
```bash
npx convex env set CLERK_ISSUER_URL "https://bold-bullfrog-16.clerk.accounts.dev"
```

## 2. Configurar Entorno de Producción (Vercel)
Tu entorno de producción (`prod:glad-sandpiper-217`) debe usar el dominio de Producción de Clerk (el que soporta cookies en `.com.co`).

### Paso A: Obtener el Issuer de Producción
1. Ve a **Clerk Dashboard > Configure > API Keys**.
2. Asegúrate de estar en modo **Production** (toggle arriba).
3. Busca el campo **"Issuer"** (suele ser `https://clerk.coinestate.com.co` o similar). Copialo.

### Paso B: Configurar en Convex Producción
Ejecuta este comando (reemplaza LA_URL_QUE_COPIASTE):

```bash
npx convex env set CLERK_ISSUER_URL "LA_URL_QUE_COPIASTE" --prod
```

## 3. Resumen del Flujo
Ahora el sistema funciona así automáticamente:

| Entorno | Auth Config | Variable `CLERK_ISSUER_URL` |
|---------|-------------|-----------------------------|
| **Local** | Usa `.env` local y config de Dev | `...bold-bullfrog-16...` |
| **Producción** | Usa variables de Prod | `https://clerk.coinestate.com.co` |

✅ **Ventaja**: Ya no tienes que editar código antes de desplegar. El deploy es seguro y automático.
