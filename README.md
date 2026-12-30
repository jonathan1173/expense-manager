# Gestor de cuentas

Aplicación móvil Expo para registrar gastos, ingresos y transferencias entre cuentas. Los datos se guardan en SQLite en el dispositivo.

## Inicio

Desde esta carpeta, instala las dependencias con `npm install` y ejecuta `npm start`. Abre el proyecto en Expo Go o en una compilación de desarrollo compatible con el SDK del proyecto.
a
## Uso

- El nombre de la cuenta abre el selector de cuentas. Total agrupa los saldos por moneda.
- El lápiz permite editar el nombre y el saldo actual de la cuenta.
- Las pestañas alternan gastos e ingresos. Los filtros permiten consultar día, semana, mes, año o un rango de fechas.
- El botón amarillo crea un movimiento. El recibo abre el historial, desde donde se puede editar o eliminar.
- El menú permite crear cuentas y categorías, registrar transferencias y editar cuentas.
- Para operaciones con monedas diferentes se solicitan los importes equivalentes. El resumen por categoría utiliza el equivalente en córdobas.

## Almacenamiento

La base `gestor-cuentas.db` contiene `accounts`, `categories`, `movements` y `settings`. Los importes se guardan como enteros en centavos. Una transferencia registra la cuenta de origen, la de destino y los importes en ambas monedas. Los saldos se calculan a partir del saldo inicial y los movimientos.

Las hojas Expenses, Income y Transfers del Excel de referencia describen los campos de fecha, categoría o cuentas, importes, monedas, etiquetas y comentario. El archivo recibido solo contiene encabezados, por lo que la aplicación inicia sin movimientos. Se crean las cuentas Billetera, Banpro y Lafice con saldo cero y categorías iniciales. El menú permite añadir categorías.

## Verificación

`npm run typecheck` comprueba los tipos. `npm test` ejecuta pruebas de la base de datos y los períodos con Node 24.
