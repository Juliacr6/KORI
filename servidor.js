// ===== 1. Módulos y configuración (Kori Store · Semanas 6, 7 y 8) =====
const express = require('express');
const fs = require('node:fs/promises');
const path = require('node:path');

const app = express();
const PUERTO = process.env.PUERTO || 3000;
const CLAVE_ADMIN = process.env.CLAVE_ADMIN;
const CARPETA_PUBLICA = path.join(__dirname, 'publico');
const ARCHIVO_PEDIDOS = path.join(__dirname, 'datos', 'pedidos.json');

// Catálogo base de Kori Store (precios oficiales calculados en el servidor)
const PRODUCTOS = [
  { id: 1, nombre: 'Polera Oversize (Hombre)', precio: 75.00 },
  { id: 2, nombre: 'Polera Oversize (Mujer)', precio: 75.00 },
  { id: 3, nombre: 'Polo Casual (Hombre)', precio: 45.00 },
  { id: 4, nombre: 'Polo Casual (Mujer)', precio: 45.00 },
  { id: 5, nombre: 'Peluche Eco “Kori”', precio: 50.00 },
  { id: 6, nombre: 'Taza Eco Protect', precio: 25.00 },
  { id: 7, nombre: 'Gorra Eco Kori', precio: 30.00 },
];

