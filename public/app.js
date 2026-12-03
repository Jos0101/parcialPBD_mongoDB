const API = "/api";

/* ---------- utilidades ---------- */

async function api(ruta, opciones = {}) {
    const resp = await fetch(API + ruta, {
        headers: { "Content-Type": "application/json" },
        ...opciones
    });
    const datos = await resp.json();
    if (!resp.ok) throw new Error(datos.error || "Error en la peticion");
    return datos;
}

function avisar(id, mensaje, tipo) {
    const el = document.getElementById(id);
    el.textContent = mensaje;
    el.className = "aviso " + tipo;
    setTimeout(() => { el.textContent = ""; el.className = "aviso"; }, 4000);
}

function badge(valor, clase) {
    const c = clase || String(valor).replace("en ruta", "ruta").replace(/\s+/g, "");
    return `<span class="badge ${c}">${valor}</span>`;
}

function cod(valor) {
    return `<code>${valor}</code>`;
}

function vacio(msg) {
    return `<div class="vacio">${msg}</div>`;
}

function tabla(columnas, filas) {
    if (filas.length === 0) return vacio("Sin resultados para este filtro.");
    const thead = columnas.map(c => `<th>${c}</th>`).join("");
    const tbody = filas.map(f => `<tr>${f.map(c => `<td>${c}</td>`).join("")}</tr>`).join("");
    return `<table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table>`;
}

function fecha(valor) {
    if (!valor) return "-";
    return new Date(valor).toLocaleDateString("es-SV");
}

/* ---------- pestanas ---------- */

document.querySelectorAll(".tab").forEach(tab => {
    tab.addEventListener("click", () => {
        document.querySelectorAll(".tab").forEach(t => t.classList.remove("activo"));
        document.querySelectorAll(".panel").forEach(p => p.classList.remove("activo"));
        tab.classList.add("activo");
        document.getElementById(tab.dataset.panel).classList.add("activo");
    });
});

//CRUD CLIENTES

const formClientes = document.getElementById("form-clientes");
let editandoCliente = null;

async function cargarClientes() {
    const cont = document.getElementById("tabla-clientes");
    try {
        const datos = await api("/clientes");
        cont.innerHTML =
            `<p class="resumen">${datos.length} cliente(s) registrados</p>` +
            tabla(
                ["ID", "Nombre", "DUI", "Teléfono", "Correo", "Departamento", "Acciones"],
                datos.map(c => [
                    c._id,
                    c.nombre_completo,
                    c.dui,
                    c.telefono,
                    c.correo,
                    c.direccion ? c.direccion.departamento : "-",
                    `<button class="btn-mini" data-editar-cliente="${c._id}">Editar</button>
                     <button class="btn-mini peligro" data-borrar-cliente="${c._id}">Eliminar</button>`
                ])
            );
    } catch (e) {
        cont.innerHTML = vacio("No se pudo cargar: " + e.message);
    }
}

formClientes.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = new FormData(formClientes);
    const cuerpo = {
        _id: f.get("_id").trim().toUpperCase(),
        nombre_completo: f.get("nombre_completo").trim(),
        dui: f.get("dui").trim(),
        telefono: f.get("telefono").trim(),
        correo: f.get("correo").trim(),
        direccion: {
            departamento: f.get("departamento"),
            municipio: f.get("municipio").trim(),
            colonia: f.get("colonia").trim(),
            detalle: f.get("detalle").trim()
        }
    };

    try {
        if (editandoCliente) {
            await api("/clientes/" + editandoCliente, { method: "PUT", body: JSON.stringify(cuerpo) });
            avisar("aviso-clientes", "Cliente actualizado correctamente.", "ok");
        } else {
            await api("/clientes", { method: "POST", body: JSON.stringify(cuerpo) });
            avisar("aviso-clientes", "Cliente registrado correctamente.", "ok");
        }
        cancelarCliente();
        cargarClientes();
    } catch (e) {
        avisar("aviso-clientes", e.message, "error");
    }
});

function cancelarCliente() {
    formClientes.reset();
    editandoCliente = null;
    formClientes._id.readOnly = false;
}
document.getElementById("cancelar-clientes").addEventListener("click", cancelarCliente);

//CRUD ENVIOS
const formEnvios = document.getElementById("form-envios");
let editandoEnvio = null;

