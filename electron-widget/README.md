# Delivery Tracker Widget (escritorio, Linux)

Widget de escritorio en Electron, independiente de la PWA (`index.html` en la
raíz del repo). Vive en la bandeja del sistema y muestra tus pedidos de
delivery: restaurante, plataforma, horario y estado, con su propio
almacenamiento local (no comparte datos con la PWA).

Estética: estilo "konbini japonés" — fondo claro/crema, colores pastel
(menta, coral, manteca), tarjetas blancas redondeadas con sombra suave,
toques kawaii con emojis. Luminoso y minimalista, sin gradientes ni glow.

## Requisitos

- Node.js 18+ y npm instalados en tu Linux.
- Un entorno de escritorio con soporte de bandeja del sistema. En GNOME
  necesitás la extensión **"AppIndicator and KStatusNotifierItem Support"**
  (disponible en extensions.gnome.org) para que el ícono aparezca en el
  top bar. KDE y XFCE lo soportan de forma nativa.

## Instalación y uso (modo desarrollo)

```bash
cd electron-widget
npm install
npm start
```

Se abre minimizado a la bandeja del sistema. Click en el ícono (o click
derecho → "Mostrar / Ocultar") para abrir/cerrar el panel flotante.

> Nota: en varios entornos Linux (GNOME/AppIndicator), el click izquierdo
> en el ícono de bandeja abre directamente el menú contextual en vez de
> disparar el evento de click. Si eso pasa en tu escritorio, usá siempre
> "Mostrar / Ocultar" del menú contextual.

## Instalar como app (.deb)

Para no depender de `npm start`, podés generar un paquete `.deb` instalable
con `electron-builder`:

```bash
cd electron-widget
npm install
npm run dist
```

Esto genera `electron-widget/dist/delivery-tracker-widget_1.0.0_amd64.deb`
(no se versiona en git, se regenera localmente). Para instalarlo:

```bash
sudo apt install ./dist/delivery-tracker-widget_1.0.0_amd64.deb
```

Después queda disponible como cualquier app instalada: aparece en el menú
de aplicaciones como "Delivery Tracker Widget" y se puede desinstalar con
`sudo apt remove delivery-tracker-widget`.

## Funciones

- **Pestaña "Últimos 5"**: los 5 pedidos más recientes, total gastado y
  cantidad de pedidos, más un formulario rápido para cargar uno nuevo
  (restaurante, plataforma, costo, estado).
- **Pestaña "Todos los pedidos"**: lista completa con búsqueda por
  restaurante, filtro por estado y por plataforma, cambio de estado en
  línea y borrado.
- Cada pedido guarda: restaurante/local, plataforma (PedidoYa, Rappi, Uber
  Eats, Directo, Otro), costo, horario del pedido, horario de entrega
  (se completa solo al marcar "Entregado") y estado (pendiente, en camino,
  entregado, demorado, cancelado).

## Datos

Se guardan en un archivo JSON local, separado de la PWA:

```
~/.config/delivery-tracker-widget/orders.json
```

## Personalizar el ícono de la bandeja

Por ahora reutiliza `assets/tray-icon.png` (el ícono de la PWA). Para uno
propio, reemplazá ese archivo por un PNG cuadrado (idealmente 32x32 o más,
Electron lo reescala a 22x22 para la bandeja).
