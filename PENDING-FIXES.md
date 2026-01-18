# ✅ Checklist de Correcciones Pendientes

**Proyecto**: CoinEstate Wiki  
**Fecha**: 2026-01-18  
**Estado**: 2 correcciones pendientes (prioridad media/baja)

---

## 📋 Correcciones Pendientes

### 🟡 Media Prioridad

#### [ ] #3: Memoización de handlers en Scrum Board

**Archivo**: `components/scrum/scrum-board.tsx`  
**Líneas afectadas**: 209-311  
**Esfuerzo estimado**: 30 minutos  
**Impacto**: Performance con tableros grandes (>50 tarjetas)

**Handlers a memoizar**:
- `handleOpenAddCard` (línea 209)
- `handleCreateCard` (línea 215)
- `handleDeleteCard` (línea 241)
- `handleOpenAddStage` (línea 252)
- `handleCreateStage` (línea 259)
- `handleUpdateStage` (línea 294)
- `handleDeleteStage` (línea 303)

**Guía de implementación**:
```typescript
// Ejemplo para handleCreateCard
const handleCreateCard = useCallback(async () => {
  if (!newCardTitle.trim() || !addCardStageId) {
    toast.error("Por favor ingresa un título")
    return
  }

  setIsCreatingCard(true)
  try {
    await createCardMutation({
      boardId,
      stageId: addCardStageId,
      title: newCardTitle,
      assignees: [],
      tags: []
    })
    setAddCardDialogOpen(false)
    setNewCardTitle("")
    toast.success("Tarjeta creada")
  } catch (error) {
    console.error("Error creating card:", error)
    toast.error("Error al crear la tarjeta")
  } finally {
    setIsCreatingCard(false)
  }
}, [newCardTitle, addCardStageId, createCardMutation, boardId])
```

**Dependencias típicas**:
- Mutations de Convex
- Estados locales
- `boardId`
- Funciones toast

**Cómo verificar**:
1. Abrir React DevTools
2. Habilitar "Highlight updates when components render"
3. Interactuar con tarjetas sin modificarlas
4. Verificar que ScrumCard no se re-renderiza innecesariamente

---

### 🟢 Baja Prioridad

#### [ ] #6: Optimización de useDebouncedCallback

**Archivo**: `hooks/use-debounce.ts`  
**Líneas afectadas**: 21-49  
**Esfuerzo estimado**: 15 minutos  
**Impacto**: Mínimo - evita recreaciones del callback

**Problema actual**:
```typescript
// Línea 27-37
const debouncedCallback = useCallback(
  (...args: Parameters<T>) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }

    timeoutRef.current = setTimeout(() => {
      callback(...args)  // <-- callback como dependencia causa recreación
    }, delay)
  },
  [callback, delay]  // <-- problema aquí
)
```

**Solución recomendada**:
```typescript
export function useDebouncedCallback<T extends (...args: any[]) => any>(
  callback: T,
  delay: number
): (...args: Parameters<T>) => void {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const callbackRef = useRef(callback)

  // Mantener referencia actualizada al callback
  useEffect(() => {
    callbackRef.current = callback
  }, [callback])

  const debouncedCallback = useCallback(
    (...args: Parameters<T>) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }

      timeoutRef.current = setTimeout(() => {
        callbackRef.current(...args)  // <-- usar ref estable
      }, delay)
    },
    [delay]  // <-- solo delay como dependencia
  )

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  return debouncedCallback
}
```

**Cómo verificar**:
1. Agregar console.log en el callback del editor
2. Verificar que no se recrea en cada render
3. Confirmar que el debounce sigue funcionando correctamente

---

## 🎯 Cuando aplicar estas correcciones

### #3: Memoización de handlers
**Aplicar si**:
- Se reporta lag al arrastrar tarjetas
- El tablero tiene >50 tarjetas
- Se observan re-renders frecuentes en React DevTools

**Postergar si**:
- El tablero funciona fluidamente
- No hay quejas de performance
- Prioridad en otras features

### #6: useDebounce optimization
**Aplicar si**:
- Se está haciendo refactoring de hooks
- Se observan problemas de memoria
- Se quiere maximizar performance

**Postergar si**:
- No hay problemas observables
- Hay features más importantes
- Hook funciona correctamente

---

## 📊 Progreso

- [ ] #3: Memoización de handlers (Media prioridad)
- [ ] #6: useDebouncedCallback optimization (Baja prioridad)

**Total**: 0/2 completadas

---

## 🧪 Tests Recomendados

Después de aplicar las correcciones:

### Para #3:
```typescript
// Test: Verificar que los handlers no cambian entre renders
describe('ScrumBoard handlers memoization', () => {
  it('should not recreate handleCreateCard on re-render', () => {
    const { result, rerender } = renderHook(() => useScrumHandlers())
    const firstCallback = result.current.handleCreateCard
    rerender()
    const secondCallback = result.current.handleCreateCard
    expect(firstCallback).toBe(secondCallback)
  })
})
```

### Para #6:
```typescript
// Test: Verificar que el callback se mantiene estable
describe('useDebouncedCallback', () => {
  it('should not recreate callback when original callback changes', () => {
    const { result, rerender } = renderHook(
      ({ callback }) => useDebouncedCallback(callback, 1000),
      { initialProps: { callback: () => {} } }
    )
    const firstCallback = result.current
    rerender({ callback: () => {} })
    const secondCallback = result.current
    expect(firstCallback).toBe(secondCallback)
  })
})
```

---

## 📝 Notas

- Ambas correcciones son **optimizaciones**, no bugs críticos
- El código funciona correctamente sin ellas
- Aplicar solo si se observa impacto en la experiencia del usuario
- Priorizar nuevas features sobre estas optimizaciones

---

**Última actualización**: 2026-01-18 09:10
