# Sprint 1 – StockGo

## Objetivo
Implementar y publicar una aplicación funcional que permita consultar el inventario y registrar movimientos de productos.

## Historias de usuario
- Como administrador, quiero iniciar sesión para acceder al sistema.
- Como encargado, quiero buscar productos por nombre o SKU para consultar sus existencias.
- Como encargado, quiero registrar entradas y salidas para mantener actualizado el stock.
- Como administrador, quiero consultar movimientos, proveedores y reportes para gestionar el inventario.

## Comparación con Figma
Se conservó la estructura del menú lateral, los colores, el panel general y la presentación del inventario. Se incorporaron funcionalidades de navegación, almacenamiento local y validación de movimientos.

## Pruebas y correcciones
En una revisión técnica inicial de 18 funcionalidades se identificaron 7 puntos por corregir. Se corrigieron Movimientos, Proveedores, Reportes, Notificaciones, Centro de ayuda, exportación CSV y persistencia de datos.

Se verificó una entrada de un producto que aumentó el stock de 18 a 19 unidades. Después de recargar la página, se conservó el cambio. Una salida posterior devolvió el stock a 18 unidades. También se comprobó que una salida superior al stock disponible fuera rechazada.

Estos resultados corresponden a pruebas técnicas asistidas por IA, no a una nueva evaluación con usuarios.

## Cierre del Sprint 1
Se publicó StockGo y se integró su código fuente en GitHub. El flujo principal funciona desde el navegador. La versión actual conserva los datos localmente; la sincronización entre dispositivos queda fuera del alcance de este sprint.

Aplicación: https://ship-decor-82931577.figma.site/
