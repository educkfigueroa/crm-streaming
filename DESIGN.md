# DESIGN.md — CRM Streaming

Design system portable para la app. Define tokens, semántica de color, patrones de vista y decisiones de UI para que cualquier agente/editor genere cambios consistentes.

## 1. Fundamentos

- **Stack**: Next.js (App Router) + React + Tailwind CSS v4 + shadcn/base-ui + lucide-react.
- **Tema**: shadcn neutro (OKLCH), claro/oscuro con `dark:` variants. NO introducir colores raw hex/oklch sueltos; usar siempre clases tailwind (`bg-background`, `text-muted-foreground`, etc.) o tokens semánticos definidos abajo.
- **Tipografía**: SF Pro Display/Text (fallback system sans). Títulos semibold, cuerpo regular. Tamaños: `text-lg` títulos de diálogo, `text-sm` cuerpo, `text-xs` metadatos/labels.
- **Radio base**: `rounded-xl` para inputs, botones y contenedores; `rounded-2xl` para diálogos/cards grandes; `rounded-lg` para icon-buttons pequeños.
- **Alto estándar de controles**: `h-11` para inputs/selects, `h-9` para botones secundarios, `h-8` para icon-buttons y chips de estado.

## 2. Semántica de color (fixed)

Cada color tiene UN solo significado. No variar por sección.

| Rol | Clase canónica | Uso |
| --- | --- | --- |
| Accento de producto | `emerald` | marca, sidebar activo, logo, CTA primarios |
| Estado activo / éxito | `emerald` | badges "Activa", check, copiado |
| Estado por vencer | `amber` | días 3-10 huecos, badges "Por vencer" |
| Estado vencido / peligro | `red` | días 0-2, borrar, badges "Vencida" |
| Acción / info | `blue` | renovar, abrir, links sobre tablas |
| Marca secundaria (otro dominio) | `purple` | SOLO clientes (directorio) como identidad de bloque |
| Alerta de contenido | `orange` | avisos no-destructivos (renovación fallida, sin suscripción) |

**Regla anti-inconsistencia**:
- NUNCA mezclar `blue` y `purple` en una misma vista para lo mismo. Si una vista ya usa `purple`, su foco de inputs es `purple-500/30`; si usa `blue`, todo `blue-500/30`.
- NO usar `green-400/500` (Tailwind default) — texto e iconos "éxito/sí" van con `emerald`.
- El `red` es SOLO destrucción/vencimiento en serio; advertencias menores van `amber`.

## 3. Patrones de vista

### Filtros (FilterBar)
- Chips de estado con `active` (`bg-<color>-500/20 border-<color>-500/40 text-<color>-700 dark:text-<color>-300`) e `inactive` (`bg-<color>-500/5 text-muted-foreground border-transparent hover:bg-<color>-500/10`).
- Botón "Limpiar filtros" discreto solo cuando hay filtros activos.

### Tablas
- Filas homogéneas: mismo alto, `border-b border-border`, `hover:bg-accent/30`.
- Icon-buttons de acción: `h-7 w-7 rounded-lg hover:bg-<color>-500/10` con color de su semántica.
- Estado de suscripción: badge `bg-<color>-500/10 text-<color>-500 dark:text-<color>-400 border-<color>-500/20`.
- Perfiles: dots de 8px (`h-3 w-3` en filas, `h-3 w-3` en móvil) con `border-2` y tooltip.

### Drawer / detalle
- Contenido en columnas `grid grid-cols-2 gap-3` en desktop; stacked en móvil.
- Usar componente "drawer sheet" para detalles expandidos; nunca duplicar una tabla dentro de otra.

### Formularios (diálogos)
- `DialogContent max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl`.
- Secciones: bloques `rounded-xl border bg-accent/30 p-5` con encabezado de icono+label.
- Inputs: `h-11 rounded-xl bg-background border-border focus:border-<accent>-500/30 focus:ring-<accent>-500/10`.
- Header siempre con icon-badge 44px (`flex h-11 w-11 rounded-xl bg-<accent>-500/15`).
- **Estado**: al editar un objeto, el formulario SIEMPRE re-sincroniza/remonta según el objetivo (`key={open ? id : "closed"}`) — prohibido heredar valores del elemento anterior.

### Cards móvil (clientes)
- `border rounded-2xl bg-card` con acciones inline; mantener jerarquía nombre → subtítulo → datos.

## 4. Espaciado y layout

- `gap-3` entre controles horizontales; `space-y-4/5` vertical en secciones.
- Margen de página: `p-4 md:p-6`, contenedor max `max-w-7xl mx-auto`.
- Métricas/cabeceras de sección: icon-badge + título + descripción; no apilar textos.

## 5. Checklist de calidad (revisar antes de merge)

1. ¿Un solo acento por vista (blue **o** purple, no ambos)?
2. ¿`green` → `emerald` en cualquier éxito/sí?
3. ¿Todos los controles `h-11`/`rounded-xl` según patrón? 4. ¿Estados usan `emerald/amber/red` con su significado único?
5. ¿Formularios re-sincronizan al cambiar de objetivo?
6. ¿Dark mode verificado en la vista modificada?

## 6. Prohibido / obsoleto

- Clases raw de color hex (`bg-[#...]`), `text-[...]`, `shadow-[...]`.
- Nuevos colores en el tematizado de shadcn sin aprobación.
- `green-*`, `teal` como estado de éxito.
- Botones con `bg-emerald-600 hover:bg-emerald-700` en outputs de diálogos demasiado grandes si hay alternativas semánticas (`emerald` para primario, neutros para secundario).