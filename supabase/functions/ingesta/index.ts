// Els agents deixen aquí les seves propostes (via GitHub Actions del repo, autenticat amb OIDC).
// Si ja n'hi ha una de viva amb el mateix tipus+clau, s'actualitza i torna a «pendiente».
import { admin, cors, esGithubActions, json } from "../_shared/comun.ts";

const AREAS = ["marketing", "clientes", "operaciones", "administracion"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!(await esGithubActions(req))) return json({ error: "NO_AUTORIZADO" }, 401);
  try {
    const b = await req.json();
    if (!AREAS.includes(b.area) || !b.tipo || !b.titulo) return json({ error: "FALTAN_CAMPOS" }, 400);
    const db = admin();
    const fila = {
      area: b.area,
      tipo: String(b.tipo),
      clave: b.clave ? String(b.clave) : null,
      titulo: String(b.titulo).slice(0, 200),
      resumen: b.resumen ? String(b.resumen).slice(0, 600) : null,
      contenido: b.contenido ?? {},
      enlaces: Array.isArray(b.enlaces) ? b.enlaces : [],
      agente: b.agente ?? null,
    };
    if (fila.clave) {
      const { data: viva } = await db.from("propuestas").select("id,estado")
        .eq("tipo", fila.tipo).eq("clave", fila.clave)
        .in("estado", ["pendiente", "cambios"]).maybeSingle();
      if (viva) {
        const { error } = await db.from("propuestas").update({
          ...fila, estado: "pendiente", resultado: null, updated_at: new Date().toISOString(),
        }).eq("id", viva.id);
        if (error) throw error;
        await db.from("avisos").insert({
          area: fila.area,
          titulo: "Propuesta actualizada: " + fila.titulo,
          texto: viva.estado === "cambios" ? "Ya tiene los cambios que pediste" : "Hay una versión nueva",
          url: "/app/#p/" + viva.id,
        });
        return json({ id: viva.id, accion: "actualizada" });
      }
      const { data: viva2 } = await db.from("propuestas").select("id")
        .eq("tipo", fila.tipo).eq("clave", fila.clave).in("estado", ["aprobada", "ejecutando", "programada"]).maybeSingle();
      if (viva2) return json({ id: viva2.id, accion: "ya_aprobada" });
    }
    const { data, error } = await db.from("propuestas").insert(fila).select("id").single();
    if (error) throw error;
    return json({ id: data.id, accion: "creada" });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
