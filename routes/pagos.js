const express = require("express");
const router = express.Router();

const COLECCION = "pagos";
const METODOS = ["tarjeta", "efectivo", "transferencia"];
const ESTADOS = ["pendiente", "aprobado", "rechazado"];
const ID_PAGO = /^P\d{3}$/;
const ID_ENVIO = /^E\d{3}$/;

 
router.get("/revision", async (req, res) => {
    try {
        const db = req.app.locals.db;
        const { estado, monto_min, monto_max, metodo } = req.query;

        const filtro = {};

        // "Requieren revision" = pendientes o rechazados
        filtro.estado = estado ? estado : { $in: ["pendiente", "rechazado"] };

        if (metodo) filtro.metodo = metodo;

        if (monto_min || monto_max) {
            filtro.monto = {};
            if (monto_min) filtro.monto.$gte = Number(monto_min);
            if (monto_max) filtro.monto.$lte = Number(monto_max);
        }

        const resultados = await db.collection(COLECCION)
            .find(filtro)
            .sort({ monto: -1 })
            .toArray();

        res.json({ total: resultados.length, filtro_aplicado: filtro, resultados });

    } catch (error) {
        res.status(500).json({ error: "Error en la busqueda de pagos" });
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
        if (!doc) return res.status(404).json({ error: "Pago no encontrado" });
        res.json(doc);
    } catch (error) {
        res.status(500).json({ error: "Error al consultar" });
    }
});

// REGISTRAR
router.post("/", async (req, res) => {
    try {
        const db = req.app.locals.db;
        const { _id, id_envio, monto, metodo, estado } = req.body;

        if (!_id || !id_envio ||
            !Number.isFinite(Number(monto)) || Number(monto) <= 0 ||
            !METODOS.includes(metodo) || !ESTADOS.includes(estado)) {
            return res.status(400).json({ error: "Datos invalidos" });
        }

        if (!ID_PAGO.test(_id)) {
            return res.status(400).json({ error: "ID invalido. Formato correcto: P001" });
        }
        if (!ID_ENVIO.test(id_envio)) {
            return res.status(400).json({ error: "ID de envio invalido. Formato correcto: E001" });
        }

        const existe = await db.collection(COLECCION).findOne({ _id });
        if (existe) return res.status(409).json({ error: "El ID ya existe" });

        // El envio referenciado debe existir
        const envio = await db.collection("envios").findOne({ _id: id_envio });
        if (!envio) return res.status(400).json({ error: "El envio referenciado no existe" });

        const nuevo = {
            _id,
            id_envio,
            monto: Number(monto),
            metodo,
            fecha: new Date(),
            estado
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
        const { id_envio, monto, metodo, estado } = req.body;

        if (!id_envio ||
            !Number.isFinite(Number(monto)) || Number(monto) <= 0 ||
            !METODOS.includes(metodo) || !ESTADOS.includes(estado)) {
            return res.status(400).json({ error: "Datos invalidos" });
        }

        const resultado = await db.collection(COLECCION).updateOne(
            { _id: req.params.id },
            { $set: { id_envio, monto: Number(monto), metodo, estado } }
        );

        if (resultado.matchedCount === 0) {
            return res.status(404).json({ error: "Pago no encontrado" });
        }
        res.json({ mensaje: "Pago actualizado" });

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
            return res.status(404).json({ error: "Pago no encontrado" });
        }
        res.json({ mensaje: "Pago eliminado" });
    } catch (error) {
        res.status(500).json({ error: "Error al eliminar" });
    }
});

module.exports = router;