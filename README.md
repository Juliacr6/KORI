# Kori Store (Semanas 6, 7 y 8)

Tienda web y API RESTful de **Kori Store** para la conservación del Mono Choro de Cola Amarilla.

## Cómo ejecutarlo
1. Instala las dependencias:
   ```bash
   npm install
   ```
2. Copia `.env.example` como `.env` y define una clave segura:
   ```bash
   cp .env.example .env
   ```
3. Inicia el servidor en desarrollo:
   ```bash
   npm run dev
   ```
4. Abre `http://localhost:3000` en tu navegador.

## Rutas de la API
| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| GET | `/api/productos` | Pública | Lista de productos y precios oficiales de Kori Store |
| GET | `/api/productos/:id` | Pública | Detalle de un producto o `404` si no existe |
| GET | `/api/resumen` | Pública | Unidades pedidas por producto sin datos personales |
| POST | `/api/pedidos` | Pública (validada) | Valida datos y carrito, recalcula el total en el servidor y guarda el pedido |
| GET | `/api/pedidos` | Solo con clave | Requiere `Authorization: Bearer <CLAVE_ADMIN>` (`401` si falta o es inválida) |
| PATCH | `/api/pedidos/:id` | Solo con clave | Marca un pedido como `atendido` |

## Decisiones de accesibilidad y ética
- **Accesibilidad:** Uso de etiquetas `<label>` asociadas a cada campo, anuncios dinámicos mediante `role="status"` y `aria-live="polite"`, encabezados de tabla con `scope="col"` y navegación accesible por teclado.
- **Ética y privacidad (Ley N.° 29733):** Se solicita consentimiento explícito, se protege la consulta de datos de clientes mediante `soloAdmin` y variables de entorno (`.env`), y se excluyen `node_modules/`, `datos/` y `.env` del repositorio/entrega.
