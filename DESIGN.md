# DESIGN.md — CRM Streaming

Sistema de diseño de la app, inspirado en iOS y macOS. Cualquier cambio de interfaz sigue estas reglas.

## 1. Principios

1. **Contenido primero.** Mucho aire, poca decoración: sin degradados, sin bordes gruesos, sin sombras de color.
2. **Primero el celular.** Cada pantalla se diseña para 390 px de ancho y luego se adapta a la computadora (60 % del uso es en el celular).
3. **Un solo acento.** El color de la paleta (`primary`) marca lo interactivo y lo activo. Los estados usan verde, ámbar y rojo, nada más.
4. **Respuesta inmediata.** Todo lo tocable reacciona al toque (`pressable` o el `scale` del botón).

## 2. Fundamentos

- **Stack:** Next.js 16 (App Router), React 19, Tailwind CSS 4, shadcn sobre base-ui, lucide-react.
- **Paleta:** `apple` por defecto (`src/lib/themes.ts`). Claro: fondo `#f2f2f7` con tarjetas blancas. Oscuro: negro real `#000` con tarjetas `#1c1c1e`. Nunca usar hex sueltos en componentes: siempre tokens (`bg-background`, `bg-card`, `text-muted-foreground`, `bg-primary`…).
- **Tipografía:** SF Pro (fuente del sistema). Escala:
  - `text-large-title` (34 px, bold): título de página, solo vía `<PageTitle>`.
  - `text-title-2` (22 px, bold): títulos de sección grandes.
  - `text-headline` (17 px, semibold): título de tarjeta o de hoja.
  - `text-sm` (14 px): cuerpo. `text-footnote` (13 px): subtítulos y metadatos.
  - Números siempre con `tabular-nums`.
- **Radios:** `rounded-xl` controles e inputs, `rounded-2xl` tarjetas y diálogos, `rounded-full` botones de ícono y chips.
- **Tamaño táctil:** mínimo 44 px. Inputs `h-11`; botones de ícono `h-9 w-9 rounded-full`.
- **Iconos:** lucide con `strokeWidth={1.8}` para parecerse a SF Symbols.

## 3. Materiales y profundidad

| Clase | Uso |
| --- | --- |
| `material-bar` | Barra superior y barra de pestañas (translúcida con desenfoque) |
| `material-thick` | Menús y paneles flotantes |
| `material-thin` | Barra lateral de escritorio |
| `shadow-card` | Tarjetas (sombra casi invisible en claro, ninguna en oscuro) |
| `hairline-t` / `hairline-b` | Separadores de 0,5 px |

En modo oscuro la profundidad la dan los grises por capas (`background` → `card` → `secondary`), no las sombras.

## 4. Color semántico

| Rol | Color | Uso |
| --- | --- | --- |
| Acento / interactivo | `primary` | Botón principal, pestaña activa, enlaces, foco |
| Activo / éxito | `emerald` | Suscripción activa, confirmaciones |
| Por vencer | `amber` | Vence en 3 a 10 días |
| Vencido / peligro | `red` | Vencida, borrar |
| Información | `blue` | Datos neutros (cuentas, servidores) |

- No usar `purple`, `orange`, `teal` ni `green-*` en componentes nuevos. Los que quedan se retiran al rehacer cada pantalla.
- Fondo de un estado: `bg-<color>-500/10`; texto: `text-<color>-600 dark:text-<color>-400`.

## 5. Estructura de la app

- **Celular:** barra superior translúcida (`Header`) + contenido + barra de pestañas inferior (`TabBar`) con Inicio, Suscripciones, Clientes y Cuentas. Configuración se abre con el engranaje de la barra superior.
- **Computadora:** barra lateral translúcida (`Sidebar`) + barra superior + contenido centrado (`max-w-6xl`).
- **Título de página:** siempre `<PageTitle title subtitle actions>`. Al hacer scroll, el título pasa en pequeño a la barra superior.
- **Scroll:** el contenedor con scroll es `#app-scroll`. No crear otros contenedores con scroll vertical a pantalla completa.
- **Diálogos:** en el celular se muestran como hoja inferior con asa (automático en `DialogContent`); en la computadora, centrados.
- **Navegación:** los enlaces de pestañas usan `transitionFor()` (`components/shared/nav.ts`) para la animación de avance o retroceso.

## 6. Patrones

### Tarjetas
`Card` ya trae `rounded-2xl bg-card shadow-card`. No añadir `border` ni `hover:shadow-lg`.

### Formularios
- Inputs rellenos: `bg-secondary`, sin borde; al enfocar pasan a `bg-card` con anillo suave del acento.
- Al editar un objeto, el formulario se remonta según el objetivo (`key={open ? id : "closed"}`): prohibido heredar valores del elemento anterior.

### Listas
- En el celular, listas agrupadas (filas de 44 px o más, separadas por `hairline`) en vez de tablas anchas.
- Acciones de fila: deslizar (`SwipeableRow`) en el celular, botones de ícono en la computadora.

## 7. Checklist antes de subir un cambio

1. ¿Se ve bien a 390 px y en modo oscuro?
2. ¿Usa solo tokens y la escala tipográfica?
3. ¿Un solo acento y colores de estado con su significado?
4. ¿Todo lo tocable mide 44 px o más y reacciona al toque?
5. ¿El título de la página usa `<PageTitle>`?
