require("dotenv").config();

const {
  findProveedores,
  getTiposExpedientes,
  getTiposComprobantes,
} = require("../src/services/expedientesService");

function pickArray(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

async function main() {
  console.log("=".repeat(60));
  console.log("  TEST DE CATALOGOS - Gecros API");
  console.log("=".repeat(60));

  // 1. Tipos de Expediente
  console.log("\n--- TIPOS DE EXPEDIENTE ---");
  try {
    const rawExp = await getTiposExpedientes();
    const tipos = pickArray(rawExp);
    console.log(`Total: ${tipos.length}`);
    tipos.forEach((t) => {
      const id = t.tipoExpId ?? t.mTipoExpId ?? t.id ?? "?";
      const nombre = t.nombre ?? t.descripcion ?? t.name ?? JSON.stringify(t);
      console.log(`  [${id}] ${nombre}`);
    });
  } catch (err) {
    console.error("ERROR:", err.message);
  }

  // 2. Tipos de Comprobante
  console.log("\n--- TIPOS DE COMPROBANTE ---");
  try {
    const rawComp = await getTiposComprobantes();
    const tipos = pickArray(rawComp);
    console.log(`Total: ${tipos.length}`);
    tipos.forEach((t) => {
      const id = t.tCompId ?? t.id ?? t.tipoCompId ?? "?";
      const nombre = t.nombre ?? t.descripcion ?? t.name ?? JSON.stringify(t);
      console.log(`  [${id}] ${nombre}`);
    });
  } catch (err) {
    console.error("ERROR:", err.message);
  }

  // 3. Prestadores (buscar por texto)
  const searchTerm = process.argv[2] || "cober";
  console.log(`\n--- PRESTADORES (búsqueda: "${searchTerm}") ---`);
  try {
    const rawProv = await findProveedores(searchTerm);
    const provs = pickArray(rawProv);
    console.log(`Total: ${provs.length}`);
    provs.slice(0, 20).forEach((p) => {
      const id = p.provId ?? p.ProvId ?? p.id ?? "?";
      const nombre = p.nombre ?? p.razonSocial ?? p.name ?? JSON.stringify(p);
      console.log(`  [provId: ${id}] ${nombre}`);
    });
    if (provs.length > 20) {
      console.log(`  ... y ${provs.length - 20} más`);
    }
  } catch (err) {
    console.error("ERROR:", err.message);
  }

  console.log("\n" + "=".repeat(60));
  console.log("  FIN");
  console.log("=".repeat(60));
}

main().catch(console.error);
