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

// Mapa de mTipoExpId → sectorId (refleja la configuración interna de Gecros)
const TIPO_EXP_SECTOR_MAP = {
  1:  1,  // Reintegros → Reintegros
  3:  3,  // Reintegros Bristol → Reintegros Bristol
  4:  8,  // Prestaciones Médicas Cobensil → Prestador
  5:  8,  // Prestaciones Medicas Bristol → Prestador
  6:  2,  // Proveedores Cobensil → Proveedores
  7:  2,  // Proveedores Bristol → Proveedores
  8:  8,  // Proveedores Healthnes → Prestador
  10: 10, // Declaracion Jurada → Archivo
  11: 8,  // Prestaciones Medicas Genesen → Prestador
  12: 8,  // Prestaciones Medicas Medicals → Prestador
  13: 8,  // Prestaciones Medicas Programa de Salud → Prestador
};

// Tipos de expediente que cargan sobre Origen del Prestador → deben informar OriId
const TIPOS_PRESTACION_MEDICA = new Set([4, 5, 8, 11, 12, 13]);
// Tipos de expediente que cargan sobre Proveedor → deben informar ProvId
const TIPOS_PROVEEDOR = new Set([6, 7]);

async function createExpedienteConProvId({ provId, oriId, mTipoExpId, tCompId, observaciones, periodo }) {
  const sectorId = TIPO_EXP_SECTOR_MAP[mTipoExpId] ?? null;

  // Determinar qué campo usar según el tipo de expediente
  let resolvedOriId = null;
  let resolvedProvId = null;

  if (TIPOS_PRESTACION_MEDICA.has(mTipoExpId)) {
    if (!oriId) {
      throw Object.assign(
        new Error("Este tipo de expediente (Prestación Médica) requiere OriId, pero no fue proporcionado."),
        { status: 400 }
      );
    }
    resolvedOriId = oriId;
  } else if (TIPOS_PROVEEDOR.has(mTipoExpId)) {
    if (!provId) {
      throw Object.assign(
        new Error("Este tipo de expediente (Proveedor) requiere ProvId, pero no fue proporcionado."),
        { status: 400 }
      );
    }
    resolvedProvId = provId;
  } else {
    // Otros tipos (Reintegros, Declaración Jurada, etc.)
    resolvedOriId = oriId || null;
    resolvedProvId = oriId ? null : (provId || null);
  }

  const payload = {
    benId: null,
    oriId: resolvedOriId,
    provId: resolvedProvId,
    mTipoExpId,
    sectorId,
    observaciones: observaciones ?? "",
    periodo: periodo ? periodo.replace("-", "") : periodo,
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

  console.log(`[Expediente creado] expId: ${expId} | expedienteNro: ${expedienteNro} | mTipoExpId: ${mTipoExpId} | tCompId: ${tCompId ?? "?"}`);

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

async function listExpedientesByPrestador({ provId, oriId }) {
  if (!provId && !oriId) {
    throw Object.assign(new Error("Debe proporcionar provId u oriId"), { status: 400 });
  }

  const params = {
    BenId: 0,
    ...(oriId ? { OriId: oriId } : { ProvId: provId }),
  };

  const { data } = await apiClient.get("/api/Expedientes", { params });
  const expedientes = Array.isArray(data) ? data : (data?.data || []);

  return expedientes
    .map((exp) => ({
      expId: Number(exp.expId) || 0,
      expedienteNro: exp.expedienteNro ?? null,
      tipoExp: exp.tipoExp ?? "",
      sectorNom: exp.sectorNom ?? "",
      sectorId: exp.sectorId ?? null,
      observaciones: exp.observaciones ?? null,
      puedeEliminar: Boolean(exp.puedeEliminar),
      fechaIngreso: exp.fechaIngreso ?? null,
      adjuntos: Array.isArray(exp.adjuntos) ? exp.adjuntos : [],
    }))
    .sort((a, b) => b.expId - a.expId);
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
  const comprobanteId = (typeof data === "object" && data !== null)
    ? (data.mCompId ?? data.compId ?? data.id ?? JSON.stringify(data))
    : data;
  console.log(`[Comprobante guardado] expId: ${payload.mExpId ?? payload.expId ?? "?"} | tCompId: ${payload.tCompId ?? "?"} | comprobanteId: ${comprobanteId}`);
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

  // Normalizar CUIL: eliminar guiones y espacios (acepta 20-12345678-9 o 20123456789)
  const cuilNormalizado = cuil ? cuil.replace(/[-\s]/g, "") : cuil;

  // 1. Buscar por nombre en el catálogo de proveedores
  const searchTerm = nombreCompleto || cuilNormalizado;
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
  if (cuilNormalizado) {
    try {
      const { data: allOrig } = await apiClient.get("/api/Origenes/OrigenesByCuitOrNombre", {
        params: { search: cuilNormalizado },
      });
      const origenes = Array.isArray(allOrig) ? allOrig : (allOrig?.data || []);
      const exactOri = origenes.find(o =>
        (o.cuit ?? "").replace(/[-\s]/g, "") === cuilNormalizado
      );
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
      cuil: cuilNormalizado || null,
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
        cuil: cuilNormalizado || null,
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
        cuil: cuilNormalizado || null,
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
  listExpedientesByPrestador,
  deleteExpediente,
  getTiposComprobantes,
  getTiposAlicuotas,
  uploadFile,
  saveComprobanteExpediente,
  listComprobantesPorExpediente,
};