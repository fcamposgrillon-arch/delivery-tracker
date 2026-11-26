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

Esto genera `electron-widget/dist/delivery-tracker-widget_<version>_amd64.deb`
(no se versiona en git, se regenera localmente; el nombre exacto del archivo
incluye la versión de `package.json`). Para instalarlo:

```bash
sudo apt install ./dist/delivery-tracker-widget_<version>_amd64.deb
```

> Si ya tenías una versión instalada y el `.deb` nuevo tiene el mismo número
> de versión, `apt` puede no detectar cambios y no reinstalar nada. Subí el
> campo `"version"` en `package.json` antes de generar un nuevo build, o
> hacé `sudo apt remove -y delivery-tracker-widget` antes de reinstalar.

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
- **Pestaña "📧"**: conectá tu Gmail para que los pedidos de PedidoYa se
  importen solos (ver abajo).

## Importación automática desde Gmail (PedidoYa)

El widget puede leer los mails de confirmación de PedidoYa
(`confirmacion@pedidosya.com`, "✅ ¡Ya confirmamos tu pedido!") y cargar el
restaurante y el costo automáticamente, sin tocar el formulario. Se conecta
por IMAP con una **contraseña de aplicación** de Google — nunca con tu
contraseña normal de la cuenta — y esa contraseña queda cifrada en disco
con el gestor de llaves del sistema (`safeStorage` de Electron: usa
gnome-keyring, KWallet o el backend equivalente de tu escritorio).

### Configuración (una sola vez)

1. Si todavía no tenés verificación en 2 pasos en tu cuenta de Google,
   activala en <https://myaccount.google.com/signinoptions/two-step-verification>.
2. Generá una contraseña de aplicación en
   <https://myaccount.google.com/apppasswords> (elegí "Otra" como app y
   ponele un nombre, ej. "Delivery Tracker"). Vas a ver un código de 16
   caracteres — copialo, no se vuelve a mostrar.
3. Confirmá que el acceso IMAP esté habilitado: en Gmail, ⚙️ → "Ver toda la
   configuración" → pestaña "Reenvío y POP/IMAP" → "Habilitar IMAP"
   (suele venir activado por defecto).
4. En el widget, pestaña **📧**, pegá tu correo y la contraseña de 16
   caracteres (no tu contraseña normal), y tocá "Conectar".

### Qué hace después de conectado

- Sincroniza automáticamente cada 10 minutos mientras el widget está
  abierto, y también al conectar y al tocar "Sincronizar ahora".
- Los pedidos importados quedan marcados con la etiqueta "📧 auto" en la
  lista. PedidoYa solo manda el mail de "empezó a prepararlo" (no uno de
  "entregado"), así que el widget asume que un pedido ya se entregó
  después de 3 horas y lo pasa solo a "Entregado" — podés corregirlo a
  mano en cualquier momento si hace falta.
- No se duplican: cada mail se identifica de forma estable y solo se
  importa una vez, incluso si lo volvés a sincronizar.
- Si ya cargaste un pedido a mano (mismo restaurante, mismo costo, dentro
  de una ventana de ±3 horas) y después llega el mail correspondiente, el
  widget no crea un segundo pedido — solo vincula ese mail al que ya
  tenías, sin pisar el estado o los datos que cargaste vos.
- Si tu sistema no tiene gnome-keyring/KWallet disponible, el botón
  "Conectar" va a mostrar un error en vez de guardar la contraseña sin
  cifrar — instalá uno de los dos para usar esta función.
- Desde la misma pestaña podés "Desconectar" en cualquier momento, lo que
  borra la contraseña guardada (no borra los pedidos ya importados).

## Datos

Se guardan en archivos JSON locales, separados de la PWA:

```
~/.config/delivery-tracker-widget/orders.json             # pedidos
~/.config/delivery-tracker-widget/gmail-credentials.json  # email + contraseña cifrada
```

## Personalizar el ícono de la bandeja

Por ahora reutiliza `assets/tray-icon.png` (el ícono de la PWA). Para uno
propio, reemplazá ese archivo por un PNG cuadrado (idealmente 32x32 o más,
Electron lo reescala a 22x22 para la bandeja).
