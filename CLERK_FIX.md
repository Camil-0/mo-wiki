# 🚨 Última Frontera: Las Cookies de Auth

Ya he solucionado:
1.  ✅ **"Version Mismatch"**: Implementé un "auto-healing" en el backend (`collab.ts`) que resuelve el bucle `editor=28, expected=7`.
2.  ✅ **Error de Tiptap**: Comenté la extensión duplicada para limpiar la consola.
3.  ✅ **Split Brain**: Ya subí los cambios al backend correcto (`glad-sandpiper-217`).

---

## 🛑 El Problema Restante: Cookies de Clerk

Tu consola grita:
`Cookie “__clerk_test_etld” has been rejected for invalid domain.`

Esto significa que **NUNCA vas a poder loguearte o guardar cambios** de forma fiable en `wiki.coinestate.com.co` usando claves de desarrollo (`pk_test_...`).

### ¿Por qué?
Las claves de desarrollo están diseñadas para `localhost` y dominios `.vercel.app`. Cuando usas un dominio custom real (`.com.co`), el navegador bloquea las cookies de desarrollo por seguridad (porque intentan setearse en `.clerk.accounts.dev`).

### 🛠️ La Solución Única y Definitiva

Tienes que hacer el "Switch to Production" en Clerk. No hay otra forma fiable.

1.  Ve a **Clerk Dashboard > API Keys**.
2.  Haz clic en el switch (toggle) que dice **"Development"** para cambiar a **"Production"**.
3.  Copia la `Publishable Key` (`pk_live_...`) y la `Secret Key` (`sk_live_...`).
4.  Ve a **Vercel > Settings > Environment Variables** y actualiza:
    *   `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` -> `pk_live_...`
    *   `CLERK_SECRET_KEY` -> `sk_live_...`
5.  **IMPORTANTE**: Ve a tu código local en `convex/auth.config.ts` y actualiza el dominio:
    ```typescript
    export default {
      providers: [
        {
          // Tienes que poner tu dominio de Clerk Production aqui
          // Lo encuentras en Clerk > Configure > Domains (ej: https://clerk.coinestate.com.co o el default de prod)
          domain: "https://clerk.coinestate.com.co", // OJO: Verificar URL exacta en Clerk
          applicationID: "convex",
        },
      ],
    };
    ```
6.  Haz `npx convex deploy` una última vez.

Si no haces esto, seguirás teniendo errores de auth aleatorios en el dominio custom.
