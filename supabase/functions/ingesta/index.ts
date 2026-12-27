// Els agents deixen aquí les seves propostes (via GitHub Actions del repo, autenticat amb OIDC).
// Si ja n'hi ha una de viva amb el mateix tipus+clau, s'actualitza i torna a «pendiente».
import { admin, cors, esGithubActions, json } from "../_shared/comun.ts";

const AREAS = ["marketing", "clientes", "operaciones", "administracion"];

function autoHora(v: unknown): string | null {
  if (!v) return null;
  const d = new Date(String(v));
  if (isNaN(d.getTime()) || d.getTime() < Date.now() + 10 * 60000) return null;
  return d.toISOString();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!(await esGithubActions(req))) return json({ error: "NO_AUTORIZADO" }, 401);
  try {
    const b = await req.json();
    if (!AREAS.includes(b.area) || !b.tipo || !b.titulo) return json({ error: "FALTAN_CAMPOS" }, 400);
    const db = admin();
    // Si el Reel respon a un encàrrec de vídeo de l'app, l'encàrrec queda fet
    if (b.encargo) await db.from("encargos").update({ estado: "hecho" }).eq("id", String(b.encargo)).eq("estado", "agente");
    const fila = {
      area: b.area,
      tipo: String(b.tipo),
      clave: b.clave ? String(b.clave) : null,
      titulo: String(b.titulo).slice(0, 200),
      resumen: b.resumen ? String(b.resumen).slice(0, 600) : null,
      contenido: b.contenido ?? {},
      enlaces: Array.isArray(b.enlaces) ? b.enlaces : [],
      agente: b.agente ?? null,
      // Hora a la qual es publica sola si ningú diu res (reels: normalment les 19:00).
      // Si ja ha passat (o falten menys de 10 minuts), no es publica sola.
      programada_para: autoHora(b.auto_publicar),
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
      const { data: viva2 } = await db.from("propuestas").select("id,estado")
        .eq("tipo", fila.tipo).eq("clave", fila.clave).in("estado", ["aprobada", "ejecutando", "programada"]).maybeSingle();
      if (viva2 && viva2.estado === "programada") {
        // Ja programada: s'actualitza el contingut (p. ex. un text corregit) i es manté el dia i l'hora triats
        const { error } = await db.from("propuestas").update({
          titulo: fila.titulo, resumen: fila.resumen, contenido: fila.contenido, updated_at: new Date().toISOString(),
        }).eq("id", viva2.id).eq("estado", "programada");
        if (error) throw error;
        return json({ id: viva2.id, accion: "programada_actualizada" });
      }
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
