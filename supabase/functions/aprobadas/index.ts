// L'executor (GitHub Actions del repo) pregunta què s'ha decidit i informa del resultat.
//  GET  ?tipo=post,carrusel&listar=1 -> {propuestas:[...]} (només lectura)
//  GET  ?tipo=blog                 -> {aprobadas:[...], cambios:[...], rechazadas:[...]}  (les aprovades passen a «ejecutando»)
//  POST {id, ok, resultado}         -> publicada / error (+ aviso a l'app)
//  POST {id, atendida:true}         -> marca un «cambios»/«rechazada» com a llegit per l'executor
import { admin, cors, esGithubActions, json } from "../_shared/comun.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!(await esGithubActions(req))) return json({ error: "NO_AUTORIZADO" }, 401);
  const db = admin();
  try {
    if (req.method === "GET") {
      const tipo = new URL(req.url).searchParams.get("tipo") ?? "blog";
      if (new URL(req.url).searchParams.get("listar")) {
        // Només lectura: totes les propostes d'aquest tipus (per a l'estat que llegeix l'agent)
        const { data, error } = await db.from("propuestas")
          .select("id,titulo,clave,estado,comentario,decidido_por,decidido_at,resultado,enlaces,created_at")
          .in("tipo", tipo.split(",")).order("created_at", { ascending: false }).limit(300);
        if (error) throw error;
        // Encàrrecs de l'equip: es lliuren una vegada a l'agent i queden com a vistos
        const { data: enc } = await db.from("encargos").update({ estado: "visto" }).eq("estado", "nuevo").select("*");
        const { data: recientes } = await db.from("encargos").select("*").order("created_at", { ascending: false }).limit(30);
        return json({ propuestas: data ?? [], encargos_nuevos: enc ?? [], encargos: recientes ?? [] });
      }
      const { data: ap, error } = await db.from("propuestas")
        .update({ estado: "ejecutando", updated_at: new Date().toISOString() })
        .eq("tipo", tipo).eq("estado", "aprobada").select("*");
      if (error) throw error;
      const { data: otras } = await db.from("propuestas").select("*")
        .eq("tipo", tipo).in("estado", ["cambios", "rechazada"])
        .is("resultado", null);
      return json({
        aprobadas: ap ?? [],
        cambios: (otras ?? []).filter((p) => p.estado === "cambios"),
        rechazadas: (otras ?? []).filter((p) => p.estado === "rechazada"),
      });
    }
    const b = await req.json();
    if (!b.id) return json({ error: "FALTA_ID" }, 400);
    if (b.atendida) {
      await db.from("propuestas").update({ resultado: b.resultado ?? "atendida", updated_at: new Date().toISOString() }).eq("id", b.id);
      return json({ ok: true });
    }
    const estado = b.ok ? "publicada" : "error";
    const { data: p, error } = await db.from("propuestas").update({
      estado, resultado: b.resultado ?? null, ejecutada_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }).eq("id", b.id).select("id,titulo,area").single();
    if (error) throw error;
    await db.from("avisos").insert({
      area: p.area,
      titulo: (b.ok ? "Publicado: " : "No se pudo publicar: ") + p.titulo,
      texto: b.resultado ?? "",
      url: b.url ?? "/app/#p/" + p.id,
    });
    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