async function cargarEnvios() {
    const cont = document.getElementById("tabla-envios");
    try {
        const datos = await api("/envios");
        cont.innerHTML =
            `<p class="resumen">${datos.length} envío(s) registrados</p>` +
            tabla(
                ["ID", "Rastreo", "Cliente", "Repartidor", "Destino", "Costo", "Estado", "Acciones"],
                datos.map(e => [
                    e._id,
                    cod(e.codigo_rastreo),
                    cod(e.id_cliente),
                    cod(e.id_repartidor),
                    e.direccion_destino ? `${e.direccion_destino.departamento} / ${e.direccion_destino.municipio}` : "-",
                    "$" + e.costo,
                    badge(e.estado),
                    `<button class="btn-mini" data-editar-envio="${e._id}">Editar</button>
                     <button class="btn-mini peligro" data-borrar-envio="${e._id}">Eliminar</button>`
                ])
            );
    } catch (e) {
        cont.innerHTML = vacio("No se pudo cargar: " + e.message);
    }
}

formEnvios.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = new FormData(formEnvios);
    const cuerpo = {
        _id: f.get("_id").trim().toUpperCase(),
        codigo_rastreo: f.get("codigo_rastreo").trim(),
        id_cliente: f.get("id_cliente").trim().toUpperCase(),
        id_repartidor: f.get("id_repartidor").trim().toUpperCase(),
        id_ruta: f.get("id_ruta").trim().toUpperCase(),
        direccion_destino: {
            departamento: f.get("departamento"),
            municipio: f.get("municipio").trim(),
            colonia: f.get("colonia").trim(),
            detalle: f.get("detalle").trim()
        },
        peso_kg: Number(f.get("peso_kg")),
        costo: Number(f.get("costo")),
        estado: f.get("estado")
    };

    try {
        if (editandoEnvio) {
            await api("/envios/" + editandoEnvio, { method: "PUT", body: JSON.stringify(cuerpo) });
            avisar("aviso-envios", "Envio actualizado correctamente.", "ok");
        } else {
            await api("/envios", { method: "POST", body: JSON.stringify(cuerpo) });
            avisar("aviso-envios", "Envio registrado correctamente.", "ok");
        }
        cancelarEnvio();
        cargarEnvios();
    } catch (e) {
        avisar("aviso-envios", e.message, "error");
    }
});

function cancelarEnvio() {
    formEnvios.reset();
    editandoEnvio = null;
    formEnvios._id.readOnly = false;
}
document.getElementById("cancelar-envios").addEventListener("click", cancelarEnvio);


//CRUD REPARTIDORES
const formRepartidores = document.getElementById("form-repartidores");
let editandoRepartidor = null;

async function cargarRepartidores() {
    const cont = document.getElementById("tabla-repartidores");
    try {
        const datos = await api("/repartidores");
        cont.innerHTML =
            `<p class="resumen">${datos.length} repartidor(es) registrados</p>` +
            tabla(
                ["ID", "Nombre", "Licencia", "Teléfono", "Disponible", "Zonas asignadas", "Acciones"],
                datos.map(r => [
                    r._id,
                    r.nombre,
                    r.licencia,
                    r.telefono,
                    r.activo ? badge("Sí", "si") : badge("No", "no"),
                    (r.zonas_asignadas || [])
                        .map(z => `${z.departamento} (${(z.municipios || []).join(", ")})`)
                        .join("<br>") || "-",
                    `<button class="btn-mini" data-editar-repartidor="${r._id}">Editar</button>
                     <button class="btn-mini peligro" data-borrar-repartidor="${r._id}">Eliminar</button>`
                ])
            );
    } catch (e) {
        cont.innerHTML = vacio("No se pudo cargar: " + e.message);
    }
}

formRepartidores.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = new FormData(formRepartidores);
    const municipios = f.get("zona_municipios")
        .split(",")
        .map(m => m.trim())
        .filter(m => m.length > 0);

    const cuerpo = {
        _id: f.get("_id").trim().toUpperCase(),
        nombre: f.get("nombre").trim(),
        licencia: f.get("licencia").trim(),
        telefono: f.get("telefono").trim(),
        activo: f.get("activo") === "true",
        zonas_asignadas: [
            { departamento: f.get("zona_departamento"), municipios }
        ]
    };

    try {
        if (editandoRepartidor) {
            await api("/repartidores/" + editandoRepartidor, { method: "PUT", body: JSON.stringify(cuerpo) });
            avisar("aviso-repartidores", "Repartidor actualizado correctamente.", "ok");
        } else {
            await api("/repartidores", { method: "POST", body: JSON.stringify(cuerpo) });
            avisar("aviso-repartidores", "Repartidor registrado correctamente.", "ok");
        }
        cancelarRepartidor();
        cargarRepartidores();
    } catch (e) {
        avisar("aviso-repartidores", e.message, "error");
    }
});

function cancelarRepartidor() {
    formRepartidores.reset();
    editandoRepartidor = null;
    formRepartidores._id.readOnly = false;
}
document.getElementById("cancelar-repartidores").addEventListener("click", cancelarRepartidor);

// ---------- acciones de editar y borrar ----------

