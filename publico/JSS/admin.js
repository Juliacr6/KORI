// ===== Semana 8: Panel protegido de Kori Store =====
const formClave = document.getElementById('form-clave');
const estadoAdmin = document.getElementById('estado-admin');
const tabla = document.getElementById('tabla');
const filas = document.getElementById('filas');
const inputFiltroFecha = document.getElementById('filtro-fecha');

function celda(texto) {
  const td = document.createElement('td');
  td.textContent = texto ?? '';
  return td;
}

async function marcarAtendido(idPedido, claveActual) {
  const resp = await fetch(`/api/pedidos/${encodeURIComponent(idPedido)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${claveActual}`,
    },
  });
  if (resp.ok) {
    await cargarPedidos(claveActual);
  }
}

function dibujar(pedidos, claveActual) {
  filas.replaceChildren();
  const ordenados = [...pedidos].reverse();
  for (const p of ordenados) {
    const listaItems = Array.isArray(p.items) ? p.items : [];
    const productosTexto = listaItems
      .map((i) => `${i.cantidad} × ${i.nombre} (S/ ${Number(i.precio || 0).toFixed(2)})`)
      .join(', ');
    const estadoTexto = p.estado || 'pendiente';

    const tr = document.createElement('tr');
    const tdAccion = document.createElement('td');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-sm btn-marca';
    btn.textContent = estadoTexto === 'atendido' ? 'Atendido' : 'Marcar atendido';
    btn.disabled = estadoTexto === 'atendido';
    btn.setAttribute('aria-label', `Marcar pedido de ${p.nombre || 'cliente'} como atendido`);
    btn.addEventListener('click', () => marcarAtendido(p.id, claveActual));
    tdAccion.append(btn);

    tr.append(
      celda(p.fecha),
      celda(p.nombre),
      celda(p.celular),
      celda(productosTexto),
      celda('S/ ' + Number(p.total || 0).toFixed(2)),
      celda(estadoTexto),
      tdAccion
    );
    filas.append(tr);
  }
  tabla.hidden = pedidos.length === 0;
  estadoAdmin.textContent = `Hay ${pedidos.length} pedido(s).`;
}

async function cargarPedidos(claveActual) {
  const fecha = inputFiltroFecha ? inputFiltroFecha.value : '';
  const query = fecha ? `?fecha=${encodeURIComponent(fecha)}` : '';
  const respuesta = await fetch(`/api/pedidos${query}`, {
    headers: { Authorization: `Bearer ${claveActual}` },
  });
  if (!respuesta.ok) {
    tabla.hidden = true;
    filas.replaceChildren();
    estadoAdmin.textContent = 'Clave incorrecta. No se muestran datos.';
    return;
  }
  const datos = await respuesta.json();
  dibujar(datos, claveActual);
}

formClave.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const clave = document.getElementById('clave').value;
  try {
    await cargarPedidos(clave);
  } catch {
    estadoAdmin.textContent = 'No se pudo conectar con el servidor.';
  }
});
