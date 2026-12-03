const express = require("express");
const router = express.Router();

const COLECCION = "repartidores";
const TEL_REGEX = /^\d{4}-\d{4}$/;
const ID_REPARTIDOR = /^R\d{3}$/;
 
router.get("/disponibles", async (req, res) => {
    try {
        const db = req.app.locals.db;
        const { activo, departamento, municipio } = req.query;

        const filtro = {};

        // Disponibilidad: por defecto solo los activos
        filtro.activo = activo === undefined ? true : activo === "true";

        // $elemMatch obliga a que departamento y municipio esten en la MISMA zona
        const zona = {};
        if (departamento) zona.departamento = departamento;
        if (municipio) zona.municipios = municipio;
        if (Object.keys(zona).length > 0) {
            filtro.zonas_asignadas = { $elemMatch: zona };
        }

        const resultados = await db.collection(COLECCION)
            .find(filtro)
            .sort({ nombre: 1 })
            .toArray();

        res.json({ total: resultados.length, filtro_aplicado: filtro, resultados });

    } catch (error) {
        res.status(500).json({ error: "Error en la busqueda de repartidores" });
    }
});

 
router.get("/alto-volumen", async (req, res) => {
    try {
        const db = req.app.locals.db;
        const minEntregas = Number(req.query.min_entregas) || 1;

        const resultados = await db.collection("envios").aggregate([
            { $match: { estado: "entregado" } },
            {
                $group: {
                    _id: "$id_repartidor",
                    entregas: { $sum: 1 },
                    monto_total: { $sum: "$costo" }
                }
            },
            { $match: { entregas: { $gte: minEntregas } } },
            { $sort: { entregas: -1 } },
            {
                $lookup: {
                    from: "repartidores",
                    localField: "_id",
                    foreignField: "_id",
                    as: "repartidor"
                }
            },
            { $unwind: "$repartidor" },
            {
                $project: {
                    _id: 0,
                    id_repartidor: "$_id",
                    nombre: "$repartidor.nombre",
                    telefono: "$repartidor.telefono",
                    activo: "$repartidor.activo",
                    entregas: 1,
                    monto_total: 1
                }
            }
        ]).toArray();

        res.json({ total: resultados.length, min_entregas: minEntregas, resultados });

    } catch (error) {
        res.status(500).json({ error: "Error en la busqueda de alto volumen" });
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
        if (!doc) return res.status(404).json({ error: "Repartidor no encontrado" });
        res.json(doc);
    } catch (error) {
        res.status(500).json({ error: "Error al consultar" });
    }
});

// REGISTRAR
router.post("/", async (req, res) => {
    try {
        const db = req.app.locals.db;
        const { _id, nombre, licencia, telefono, activo, zonas_asignadas } = req.body;

        if (!_id || !nombre || !licencia || !telefono ||
            typeof activo !== "boolean" ||
            !Array.isArray(zonas_asignadas) || zonas_asignadas.length === 0) {
            return res.status(400).json({ error: "Datos invalidos" });
        }
        if (!ID_REPARTIDOR.test(_id)) {
            return res.status(400).json({ error: "ID invalido. Formato correcto: R001" });
        }

            if (!TEL_REGEX.test(telefono)) {
            return res.status(400).json({ error: "Telefono invalido. Formato correcto: 7012-3456" });
        }

        // Cada zona debe traer departamento y un arreglo de municipios
        const zonasValidas = zonas_asignadas.every(
            z => z.departamento && Array.isArray(z.municipios) && z.municipios.length > 0
        );
        if (!zonasValidas) {
            return res.status(400).json({ error: "Zonas asignadas invalidas" });
        }

        const existe = await db.collection(COLECCION).findOne({ _id });
        if (existe) return res.status(409).json({ error: "El ID ya existe" });

        const nuevo = { _id, nombre, licencia, telefono, activo, zonas_asignadas };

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
        const { nombre, licencia, telefono, activo, zonas_asignadas } = req.body;

        if (!nombre || !licencia || !telefono ||
            typeof activo !== "boolean" ||
            !Array.isArray(zonas_asignadas) || zonas_asignadas.length === 0) {
            return res.status(400).json({ error: "Datos invalidos" });
        }

            if (!TEL_REGEX.test(telefono)) {
            return res.status(400).json({ error: "Telefono invalido. Formato correcto: 7012-3456" });
        }

        const resultado = await db.collection(COLECCION).updateOne(
            { _id: req.params.id },
            { $set: { nombre, licencia, telefono, activo, zonas_asignadas } }
        );

        if (resultado.matchedCount === 0) {
            return res.status(404).json({ error: "Repartidor no encontrado" });
        }
        res.json({ mensaje: "Repartidor actualizado" });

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
            return res.status(404).json({ error: "Repartidor no encontrado" });
        }
        res.json({ mensaje: "Repartidor eliminado" });
    } catch (error) {
        res.status(500).json({ error: "Error al eliminar" });
    }
});

module.exports = router;