document.addEventListener("click", async (ev) => {
    const b = ev.target;

    // ----- CLIENTES -----
    if (b.dataset.editarCliente) {
        const c = await api("/clientes/" + b.dataset.editarCliente);
        formClientes._id.value = c._id;
        formClientes._id.readOnly = true;
        formClientes.nombre_completo.value = c.nombre_completo;
        formClientes.dui.value = c.dui;
        formClientes.telefono.value = c.telefono;
        formClientes.correo.value = c.correo;
        formClientes.departamento.value = c.direccion.departamento;
        formClientes.municipio.value = c.direccion.municipio;
        formClientes.colonia.value = c.direccion.colonia || "";
        formClientes.detalle.value = c.direccion.detalle || "";
        editandoCliente = c._id;
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    if (b.dataset.borrarCliente) {
        if (!confirm("Eliminar el cliente " + b.dataset.borrarCliente + "?")) return;
        try {
            await api("/clientes/" + b.dataset.borrarCliente, { method: "DELETE" });
            avisar("aviso-clientes", "Cliente eliminado.", "ok");
            cargarClientes();
        } catch (e) { avisar("aviso-clientes", e.message, "error"); }
    }

    // ----- ENVIOS -----
    if (b.dataset.editarEnvio) {
        const e = await api("/envios/" + b.dataset.editarEnvio);
        formEnvios._id.value = e._id;
        formEnvios._id.readOnly = true;
        formEnvios.codigo_rastreo.value = e.codigo_rastreo;
        formEnvios.id_cliente.value = e.id_cliente;
        formEnvios.id_repartidor.value = e.id_repartidor;
        formEnvios.id_ruta.value = e.id_ruta || "";
        formEnvios.departamento.value = e.direccion_destino.departamento;
        formEnvios.municipio.value = e.direccion_destino.municipio;
        formEnvios.colonia.value = e.direccion_destino.colonia || "";
        formEnvios.detalle.value = e.direccion_destino.detalle || "";
        formEnvios.peso_kg.value = e.peso_kg;
        formEnvios.costo.value = e.costo;
        formEnvios.estado.value = e.estado;
        editandoEnvio = e._id;
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    if (b.dataset.borrarEnvio) {
        if (!confirm("Eliminar el envio " + b.dataset.borrarEnvio + "?")) return;
        try {
            await api("/envios/" + b.dataset.borrarEnvio, { method: "DELETE" });
            avisar("aviso-envios", "Envio eliminado.", "ok");
            cargarEnvios();
        } catch (e) { avisar("aviso-envios", e.message, "error"); }
    }

    // ----- REPARTIDORES -----
    if (b.dataset.editarRepartidor) {
        const r = await api("/repartidores/" + b.dataset.editarRepartidor);
        formRepartidores._id.value = r._id;
        formRepartidores._id.readOnly = true;
        formRepartidores.nombre.value = r.nombre;
        formRepartidores.licencia.value = r.licencia;
        formRepartidores.telefono.value = r.telefono;
        formRepartidores.activo.value = String(r.activo);
        const z = (r.zonas_asignadas && r.zonas_asignadas[0]) || { departamento: "", municipios: [] };
        formRepartidores.zona_departamento.value = z.departamento;
        formRepartidores.zona_municipios.value = (z.municipios || []).join(", ");
        editandoRepartidor = r._id;
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    if (b.dataset.borrarRepartidor) {
        if (!confirm("Eliminar el repartidor " + b.dataset.borrarRepartidor + "?")) return;
        try {
            await api("/repartidores/" + b.dataset.borrarRepartidor, { method: "DELETE" });
            avisar("aviso-repartidores", "Repartidor eliminado.", "ok");
            cargarRepartidores();
        } catch (e) { avisar("aviso-repartidores", e.message, "error"); }
    }
});

//5 BUSQUEDAS 

function qs(obj) {
    const p = new URLSearchParams();
    Object.entries(obj).forEach(([k, v]) => {
        if (v !== "" && v !== null && v !== undefined) p.append(k, v);
    });
    const s = p.toString();
    return s ? "?" + s : "";
}

// 1 - Envios pendientes o en ruta
document.getElementById("btn-b1").addEventListener("click", async () => {
    const cont = document.getElementById("r-b1");
    try {
        const r = await api("/envios/buscar" + qs({
            estado: document.getElementById("b1-estado").value,
            departamento: document.getElementById("b1-departamento").value,
            costo_min: document.getElementById("b1-min").value,
            costo_max: document.getElementById("b1-max").value
        }));
        cont.innerHTML =
            `<p class="resumen">${r.total} resultado(s)</p>` +
            tabla(["ID", "Rastreo", "Cliente", "Destino", "Costo", "Estado", "Fecha de envío"],
                r.resultados.map(e => [
                    e._id, cod(e.codigo_rastreo), cod(e.id_cliente),
                    `${e.direccion_destino.departamento} / ${e.direccion_destino.municipio}`,
                    "$" + e.costo, badge(e.estado), fecha(e.fecha_envio)
                ]));
    } catch (e) { cont.innerHTML = vacio("Error: " + e.message); }
});

// 2 - Repartidores disponibles por zona
document.getElementById("btn-b2").addEventListener("click", async () => {
    const cont = document.getElementById("r-b2");
    try {
        const r = await api("/repartidores/disponibles" + qs({
            activo: document.getElementById("b2-activo").value,
            departamento: document.getElementById("b2-departamento").value,
            municipio: document.getElementById("b2-municipio").value.trim()
        }));
        cont.innerHTML =
            `<p class="resumen">${r.total} resultado(s)</p>` +
            tabla(["ID", "Nombre", "Teléfono", "Disponible", "Zonas asignadas"],
                r.resultados.map(x => [
                    x._id, x.nombre, x.telefono,
                    x.activo ? badge("Sí", "si") : badge("No", "no"),
                    (x.zonas_asignadas || [])
                        .map(z => `${z.departamento} (${(z.municipios || []).join(", ")})`)
                        .join("<br>")
                ]));
    } catch (e) { cont.innerHTML = vacio("Error: " + e.message); }
});

// 3 - Pagos que requieren revision
document.getElementById("btn-b3").addEventListener("click", async () => {
    const cont = document.getElementById("r-b3");
    try {
        const r = await api("/pagos/revision" + qs({
            estado: document.getElementById("b3-estado").value,
            metodo: document.getElementById("b3-metodo").value,
            monto_min: document.getElementById("b3-min").value,
            monto_max: document.getElementById("b3-max").value
        }));
        cont.innerHTML =
            `<p class="resumen">${r.total} resultado(s)</p>` +
            tabla(["ID", "Envío", "Monto", "Método", "Estado", "Fecha"],
                r.resultados.map(p => [
                    p._id, cod(p.id_envio), "$" + p.monto, p.metodo, badge(p.estado), fecha(p.fecha)
                ]));
    } catch (e) { cont.innerHTML = vacio("Error: " + e.message); }
});

// 4 - Ranking de clientes
document.getElementById("btn-b4").addEventListener("click", async () => {
    const cont = document.getElementById("r-b4");
    try {
        const r = await api("/clientes/ranking" + qs({
            min_envios: document.getElementById("b4-min").value,
            limite: document.getElementById("b4-limite").value
        }));
        cont.innerHTML =
            `<p class="resumen">${r.total} resultado(s)</p>` +
            tabla(["#", "ID", "Cliente", "Correo", "Departamento", "Envíos", "Costo acumulado"],
                r.resultados.map((c, i) => [
                    i + 1, cod(c.id_cliente), c.nombre_completo, c.correo,
                    c.departamento || "-", c.cantidad_envios, "$" + c.costo_acumulado
                ]));
    } catch (e) { cont.innerHTML = vacio("Error: " + e.message); }
});

// 5 - Repartidores con alto volumen
document.getElementById("btn-b5").addEventListener("click", async () => {
    const cont = document.getElementById("r-b5");
    try {
        const r = await api("/repartidores/alto-volumen" + qs({
            min_entregas: document.getElementById("b5-min").value
        }));
        cont.innerHTML =
            `<p class="resumen">${r.total} resultado(s)</p>` +
            tabla(["#", "ID", "Nombre", "Teléfono", "Disponible", "Entregas", "Monto total"],
                r.resultados.map((x, i) => [
                    i + 1, cod(x.id_repartidor), x.nombre, x.telefono,
                    x.activo ? badge("Sí", "si") : badge("No", "no"),
                    x.entregas, "$" + x.monto_total
                ]));
    } catch (e) { cont.innerHTML = vacio("Error: " + e.message); }
});

function formatearDUI(input) {
    input.addEventListener("input", () => {
        let v = input.value.replace(/\D/g, "").slice(0, 9);
        if (v.length > 8) v = v.slice(0, 8) + "-" + v.slice(8);
        input.value = v;
    });
}

function formatearTelefono(input) {
    input.addEventListener("input", () => {
        let v = input.value.replace(/\D/g, "").slice(0, 8);
        if (v.length > 4) v = v.slice(0, 4) + "-" + v.slice(4);
        input.value = v;
    });
}

formatearDUI(formClientes.dui);
formatearTelefono(formClientes.telefono);
formatearTelefono(formRepartidores.telefono);

//CARGA INICIAL
cargarClientes();
cargarEnvios();
cargarRepartidores();