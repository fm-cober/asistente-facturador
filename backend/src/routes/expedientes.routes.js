const express = require("express");
const multer = require("multer");
const controller = require("../controllers/expedientes.controller");

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });
const router = express.Router();

router.get("/proveedores", controller.findProveedores);
router.get("/tipos-expedientes", controller.getTiposExpedientes);
router.get("/tipos-comprobantes", controller.getTiposComprobantes);
router.get("/tipos-alicuotas", controller.getTiposAlicuotas);
router.get("/mis-expedientes", controller.listExpedientesByPrestador);

router.post("/buscar-prestador", controller.findPrestadorByCuil);
router.post("/crear-expediente", controller.createExpedienteConProvId);
router.post("/guardar-comprobante", controller.saveComprobanteExpediente);

router.post("/:expId/upload", upload.single("file"), controller.uploadFile);
router.get("/:expId/comprobantes", controller.listComprobantesPorExpediente);
router.delete("/:expId", controller.deleteExpediente);

module.exports = router;