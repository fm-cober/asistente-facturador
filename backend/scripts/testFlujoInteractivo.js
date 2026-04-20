require("dotenv").config();

const readline = require("readline");
const {
  findProveedores,
  getTiposExpedientes,
  createExpedienteConProvId,
  getTiposComprobantes,
  getTiposAlicuotas,
  saveComprobanteExpediente,
  listComprobantesPorExpediente,
} = require("../src/services/expedientesService");

function pickFirstArray(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function pickExpId(resp) {
  if (typeof resp === "number") return resp;
  if (typeof resp?.data === "number") return resp.data;
  if (typeof resp?.expId === "number") return resp.expId;
  if (typeof resp?.mExpId === "number") return resp.mExpId;
  return null;
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function ask(question) {
  return new Promise((resolve) => {
    rl.question(question, (answer) => resolve(answer.trim()));
  });
}

async function confirmStep(message) {
  const answer = await ask(`${message} (s/n): `);
  if (answer.toLowerCase() !== "s") {
    console.log("⛔ Proceso cancelado por el usuario.");
    rl.close();
    process.exit(0);
  }
}

async function main() {
  console.log("======================================");
  console.log(" FLUJO INTERACTIVO GECROS - EXPEDIENTES");
  console.log("======================================\n");

  const proveedorSearch = await ask("Texto para buscar proveedor [cober]: ");
  const search = proveedorSearch || "cober";

  console.log(`\n🔎 Paso 1 - Buscando proveedores con: "${search}"...`);
  const proveedoresResp = await findProveedores(search);
  const proveedores = pickFirstArray(proveedoresResp);

  console.log("Respuesta cruda proveedores:");
  console.dir(proveedoresResp, { depth: null });

  console.log("\nListado normalizado de proveedores:");
  console.dir(proveedores, { depth: null });

  if (!proveedores.length) {
    throw new Error("No encontré proveedores.");
  }

  console.log("\nProveedores encontrados:");
  proveedores.forEach((p, index) => {
    console.log(
      `[${index}] provId=${p.provId ?? p.id ?? p.value ?? "?"} | ${JSON.stringify(p)}`
    );
  });

  const proveedorIndexInput = await ask("\nElegí el índice del proveedor a usar [0]: ");
  const proveedorIndex = proveedorIndexInput === "" ? 0 : Number(proveedorIndexInput);
  const proveedor = proveedores[proveedorIndex];

  if (!proveedor) {
    throw new Error("Índice de proveedor inválido.");
  }

  const provId = proveedor.provId ?? proveedor.id ?? proveedor.value;

  if (!provId) {
    throw new Error("No pude obtener provId.");
  }

  console.log(`\n✅ provId seleccionado: ${provId}`);

  await confirmStep("¿Querés continuar al paso 2 y traer tipos de expediente?");

  console.log("\n📂 Paso 2 - Trayendo tipos de expediente...");
  const tiposExpResp = await getTiposExpedientes();
  const tiposExp = pickFirstArray(tiposExpResp);

  console.log("Respuesta cruda tipos expediente:");
  console.dir(tiposExpResp, { depth: null });

  console.log("\nListado normalizado tipos expediente:");
  console.dir(tiposExp, { depth: null });

  if (!tiposExp.length) {
    throw new Error("No encontré tipos de expediente.");
  }

  console.log("\nTipos de expediente encontrados:");
  tiposExp.forEach((t, index) => {
    console.log(
      `[${index}] mTipoExpId=${t.tipoExpId ?? t.mTipoExpId ?? t.id ?? t.value ?? "?"} | ${JSON.stringify(t)}`
    );
  });

  const tipoExpIndexInput = await ask("\nElegí el índice del tipo de expediente [0]: ");
  const tipoExpIndex = tipoExpIndexInput === "" ? 0 : Number(tipoExpIndexInput);
  const tipoExp = tiposExp[tipoExpIndex];

  if (!tipoExp) {
    throw new Error("Índice de tipo expediente inválido.");
  }

const mTipoExpId =
  tipoExp.tipoExpId ??
  tipoExp.mTipoExpId ??
  tipoExp.id ??
  tipoExp.value;
  
  if (!mTipoExpId) {
    throw new Error("No pude obtener mTipoExpId.");
  }

  console.log(`\n✅ mTipoExpId seleccionado: ${mTipoExpId}`);

  const periodoInput = await ask("Ingresá el período AAAAMM [202603]: ");
  const periodo = periodoInput || "202603";

  const observacionesInput = await ask(
    "Observaciones para el expediente [Prueba automática expediente con proveedor]: "
  );
  const observaciones =
    observacionesInput || "Prueba automática expediente con proveedor";

  console.log("\nResumen antes de crear expediente:");
  console.log({
    provId,
    mTipoExpId,
    periodo,
    observaciones,
  });

  await confirmStep("¿Querés CREAR el expediente?");

  console.log("\n📝 Paso 3 - Creando expediente...");
  const expedienteResp = await createExpedienteConProvId({
    provId,
    mTipoExpId,
    observaciones,
    periodo,
  });

  console.log("Respuesta cruda expediente:");
  console.dir(expedienteResp, { depth: null });

  const expId = pickExpId(expedienteResp);

  if (!expId) {
    throw new Error("No pude obtener expId.");
  }

  console.log(`\n✅ expId creado: ${expId}`);

  await confirmStep("¿Querés continuar y traer tipos de comprobante?");

  console.log("\n🧾 Paso 4 - Trayendo tipos de comprobante...");
  const tiposCompResp = await getTiposComprobantes();
  const tiposComp = pickFirstArray(tiposCompResp);

  console.log("Respuesta cruda tipos comprobante:");
  console.dir(tiposCompResp, { depth: null });

  console.log("\nListado normalizado tipos comprobante:");
  console.dir(tiposComp, { depth: null });

  if (!tiposComp.length) {
    throw new Error("No encontré tipos de comprobante.");
  }

  console.log("\nTipos de comprobante encontrados:");
  tiposComp.forEach((t, index) => {
    console.log(
      `[${index}] tCompId=${t.tCompId ?? t.id ?? t.value ?? "?"} | ${JSON.stringify(t)}`
    );
  });

  const tipoCompIndexInput = await ask("\nElegí el índice del tipo de comprobante [0]: ");
  const tipoCompIndex = tipoCompIndexInput === "" ? 0 : Number(tipoCompIndexInput);
  const tipoComp = tiposComp[tipoCompIndex];

  if (!tipoComp) {
    throw new Error("Índice de tipo comprobante inválido.");
  }

  const tCompId = tipoComp.tCompId ?? tipoComp.id ?? tipoComp.value;

  if (!tCompId) {
    throw new Error("No pude obtener tCompId.");
  }

  console.log(`\n✅ tCompId seleccionado: ${tCompId}`);

  await confirmStep("¿Querés continuar y traer tipos de alícuotas?");

  console.log("\n💸 Paso 5 - Trayendo tipos de alícuotas...");
  const alicuotasResp = await getTiposAlicuotas();
  const alicuotas = pickFirstArray(alicuotasResp);

  console.log("Respuesta cruda alícuotas:");
  console.dir(alicuotasResp, { depth: null });

  console.log("\nListado normalizado alícuotas:");
  console.dir(alicuotas, { depth: null });

  if (!alicuotas.length) {
    throw new Error("No encontré alícuotas.");
  }

  console.log("\nAlícuotas encontradas:");
  alicuotas.forEach((a, index) => {
    console.log(
      `[${index}] ivaId=${a.ivaId ?? a.id ?? a.value ?? "?"} | ${JSON.stringify(a)}`
    );
  });

  const alicuotaIndexInput = await ask("\nElegí el índice de la alícuota [0]: ");
  const alicuotaIndex = alicuotaIndexInput === "" ? 0 : Number(alicuotaIndexInput);
  const alicuota = alicuotas[alicuotaIndex];

  if (!alicuota) {
    throw new Error("Índice de alícuota inválido.");
  }

  const ivaId = alicuota.ivaId ?? alicuota.id ?? alicuota.value;

  if (!ivaId) {
    throw new Error("No pude obtener ivaId.");
  }

  console.log(`\n✅ ivaId seleccionado: ${ivaId}`);

  const numeroCompInput = await ask("\nNúmero de comprobante [auto]: ");
  const numeroComp = numeroCompInput || String(Date.now()).slice(-8);

  const netoInput = await ask("Neto [1000]: ");
  const neto = netoInput ? Number(netoInput) : 1000;

  const ivaInput = await ask("IVA [210]: ");
  const iva = ivaInput ? Number(ivaInput) : 210;

  const totalInput = await ask("Total [1210]: ");
  const total = totalInput ? Number(totalInput) : 1210;

  const payloadComprobante = {
    expCompId: 0,
    expId,
    tCompId,
    letra: "A",
    suc: "0001",
    numeroComp,
    fechaComp: new Date().toISOString(),
    fechaVto: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    cuit: "30712345678",
    neto,
    iva,
    percepcionIva: 0,
    percepcionIB: 0,
    impuestosInternos: 0,
    otrosConceptos: 0,
    total,
    caE_COMP: null,
    caE_FechaVen: null,
    tEmision: "I",
    conceptosComp: [
      {
        expCompId: 0,
        conceptoNombre: "Prueba expediente Apollo",
        ivaId,
        neto,
        iva,
        total,
        ivaPorc: 21,
      },
    ],
  };

  console.log("\nResumen antes de guardar comprobante:");
  console.dir(payloadComprobante, { depth: null });

  await confirmStep("¿Querés GUARDAR el comprobante?");

  console.log("\n💾 Paso 6 - Guardando comprobante...");
  const comprobanteResp = await saveComprobanteExpediente(payloadComprobante);

  console.log("Respuesta cruda comprobante:");
  console.dir(comprobanteResp, { depth: null });

  await confirmStep("¿Querés listar los comprobantes del expediente?");

  console.log("\n📋 Paso 7 - Listando comprobantes del expediente...");
  const lista = await listComprobantesPorExpediente(expId);

  console.log("Lista de comprobantes:");
  console.dir(lista, { depth: null });

  console.log("\n✅ FLUJO OK");
  rl.close();
}

main().catch((err) => {
  console.error("\n❌ ERROR GENERAL:");
  console.error(err.response?.data || err.message || err);
  rl.close();
});