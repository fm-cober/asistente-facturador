const { apiClient } = require("../config/apiClient");

async function findProveedores(search) {
  const { data } = await apiClient.get("/api/Taxonomy/FindProveedores", {
    params: { search },
  });
  return data;
}

async function getTiposExpedientes() {
  const { data } = await apiClient.get("/api/Expedientes/GetTiposExpedientes");
  return data;
}

async function createExpedienteConProvId({ provId, oriId, mTipoExpId, observaciones, periodo }) {
  const payload = {
    benId: null,
    oriId: oriId || null,
    provId: oriId ? null : provId,
    mTipoExpId,
    observaciones: observaciones ?? "",
    periodo,
  };

  const { data } = await apiClient.post("/api/Expedientes", payload);

  // Extraer expId de la respuesta (puede venir en distintos formatos)
  let expId = data;
  if (typeof data === "object" && data !== null) {
    expId = data.data ?? data.mExpId ?? data.expId ?? data;
  }
  expId = Number(expId);

  // Buscar el número real de expediente
  let expedienteNro = null;
  try {
    expedienteNro = await getExpedienteNro(expId);
  } catch (e) {
    console.error("No se pudo obtener expedienteNro:", e.message);
  }

  return { expId, expedienteNro };
}

async function getExpedienteNro(expId) {
  const { data } = await apiClient.get("/api/Expedientes", {
    params: { BenId: 0 },
  });
  const expedientes = Array.isArray(data) ? data : (data?.data || []);
  const found = expedientes.find((e) => e.expId === expId);
  if (!found) return null;
  return found.expedienteNro;
}

async function getTiposComprobantes() {
  const { data } = await apiClient.get("/api/Expedientes/TiposComprobantes");
  return data;
}

async function getTiposAlicuotas() {
  const { data } = await apiClient.get("/api/Expedientes/TiposAlicuotas");
  return data;
}

async function saveComprobanteExpediente(payload) {
  const { data } = await apiClient.post(
    "/api/Expedientes/SaveComprobanteExpediente",
    payload
  );
  return data;
}

async function listComprobantesPorExpediente(expId) {
  const { data } = await apiClient.get(
    `/api/Expedientes/ListaComprobantePorExpediente/${expId}`
  );
  return data;
}

/**
 * Buscar prestador por CUIL y/o nombre.
 * Estrategia: busca por nombre en FindProveedores, luego opcionalmente
 * valida contra OrigenesByCuitOrNombre si se proporciona CUIL.
 */
async function findPrestadorByCuil({ cuil, nombreCompleto }) {
  if (!cuil && !nombreCompleto) {
    throw Object.assign(new Error("Debe proporcionar CUIL o nombre"), { status: 400 });
  }

  // 1. Buscar por nombre en el catálogo de proveedores
  const searchTerm = nombreCompleto || cuil;
  const { data: provResults } = await apiClient.get("/api/Taxonomy/FindProveedores", {
    params: { search: searchTerm },
  });
  const proveedores = Array.isArray(provResults) ? provResults : [];

  if (proveedores.length === 0) {
    throw Object.assign(new Error("No se encontró ningún prestador con los datos ingresados"), { status: 404 });
  }

  // 2. Buscar oriId filtrando por CUIL exacto en Origenes
  let oriId = null;
  let origenMatch = null;
  if (cuil) {
    try {
      const { data: allOrig } = await apiClient.get("/api/Origenes/OrigenesByCuitOrNombre", {
        params: { search: cuil },
      });
      const origenes = Array.isArray(allOrig) ? allOrig : (allOrig?.data || []);
      const exactOri = origenes.find(o => o.cuit === cuil);
      if (exactOri) {
        oriId = exactOri.oriId;
        origenMatch = exactOri;
      }
    } catch { /* ignorar */ }
  }

  // 3. Si hay un solo proveedor, devolver
  if (proveedores.length === 1) {
    const p = proveedores[0];
    return {
      provId: Number(p.value2) || p.id,
      nombre: p.value1 || p.nombre || nombreCompleto,
      cuil: cuil || null,
      oriId,
    };
  }

  // 4. Múltiples resultados: intentar filtrar por nombre más preciso
  if (nombreCompleto) {
    const nombreLower = nombreCompleto.toLowerCase();
    const exact = proveedores.filter(p =>
      (p.value1 || "").toLowerCase().includes(nombreLower) ||
      nombreLower.includes((p.value1 || "").toLowerCase())
    );
    if (exact.length === 1) {
      const p = exact[0];
      return {
        provId: Number(p.value2) || p.id,
        nombre: p.value1 || p.nombre || nombreCompleto,
        cuil: cuil || null,
        oriId,
      };
    }
  }

  // 5. Si hay ori match, buscar coincidencia entre proveedores
  if (origenMatch) {
    const oriNombre = (origenMatch.value1 || origenMatch.nombre || "").toLowerCase();
    const match = proveedores.find(p =>
      (p.value1 || "").toLowerCase() === oriNombre
    );
    if (match) {
      return {
        provId: Number(match.value2) || match.id,
        nombre: match.value1 || match.nombre || nombreCompleto,
        cuil: cuil || null,
        oriId,
      };
    }
  }

  // 6. Ambigüedad: devolver error con las opciones
  const opciones = proveedores.slice(0, 10).map(p => ({
    provId: Number(p.value2) || p.id,
    nombre: p.value1 || p.nombre,
  }));
  const err = new Error(`Se encontraron ${proveedores.length} prestadores. Sea más específico.`);
  err.status = 409;
  err.opciones = opciones;
  throw err;
}

async function uploadFile(expId, fileBuffer, originalName, mimeType) {
  const FormData = require("form-data");
  const form = new FormData();
  form.append("file", fileBuffer, { filename: originalName, contentType: mimeType });
  const { data } = await apiClient.post(
    `/api/archivo/SaveArchivo?mExpId=${expId}`,
    form,
    { headers: form.getHeaders() }
  );
  return data;
}

async function deleteExpediente(expId) {
  const { data } = await apiClient.delete(`/api/AppBenef/Expedientes/${expId}`);
  return data;
}

module.exports = {
  findProveedores,
  findPrestadorByCuil,
  getTiposExpedientes,
  createExpedienteConProvId,
  deleteExpediente,
  getTiposComprobantes,
  getTiposAlicuotas,
  uploadFile,
  saveComprobanteExpediente,
  listComprobantesPorExpediente,
};