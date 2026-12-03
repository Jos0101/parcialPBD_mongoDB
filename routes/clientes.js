const express = require("express");
const router = express.Router();

const COLECCION = "clientes"; 
const DUI_REGEX = /^\d{8}-\d$/;
const TEL_REGEX = /^\d{4}-\d{4}$/;
const ID_CLIENTE = /^C\d{3}$/;

 
router.get("/ranking", async (req, res) => {
    try {
        const db = req.app.locals.db;
        const minEnvios = Number(req.query.min_envios) || 1;
        const limite = Number(req.query.limite) || 10;

        const resultados = await db.collection("envios").aggregate([
            {
                $group: {
                    _id: "$id_cliente",
                    cantidad_envios: { $sum: 1 },
                    costo_acumulado: { $sum: "$costo" }
                }
            },
            { $match: { cantidad_envios: { $gte: minEnvios } } },
            { $sort: { cantidad_envios: -1, costo_acumulado: -1 } },
            { $limit: limite },
            {
                $lookup: {
                    from: "clientes",
                    localField: "_id",
                    foreignField: "_id",
                    as: "cliente"
                }
            },
            { $unwind: "$cliente" },
            {
                $project: {
                    _id: 0,
                    id_cliente: "$_id",
                    nombre_completo: "$cliente.nombre_completo",
                    correo: "$cliente.correo",
                    departamento: "$cliente.direccion.departamento",
                    cantidad_envios: 1,
                    costo_acumulado: 1
                }
            }
        ]).toArray();

        res.json({ total: resultados.length, min_envios: minEnvios, resultados });

    } catch (error) {
        res.status(500).json({ error: "Error en el ranking de clientes" });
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
        if (!doc) return res.status(404).json({ error: "Cliente no encontrado" });
        res.json(doc);
    } catch (error) {
        res.status(500).json({ error: "Error al consultar" });
    }
});

// REGISTRAR
router.post("/", async (req, res) => {
    try {
        const db = req.app.locals.db;
        const { _id, nombre_completo, dui, telefono, correo, direccion } = req.body;

        if (!_id || !nombre_completo || !dui || !telefono || !correo ||
            !direccion || !direccion.departamento || !direccion.municipio) {
            return res.status(400).json({ error: "Datos inválidos" });
        }
        if (!ID_CLIENTE.test(_id)) {
            return res.status(400).json({ error: "ID invalido. Formato correcto: C001" });
        }

        const existe = await db.collection(COLECCION).findOne({ _id });
        if (existe) return res.status(409).json({ error: "El ID ya existe" });

        const duplicado = await db.collection(COLECCION).findOne({
            $or: [{ dui }, { correo }]
        });
        if (duplicado) {
            return res.status(409).json({
                error: duplicado.dui === dui
                    ? "Ya existe un cliente con ese DUI"
                    : "Ya existe un cliente con ese correo"
            });
        }

        if (!DUI_REGEX.test(dui)) {
            return res.status(400).json({ error: "DUI invalido" });
        }

        if (!TEL_REGEX.test(telefono)) {
            return res.status(400).json({ error: "Telefono invalido." });
        }
        const nuevo = {
            _id,
            nombre_completo,
            dui,
            telefono,
            correo,
            direccion: {
                departamento: direccion.departamento,
                municipio: direccion.municipio,
                colonia: direccion.colonia || "",
                detalle: direccion.detalle || ""
            },
            auditoria: [
                { fecha: new Date(), usuario: "admin", accion: "registro" }
            ]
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
        const { nombre_completo, dui, telefono, correo, direccion } = req.body;

        if (!nombre_completo || !dui || !telefono || !correo ||
            !direccion || !direccion.departamento || !direccion.municipio) {
            return res.status(400).json({ error: "Datos inválidos" });
        }
        if (!DUI_REGEX.test(dui)) {
            return res.status(400).json({ error: "DUI invalido. Formato correcto: 01234567-8" });
        }

        if (!TEL_REGEX.test(telefono)) {
            return res.status(400).json({ error: "Telefono invalido. Formato correcto: 7012-3456" });
        }

                const duplicado = await db.collection(COLECCION).findOne({
            _id: { $ne: req.params.id },
            $or: [{ dui }, { correo }]
        });
        if (duplicado) {
            return res.status(409).json({
                error: duplicado.dui === dui
                    ? "Ya existe otro cliente con ese DUI"
                    : "Ya existe otro cliente con ese correo"
            });
        }

        const resultado = await db.collection(COLECCION).updateOne(
            { _id: req.params.id },
            {
                $set: { nombre_completo, dui, telefono, correo, direccion },
                $push: {
                    auditoria: { fecha: new Date(), usuario: "admin", accion: "actualizacion" }
                }
            }
        );

        if (resultado.matchedCount === 0) {
            return res.status(404).json({ error: "Cliente no encontrado" });
        }
        res.json({ mensaje: "Cliente actualizado" });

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
            return res.status(404).json({ error: "Cliente no encontrado" });
        }
        res.json({ mensaje: "Cliente eliminado" });
    } catch (error) {
        res.status(500).json({ error: "Error al eliminar" });
    }
});

module.exports = router;