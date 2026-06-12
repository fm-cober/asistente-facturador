const service = require("../services/expedientesService");
const { respond } = require("./_respond");

exports.findProveedores = (req, res) =>
  respond(service.findProveedores(req.query.search), res);

exports.getTiposExpedientes = (req, res) =>
  respond(service.getTiposExpedientes(), res);

exports.listExpedientesByPrestador = (req, res) =>
  respond(service.listExpedientesByPrestador(req.query), res);

exports.createExpedienteConProvId = (req, res) =>
  respond(service.createExpedienteConProvId(req.body), res);

exports.getTiposComprobantes = (req, res) =>
  respond(service.getTiposComprobantes(), res);

exports.getTiposAlicuotas = (req, res) =>
  respond(service.getTiposAlicuotas(), res);

exports.saveComprobanteExpediente = (req, res) =>
  respond(service.saveComprobanteExpediente(req.body), res);

exports.listComprobantesPorExpediente = (req, res) =>
  respond(service.listComprobantesPorExpediente(req.params.expId), res);

exports.deleteExpediente = (req, res) =>
  respond(service.deleteExpediente(req.params.expId), res);

exports.uploadFile = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ ok: false, message: "No se envió archivo" });
    const expId = req.params.expId;
    const result = await service.uploadFile(expId, req.file.buffer, req.file.originalname, req.file.mimetype);
    res.json({ ok: true, data: result });
  } catch (error) {
    const status = error.response?.status || 500;
    res.status(status).json({ ok: false, message: error.response?.data?.message || error.message });
  }
};

exports.findPrestadorByCuil = async (req, res) => {
  try {
    const result = await service.findPrestadorByCuil(req.body);
    res.json({ ok: true, data: result });
  } catch (error) {
    const status = error.status || 500;
    res.status(status).json({
      ok: false,
      message: error.message,
      opciones: error.opciones || null,
    });
  }
};
