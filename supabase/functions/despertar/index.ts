// Desperta l'agent de xarxes (rutina de Claude) al moment:
//  - quan a l'app es demanen CANVIS en una publicació (crida interna del trigger), o
//  - quan algú de l'equip li fa un encàrrec des de l'app ({encargo: "..."}).
// Secrets: ROUTINE_SOCIAL_URL i ROUTINE_SOCIAL_TOKEN (de claude.ai/code/routines → API).
import { admin, cors, esInterno, json, miembro } from "../_shared/comun.ts";

async function disparar(texto: string) {
  const url = Deno.env.get("ROUTINE_SOCIAL_URL");
  const token = Deno.env.get("ROUTINE_SOCIAL_TOKEN");
  if (!url || !token) throw new Error("El agente aún no está conectado para trabajar a demanda");
  const r = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "anthropic-version": "2023-06-01",
      "anthropic-beta": "experimental-cc-routine-2026-04-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text: texto.slice(0, 4000) }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message ?? `Error ${r.status}`);
  return j;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const db = admin();
  try {
    const b = await req.json();
    if (await esInterno(req)) {
      const { data: p } = await db.from("propuestas").select("id,titulo,clave,comentario,decidido_por,tipo,estado").eq("id", b.id).maybeSingle();
      if (!p || p.estado !== "cambios" || p.tipo !== "post") return json({ ok: false });
      await disparar(`ENCARGO URGENTE DE LA APP. ${p.decidido_por ?? "El equipo"} pide CAMBIOS en la publicación «${p.titulo}» (rama ${p.clave}). ` +
        `Comentario: «${p.comentario ?? ""}». Hazlo AHORA: aplica exactamente este cambio en esa misma rama, regenera las imágenes y súbela. No hagas nada más hoy.`);
      await db.from("avisos").insert({ area: "marketing", titulo: "El agente ya está con los cambios", texto: p.titulo, url: "/app/#p/" + p.id });
      return json({ ok: true });
    }
    const quien = await miembro(req);
    if (!quien) return json({ error: "NO_AUTORIZADO" }, 401);
    const encargo = String(b.encargo ?? "").trim();
    if (encargo.length < 5) return json({ error: "Escribe qué quieres que haga" }, 400);
    const { data: m } = await db.from("miembros").select("nombre").eq("email", quien).maybeSingle();
    await disparar(`ENCARGO DE ${m?.nombre ?? quien} DESDE LA APP: «${encargo}». Hazlo AHORA siguiendo social/INSTRUCCIONES.md: prepara esa publicación (o aplica ese cambio) y súbela para aprobar en la app. Esto va por delante del límite de pendientes y del tema del día.`);
    await db.from("avisos").insert({ area: "marketing", titulo: "Encargo enviado al agente", texto: `${m?.nombre ?? ""}: ${encargo}`.slice(0, 300), url: "/app/#marketing" });
    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
