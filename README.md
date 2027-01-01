# Gestor de cuentas

Aplicación móvil Expo para registrar gastos, ingresos y transferencias entre cuentas. Los datos se guardan en SQLite en el dispositivo.

## Inicio

Desde esta carpeta, instala las dependencias con `npm install` y ejecuta `npm start`. Abre el proyecto en Expo Go o en una compilación de desarrollo compatible con el SDK del proyecto.

Para abrir la versión web ejecuta `npm run web`. Si Metro estaba abierto durante la instalación de dependencias, detenlo con Ctrl+C y ejecuta `npx expo start --web --clear`.
a
## Uso

- El nombre de la cuenta abre el selector de cuentas. Total agrupa los saldos por moneda.
- El lápiz permite editar el nombre y el saldo actual de la cuenta.
- Las pestañas alternan gastos e ingresos. Los filtros permiten consultar día, semana, mes, año o un rango de fechas.
- El botón amarillo abre la pantalla de registro. Permite elegir categorías, fecha, etiquetas, comentario y hasta tres fotos. El recibo abre el historial, desde donde se puede editar o eliminar.
- El menú lateral abre Inicio, Cuentas, Gráficos, Transferencias, Categorías y Configuración.
- En Cuentas se pueden crear y editar cuentas, abrir el historial y registrar transferencias. Cada transferencia actualiza los saldos de origen y destino.
- Configuración permite cambiar el nombre del perfil, ocultar los saldos y elegir la cuenta inicial.
- Apariencia permite elegir el tema del sistema, claro u oscuro. La preferencia se guarda en SQLite.
- **Metas**, desde el menú lateral, muestra las metas configuradas y su avance. El botón + abre una pantalla para crear una meta de gasto por categoría. Cada meta tiene su propia frecuencia semanal o mensual y un límite en córdobas. La semana comienza el lunes.
- El lápiz abre la edición de una meta. Puedes introducir un monto, usar ajustes rápidos o aplicar el promedio de los cuatro períodos anteriores si hay historial. Inicio también muestra el gasto real frente al límite de cada meta.
- Importar y exportar abre una pantalla propia desde Cuentas o el menú. El historial de movimientos también tiene su propia pantalla.
- Para operaciones con monedas diferentes se solicitan los importes equivalentes. El resumen por categoría utiliza el equivalente en córdobas.

## Almacenamiento

La base `gestor-cuentas.db` contiene `accounts`, `categories`, `movements`, `movement_photos` y `settings`. Los importes se guardan como enteros en centavos. Una transferencia registra la cuenta de origen, la de destino y los importes en ambas monedas. Los saldos se calculan a partir del saldo inicial y los movimientos. En web, los datos se almacenan en el navegador y dependen de sus opciones de almacenamiento.

Las hojas Expenses, Income y Transfers del Excel de referencia describen los campos de fecha, categoría o cuentas, importes, monedas, etiquetas y comentario. El archivo recibido solo contiene encabezados, por lo que la aplicación inicia sin movimientos. Se crean las cuentas Billetera, Banpro y Lafice con saldo cero y categorías iniciales. El menú permite añadir categorías.

## Archivos Excel

La exportación genera Expenses, Income y Transfers. Cada hoja contiene un título del período en la primera fila y encabezados en la segunda. Expenses e Income usan Date and time, Category, Account, Amount in default currency, Default currency, Amount in account currency, Account currency, Transaction amount in transaction currency, Transaction currency, Tags y Comment. Transfers usa Date and time, Outgoing, Incoming, Amount in outgoing currency, Outgoing currency, Amount in incoming currency, Incoming currency y Comment.

La importación agrega cuentas y categorías desconocidas y omite movimientos idénticos a los existentes. Los saldos iniciales de cuentas existentes se conservan, salvo cuentas sin movimientos y con saldo inicial cero. Si una operación usa monedas distintas, incluye los importes equivalentes correspondientes. Una fila inválida cancela toda la importación. Las fotos de los movimientos no se incluyen en Excel.

La columna Account es opcional para gastos e ingresos. Si falta, se usa la cuenta seleccionada cuando coincide con la moneda, o la primera cuenta de esa moneda. Si no existe ninguna, se crea una cuenta para esa moneda. En transferencias sin destino se usa otra cuenta disponible. El formato no incluye saldos iniciales ni fotos.

## Verificación

`npm run typecheck` comprueba los tipos. `npm test` ejecuta pruebas de la base de datos y los períodos con Node 24.
