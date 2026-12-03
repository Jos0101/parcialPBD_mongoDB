const express = require("express");
const { MongoClient } = require("mongodb");
require("dotenv").config();

const app = express();

app.use(express.json());
app.use(express.static("public"));

const client = new MongoClient(process.env.MONGODB_URL);

async function iniciarServidor() {
    try {
        await client.connect();

        const db = client.db(process.env.DB_NAME);
        app.locals.db = db;             

        console.log("Conectado a MongoDB Atlas");

        app.listen(process.env.PORT || 3000, "0.0.0.0", () => {
            console.log("Servidor ejecutándose en puerto 3000");
        });

    } catch (error) {
        console.error("Error de conexión:", error);
        process.exit(1);
    }
}

//RUTAS
app.use("/api/clientes", require("./routes/clientes"));
app.use("/api/envios", require("./routes/envios"));
app.use("/api/repartidores", require("./routes/repartidores"));
app.use("/api/pagos", require("./routes/pagos"));

iniciarServidor();

 