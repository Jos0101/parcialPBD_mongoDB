const express = require("express");
const router = express.Router();

const COLECCION = "envios";
const ESTADOS = ["pendiente", "en ruta", "entregado", "devuelto"];
const ID_ENVIO       = /^E\d{3}$/;
const ID_CLIENTE     = /^C\d{3}$/;
const ID_REPARTIDOR  = /^R\d{3}$/;
const ID_RUTA        = /^RT\d{2}$/;

router.get("/buscar", async (req, res) => {
    try {
        const db = req.app.locals.db;
        const { estado, departamento, costo_min, costo_max } = req.query;

        const filtro = {};

        // Por defecto solo los que estan pendientes o en ruta
        filtro.estado = estado ? estado : { $in: ["pendiente", "en ruta"] };

        if (departamento) {
            filtro["direccion_destino.departamento"] = departamento;
        }

        if (costo_min || costo_max) {
            filtro.costo = {};
            if (costo_min) filtro.costo.$gte = Number(costo_min);
            if (costo_max) filtro.costo.$lte = Number(costo_max);
        }

        const resultados = await db.collection(COLECCION)
            .find(filtro)
            .sort({ costo: -1 })
            .toArray();

        res.json({ total: resultados.length, filtro_aplicado: filtro, resultados });

    } catch (error) {
        res.status(500).json({ error: "Error en la busqueda de envios" });
    }
});

// CONSULTAR TODOS
router.get("/", async (req, res) => {
    try {
        const db = req.app.locals.db;
        const datos = await db.collection(COLECCION).find({}).toArray();
        res.json(datos);
    } catch (error) {
        res.status(500).json({ error: "Error al consultar" });
    }
});

// CONSULTAR UNO
router.get("/:id", async (req, res) => {
    try {
        const db = req.app.locals.db;
        const doc = await db.collection(COLECCION).findOne({ _id: req.params.id });
        if (!doc) return res.status(404).json({ error: "Envio no encontrado" });
        res.json(doc);
    } catch (error) {
        res.status(500).json({ error: "Error al consultar" });
    }
});

// REGISTRAR
router.post("/", async (req, res) => {
    try {
        const db = req.app.locals.db;
        const {
            _id, codigo_rastreo, id_cliente, id_repartidor, id_ruta,
            direccion_destino, peso_kg, costo, estado
        } = req.body;

        if (!_id || !codigo_rastreo || !id_cliente || !id_repartidor ||
            !direccion_destino || !direccion_destino.departamento || !direccion_destino.municipio ||
            !Number.isFinite(Number(peso_kg)) || Number(peso_kg) <= 0 ||
            !Number.isFinite(Number(costo)) || Number(costo) < 0 ||
            !ESTADOS.includes(estado)) {
            return res.status(400).json({ error: "Datos invalidos" });
        }

                if (!ID_ENVIO.test(_id)) {
            return res.status(400).json({ error: "ID invalido. Formato correcto: E001" });
        }
        if (!ID_CLIENTE.test(id_cliente)) {
            return res.status(400).json({ error: "ID de cliente invalido. Formato correcto: C001" });
        }
        if (!ID_REPARTIDOR.test(id_repartidor)) {
            return res.status(400).json({ error: "ID de repartidor invalido. Formato correcto: R001" });
        }
        if (id_ruta && !ID_RUTA.test(id_ruta)) {
            return res.status(400).json({ error: "ID de ruta invalido. Formato correcto: RT01" });
        }

        // Integridad referencial: las referencias deben existir de verdad
        const cliente = await db.collection("clientes").findOne({ _id: id_cliente });
        if (!cliente) {
            return res.status(400).json({ error: "El cliente referenciado no existe" });
        }

        const repartidor = await db.collection("repartidores").findOne({ _id: id_repartidor });
        if (!repartidor) {
            return res.status(400).json({ error: "El repartidor referenciado no existe" });
        }

        const existe = await db.collection(COLECCION).findOne({ _id });
        if (existe) return res.status(409).json({ error: "El ID ya existe" });

        const nuevo = {
            _id,
            codigo_rastreo,
            id_cliente,
            id_repartidor,
            id_ruta: id_ruta || null,
            fecha_envio: new Date(),
            fecha_entrega: null,
            direccion_destino: {
                departamento: direccion_destino.departamento,
                municipio: direccion_destino.municipio,
                colonia: direccion_destino.colonia || "",
                detalle: direccion_destino.detalle || ""
            },
            peso_kg: Number(peso_kg),
            costo: Number(costo),
            estado,
            historial_estados: [{
                estado,
                fecha: new Date(),
                ubicacion: "Bodega central",
                comentario: "Registro inicial"
            }]
        };

        await db.collection(COLECCION).insertOne(nuevo);
        res.status(201).json(nuevo);

    } catch (error) {
        res.status(500).json({ error: "Error al registrar" });
    }
});

// ACTUALIZAR
router.put("/:id", async (req, res) => {
    try {
        const db = req.app.locals.db;
        const {
            id_repartidor, id_ruta, direccion_destino,
            peso_kg, costo, estado, ubicacion, comentario
        } = req.body;

        if (!ESTADOS.includes(estado) ||
            !Number.isFinite(Number(costo)) || Number(costo) < 0) {
            return res.status(400).json({ error: "Datos invalidos" });
        }

        const actual = await db.collection(COLECCION).findOne({ _id: req.params.id });
        if (!actual) return res.status(404).json({ error: "Envio no encontrado" });

        const cambios = { estado, costo: Number(costo) };
        if (id_repartidor) cambios.id_repartidor = id_repartidor;
        if (id_ruta) cambios.id_ruta = id_ruta;
        if (direccion_destino) cambios.direccion_destino = direccion_destino;
        if (peso_kg) cambios.peso_kg = Number(peso_kg);
        if (estado === "entregado") cambios.fecha_entrega = new Date();

        const actualizacion = { $set: cambios };

        // Si el estado cambio, se agrega al historial
        if (actual.estado !== estado) {
            actualizacion.$push = {
                historial_estados: {
                    estado,
                    fecha: new Date(),
                    ubicacion: ubicacion || "",
                    comentario: comentario || "Actualizacion de estado"
                }
            };
        }

        await db.collection(COLECCION).updateOne({ _id: req.params.id }, actualizacion);
        res.json({ mensaje: "Envio actualizado" });

    } catch (error) {
        res.status(500).json({ error: "Error al actualizar" });
    }
});

// ELIMINAR
router.delete("/:id", async (req, res) => {
    try {
        const db = req.app.locals.db;
        const resultado = await db.collection(COLECCION).deleteOne({ _id: req.params.id });
        if (resultado.deletedCount === 0) {
            return res.status(404).json({ error: "Envio no encontrado" });
        }
        res.json({ mensaje: "Envio eliminado" });
    } catch (error) {
        res.status(500).json({ error: "Error al eliminar" });
    }
});

module.exports = router;