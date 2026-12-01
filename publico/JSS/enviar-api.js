// ===== Semana 8: Envío del pedido de Kori Store a la API con fetch =====
(function () {
  const form = document.getElementById('form-pedido');
  const mensajeResp = document.getElementById('mensaje-respuesta');
  if (!form || !mensajeResp) return;

  const boton = form.querySelector('button[type="submit"]');

  function mostrarMensajes(lineas, esError) {
    mensajeResp.replaceChildren();
    mensajeResp.className = esError ? 'text-danger fw-semibold mt-3 mb-0' : 'text-success fw-semibold mt-3 mb-0';
    for (const linea of lineas) {
      const p = document.createElement('p');
      p.className = 'mb-1';
      p.textContent = linea;
      mensajeResp.append(p);
    }
  }

  function obtenerItemsCarrito() {
    try {
      const guardados = JSON.parse(localStorage.getItem('kori_carrito')) || [];
      if (Array.isArray(guardados) && guardados.length > 0) {
        return guardados.map((item) => ({
          nombre: item.nombre,
          cantidad: Number(item.cantidad),
        }));
      }
    } catch {
      // Sin almacenamiento disponible
    }
    return [];
  }

  form.addEventListener('submit', async (evento) => {
    // Ejecutamos después de la validación visual existente
    setTimeout(async () => {
      const hayErrorVisible = Array.from(form.querySelectorAll('.is-invalid')).length > 0;
      const consentimiento = document.getElementById('consentimiento');
      if (hayErrorVisible || (consentimiento && !consentimiento.checked)) {
        return;
      }

      const items = obtenerItemsCarrito();
      if (items.length === 0) {
        mostrarMensajes(['Tu carrito está vacío. Añade productos del catálogo antes de enviar.'], true);
        return;
      }

      const payload = {
        nombre: document.getElementById('nombre')?.value || '',
        celular: document.getElementById('telefono')?.value || '',
        fecha: new Date().toISOString().slice(0, 10),
        destino: document.getElementById('destino')?.value || '',
        direccion: document.getElementById('direccion')?.value || '',
        metodoPago: document.getElementById('metodo-pago')?.value || '',
        consentimiento: Boolean(consentimiento?.checked),
        items,
      };

      if (boton) boton.disabled = true;
      mostrarMensajes(['Enviando tu pedido a Kori Store…'], false);

      try {
        const respuesta = await fetch('/api/pedidos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const cuerpo = await respuesta.json();
        if (!respuesta.ok) {
          mostrarMensajes(cuerpo.errores || [cuerpo.error || 'Error al registrar el pedido.'], true);
          if (boton) boton.disabled = false;
          return;
        }

        const totalTexto = 'S/ ' + Number(cuerpo.total || 0).toFixed(2);
        const detalleLineas = Array.isArray(cuerpo.items)
          ? cuerpo.items.map((i) => `• ${i.cantidad} × ${i.nombre} — S/ ${(Number(i.precio) * Number(i.cantidad)).toFixed(2)}`)
          : [];

        mostrarMensajes([
          `¡Pedido recibido! Código: ${cuerpo.id}. Total confirmado por el servidor: ${totalTexto}.`,
          ...detalleLineas,
          'Te contactaremos para coordinar la entrega y el apoyo a la conservación del Mono Choro de Cola Amarilla.',
        ], false);

        try {
          localStorage.removeItem('kori_carrito');
          localStorage.removeItem('kori_total');
          localStorage.removeItem('kori_pago');
        } catch {
          // Sin almacenamiento disponible
        }
        window.dispatchEvent(new Event('kori:carrito'));
        const btnVolver = document.getElementById('btn-volver-catalogo');
        if (btnVolver) btnVolver.classList.remove('d-none');
      } catch {
        mostrarMensajes(['No hay conexión con el servidor de Kori Store. Inténtalo de nuevo.'], true);
        if (boton) boton.disabled = false;
      }
    }, 0);
  });
})();
