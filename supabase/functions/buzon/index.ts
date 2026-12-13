// Bústia de l'agent del correu.
// El repo és públic, així que l'agent xifra el que envia (factures, tasques, avisos) amb la clau pública
// d'aquesta funció; només aquesta funció ho pot llegir.
// - GET  → clau pública (la crea la primera vegada).
// - POST {k, iv, d} des de GitHub Actions (OIDC) → desa despeses, tasques i avisos.
import { admin, configGet, configSet, cors, esGithubActions, json } from "../_shared/comun.ts";

const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
const de64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const ALG = { name: "RSA-OAEP", hash: "SHA-256" };

async function claves() {
  let pub = await configGet("buzon_publica");
  let priv = await configGet("buzon_privada");
  if (!pub || !priv) {
    const kp = await crypto.subtle.generateKey({ ...ALG, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, true, ["encrypt", "decrypt"]);
    priv = b64(await crypto.subtle.exportKey("pkcs8", kp.privateKey));
    const spki = b64(await crypto.subtle.exportKey("spki", kp.publicKey));
    pub = "-----BEGIN PUBLIC KEY-----\n" + spki.match(/.{1,64}/g)!.join("\n") + "\n-----END PUBLIC KEY-----\n";
    await configSet("buzon_privada", priv);
    await configSet("buzon_publica", pub);
  }
  return { pub, priv };
}

const CATS = ["material", "herramienta", "transporte", "subcontrata", "otros"];
const num = (v: unknown) => (v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Math.round(Number(v) * 100) / 100);
const txt = (v: unknown, n = 300) => (v === null || v === undefined ? null : String(v).slice(0, n));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    if (req.method === "GET") return new Response((await claves()).pub, { headers: { ...cors, "Content-Type": "text/plain" } });
    if (!(await esGithubActions(req))) return json({ error: "NO_AUTORIZADO" }, 401);
    const { k, iv, d } = await req.json();
    const { priv } = await claves();
    const clavePriv = await crypto.subtle.importKey("pkcs8", de64(priv), ALG, false, ["decrypt"]);
    const aesRaw = await crypto.subtle.decrypt(ALG, clavePriv, de64(k));
    const aes = await crypto.subtle.importKey("raw", aesRaw, "AES-GCM", false, ["decrypt"]);
    const plano = await crypto.subtle.decrypt({ name: "AES-GCM", iv: de64(iv) }, aes, de64(d));
    const p = JSON.parse(new TextDecoder().decode(plano));
    const db = admin();
    const res = { gastos: 0, gastos_repetidos: 0, tareas: 0, avisos: 0, errores: [] as string[] };

    const { data: obras } = await db.from("obras").select("id,titulo,cliente").neq("estado", "cancelada");
    const buscarObra = (pista: unknown) => {
      if (!pista) return null;
      const q = String(pista).toLowerCase();
      const c = (obras ?? []).filter((o) => [o.titulo, o.cliente].some((x) => x && (x.toLowerCase().includes(q) || q.includes(x.toLowerCase()))));
      return c.length === 1 ? c[0].id : null;
    };

    for (const g of (p.gastos ?? []).slice(0, 50)) {
      const total = num(g.total) ?? (num(g.base) !== null ? Math.round(((num(g.base) ?? 0) + (num(g.iva) ?? 0)) * 100) / 100 : null);
      if (total === null) { res.errores.push("Gasto sin importe: " + (g.proveedor ?? "")); continue; }
      const fila = {
        fecha: /^\d{4}-\d{2}-\d{2}$/.test(g.fecha ?? "") ? g.fecha : new Date().toISOString().slice(0, 10),
        proveedor: txt(g.proveedor, 120), concepto: txt(g.concepto, 300),
        categoria: CATS.includes(g.categoria) ? g.categoria : "material",
        base: num(g.base), iva: num(g.iva), total, enlace: txt(g.enlace, 500), numero_factura: txt(g.numero_factura, 80),
        obra_id: buscarObra(g.obra), origen: "correo", autor: "Agente del correo",
      };
      const { error } = await db.from("gastos").insert(fila);
      if (error) { if (error.code === "23505") res.gastos_repetidos++; else res.errores.push(error.message); continue; }
      res.gastos++;
      await db.from("avisos").insert({ area: "administracion", titulo: `Factura guardada: ${fila.proveedor ?? "proveedor"} · ${String(total).replace(".", ",")} €`,
        texto: [fila.concepto, fila.obra_id ? "" : "Sin obra asignada: ponla en Admin → Gastos si es de una obra"].filter(Boolean).join(" · "), url: "/app/#administracion" });
    }

    const { data: miembros } = await db.from("miembros").select("nombre").eq("activo", true);
    const nombres = (miembros ?? []).map((m) => m.nombre);
    for (const t of (p.tareas ?? []).slice(0, 30)) {
      if (!t.titulo) continue;
      const fila = { titulo: txt(t.titulo, 200)!, detalle: txt(t.detalle, 3000), owner: nombres.includes(t.owner) ? t.owner : null,
        fecha: /^\d{4}-\d{2}-\d{2}$/.test(t.fecha ?? "") ? t.fecha : null, clave: t.clave ? "correo:" + String(t.clave).slice(0, 120) : null,
        origen: "correo", autor: "Agente del correo" };
      const { error } = await db.from("tareas").insert(fila);
      if (error) { if (error.code !== "23505") res.errores.push(error.message); continue; }
      res.tareas++;
    }

    for (const a of (p.avisos ?? []).slice(0, 10)) {
      if (!a.titulo) continue;
      await db.from("avisos").insert({ area: ["clientes", "operaciones", "administracion", "marketing"].includes(a.area) ? a.area : "general",
        titulo: txt(a.titulo, 160), texto: txt(a.texto, 400), url: txt(a.url, 300) ?? "/app/", para: nombres.includes(a.para) ? a.para : null });
      res.avisos++;
    }
    return json(res);
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