// Función de apoyo para escapar texto HTML y evitar inyección
function escapar(texto) {
  return String(texto ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function limpiarTextoComparacion(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[“”"'()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizarNombreProducto(nombre) {
  const limpio = String(nombre || '').trim();
  const directo = PRODUCTOS.find((p) => p.nombre === limpio);
  if (directo) return directo;

  const baseItem = limpio.split(' - ')[0];
  const normItem = limpiarTextoComparacion(baseItem);

  const encontrado = PRODUCTOS.find((p) => {
    const normProd = limpiarTextoComparacion(p.nombre);
    return (
      normItem === normProd ||
      normItem.startsWith(normProd) ||
      normProd.startsWith(normItem)
    );
  });
  if (encontrado) return encontrado;

  if (normItem.includes('polera oversize') && normItem.includes('hombre')) {
    return PRODUCTOS.find((p) => p.id === 1) || null;
  }
  if (normItem.includes('polera oversize') && normItem.includes('mujer')) {
    return PRODUCTOS.find((p) => p.id === 2) || null;
  }
  if (normItem.includes('polo casual') && normItem.includes('hombre')) {
    return PRODUCTOS.find((p) => p.id === 3) || null;
  }
  if (normItem.includes('polo casual') && normItem.includes('mujer')) {
    return PRODUCTOS.find((p) => p.id === 4) || null;
  }
  if (normItem.includes('peluche')) {
    return PRODUCTOS.find((p) => p.id === 5) || null;
  }
  if (normItem.includes('taza')) {
    return PRODUCTOS.find((p) => p.id === 6) || null;
  }
  if (normItem.includes('gorra')) {
    return PRODUCTOS.find((p) => p.id === 7) || null;
  }

  return null;
}

// ===== 2. Middleware: se ejecutan en orden, antes de las rutas =====
app.use((req, res, next) => {
  const hora = new Date().toLocaleTimeString('es-PE');
  console.log(hora, req.method, req.url);
  next();
});

// Límite básico de peticiones por minuto por IP para /api/pedidos (reto S7)
const intentosPorIp = new Map();
function limitarPedidos(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || 'desconocida';
  const ahora = Date.now();
  const ventanaMs = 60 * 1000;
  const maxPedidos = 15;
  const recientes = (intentosPorIp.get(ip) || []).filter((ts) => ahora - ts < ventanaMs);
  if (recientes.length >= maxPedidos) {
    return res.status(429).json({ error: 'Demasiados pedidos. Espera un minuto.' });
  }
  recientes.push(ahora);
  intentosPorIp.set(ip, recientes);
  next();
}

app.use(express.static(CARPETA_PUBLICA));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(express.json({ limit: '10kb' }));

// ===== 3. Funciones de apoyo: datos, validación y cálculo en servidor =====
async function leerPedidos() {
  try {
    return JSON.parse(await fs.readFile(ARCHIVO_PEDIDOS, 'utf8'));
  } catch {
    return [];
  }
}

async function guardarPedidos(pedidos) {
  await fs.mkdir(path.dirname(ARCHIVO_PEDIDOS), { recursive: true });
  await fs.writeFile(ARCHIVO_PEDIDOS, JSON.stringify(pedidos, null, 2));
}

function validarCliente(datos) {
  const errores = [];
  const nombre = String(datos?.nombre || '').trim();
  const celular = String(datos?.celular || datos?.telefono || '').replace(/\s/g, '');
  const fecha = String(datos?.fecha || '').trim();
  const consentimiento = datos?.consentimiento;

  if (nombre.length < 2) {
    errores.push('El nombre debe tener al menos 2 letras.');
  }
  if (!/^9\d{8}$/.test(celular)) {
    errores.push('El celular debe tener 9 dígitos y empezar con 9.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    errores.push('La fecha no es válida.');
  }
  if (consentimiento !== true && consentimiento !== 'on') {
    errores.push('Falta la autorización para usar los datos.');
  }
  return errores;
}

// El precio SIEMPRE sale de PRODUCTOS en el servidor, nunca de lo que envía el navegador
function revisarItems(items) {
  const errores = [];
  const lineas = [];
  if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
    return {
      errores: ['El pedido está vacío o es demasiado grande.'],
      lineas: [],
      total: 0,
    };
  }

  for (const item of items) {
    const productoBase = normalizarNombreProducto(item?.nombre);
    const cantidad = Number(item?.cantidad);
    if (!productoBase) {
      errores.push('Hay un producto que no existe en el catálogo de Kori Store.');
    } else if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 100) {
      errores.push(`La cantidad de ${productoBase.nombre} debe ser un entero de 1 a 100.`);
    } else {
      const etiqueta = String(item?.nombre || productoBase.nombre).trim();
      lineas.push({
        nombre: etiqueta,
        producto: productoBase.nombre,
        precio: productoBase.precio,
        cantidad,
      });
    }
  }

  const suma = lineas.reduce((acc, l) => acc + l.precio * l.cantidad, 0);
  const total = Math.round(suma * 100) / 100;
  return { errores, lineas, total };
}

function generarCodigoPedido(pedidosExistentes) {
  let maxNumero = 0;
  for (const p of pedidosExistentes || []) {
    const match = /^PED-(\d+)$/i.exec(String(p?.id || '').trim());
    if (match) {
      const num = Number(match[1]);
      if (num > maxNumero) maxNumero = num;
    }
  }
  const siguiente = String(maxNumero + 1).padStart(3, '0');
  return `PED-${siguiente}`;
}

function crearPedido(datos, carrito, pedidosExistentes = []) {
  return {
    id: generarCodigoPedido(pedidosExistentes),
    nombre: String(datos.nombre).trim(),
    celular: String(datos.celular || datos.telefono).replace(/\s/g, ''),
    fecha: String(datos.fecha).trim(),
    destino: String(datos.destino || '').trim(),
    direccion: String(datos.direccion || '').trim(),
    metodoPago: String(datos.metodoPago || datos.metodo_pago || '').trim(),
    items: carrito.lineas,
    total: carrito.total,
    estado: 'pendiente',
    recibido: new Date().toISOString(),
  };
}

// ===== 4. API pública: productos y resumen sin datos personales =====
app.get('/api/productos', (req, res) => {
  res.json(PRODUCTOS);
});

app.get('/api/productos/:id', (req, res) => {
  const id = Number(req.params.id);
  const producto = PRODUCTOS.find((p) => p.id === id);
  if (!producto) {
    return res.status(404).json({ error: 'Producto no encontrado.' });
  }
  res.json(producto);
});

app.get('/api/resumen', async (req, res) => {
  const pedidos = await leerPedidos();
  const conteo = {};
  for (const p of PRODUCTOS) {
    conteo[p.nombre] = 0;
  }
  for (const pedido of pedidos) {
    for (const item of pedido.items || []) {
      const base = normalizarNombreProducto(item.nombre);
      const clave = base ? base.nombre : item.nombre;
      conteo[clave] = (conteo[clave] || 0) + Number(item.cantidad || 0);
    }
  }
  res.json({ totalPedidos: pedidos.length, unidadesPorProducto: conteo });
});

// ===== 5. API de pedidos: registrar un carrito (Semana 8) =====
async function registrar(datos, items) {
  const carrito = revisarItems(items);
  const errores = [...validarCliente(datos), ...carrito.errores];
  if (errores.length > 0) {
    return { errores };
  }
  const pedidos = await leerPedidos();
  const pedido = crearPedido(datos, carrito, pedidos);
  pedidos.push(pedido);
  await guardarPedidos(pedidos);
  return { pedido };
}

app.post('/api/pedidos', limitarPedidos, async (req, res) => {
  const { errores, pedido } = await registrar(req.body, req.body?.items);
  if (errores) {
    return res.status(400).json({ errores });
  }
  res.status(201).json({
    id: pedido.id,
    total: pedido.total,
    items: pedido.items,
    mensaje: 'Pedido recibido en Kori Store.',
  });
});

// ===== 6. Ruta de formulario clásico /pedidos (compatibilidad Semana 6 y 7) =====
app.post('/pedidos', limitarPedidos, async (req, res) => {
  const items = [{ nombre: req.body?.producto, cantidad: req.body?.cantidad }];
  const { errores, pedido } = await registrar(req.body, items);
  if (errores) {
    return res.status(400).send('Revisa tu pedido: ' + escapar(errores.join(' ')));
  }
  res.status(201).send(
    `Pedido recibido. Gracias, ${escapar(pedido.nombre)}. Total: S/ ${pedido.total.toFixed(2)}.`
  );
});

// ===== 7. Control de acceso: solo personal autorizado lee o actualiza pedidos =====
function soloAdmin(req, res, next) {
  const enviada = req.get('Authorization') || '';
  if (!CLAVE_ADMIN || enviada !== `Bearer ${CLAVE_ADMIN}`) {
    return res.status(401).json({ error: 'No autorizado.' });
  }
  next();
}

app.get('/api/pedidos', soloAdmin, async (req, res) => {
  const pedidos = await leerPedidos();
  const fechaFiltro = req.query?.fecha ? String(req.query.fecha).trim() : '';
  if (fechaFiltro) {
    return res.json(pedidos.filter((p) => p.fecha === fechaFiltro));
  }
  res.json(pedidos);
});

app.patch('/api/pedidos/:id', soloAdmin, async (req, res) => {
  const pedidos = await leerPedidos();
  const idx = pedidos.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Pedido no encontrado.' });
  }
  pedidos[idx].estado = 'atendido';
  await guardarPedidos(pedidos);
  res.json(pedidos[idx]);
});

// ===== 8. Rutas inexistentes y manejador de errores =====
app.use(async (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Ruta no encontrada.' });
  }
  try {
    const html404 = await fs.readFile(path.join(CARPETA_PUBLICA, '404.html'));
    return res.status(404).type('html').send(html404);
  } catch {
    return res.status(404).type('html').send(
      `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>404 | Kori Store</title></head><body><h1>404 - Página no encontrada</h1><p><a href="/">Volver a Kori Store</a></p></body></html>`
    );
  }
});

app.use((err, req, res, next) => {
  const codigo = err.status || 500;
  if (codigo === 500) console.error(err);
  const mensajes = {
    400: 'El JSON no es válido.',
    413: 'Los datos son demasiado grandes.',
  };
  res.status(codigo).json({ error: mensajes[codigo] || 'Error en el servidor.' });
});

// ===== 9. Iniciar servidor (siempre al final) =====
app.listen(PUERTO, () => {
  console.log(`Kori Store servidor activo en http://localhost:${PUERTO}`);
});
