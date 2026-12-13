// Envia una notificació push als mòbils de l'equip.
// - Des de la base de dades (trigger), amb la capçalera x-secreto.
// - Des de l'app, amb {prueba:true}, per provar-ho al propi mòbil.
import { admin, cors, esInterno, json, miembro } from "../_shared/comun.ts";
import { enviarPush } from "../_shared/push.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    if (await esInterno(req)) {
      let solo: string | undefined;
      if (body.para) {
        const { data: m } = await admin().from("miembros").select("email").eq("nombre", body.para).eq("activo", true).maybeSingle();
        if (m?.email) solo = m.email.toLowerCase();
      }
      const r = await enviarPush({ titulo: body.titulo, texto: body.texto, url: body.url, area: body.area }, solo);
      return json(r);
    }
    const email = await miembro(req);
    if (email && body.prueba) {
      const r = await enviarPush({
        titulo: "Mans a l'Obra",
        texto: "Les notificacions funcionen 👍",
        url: "/app/",
        area: "general",
      }, email);
      return json(r);
    }
    return json({ error: "NO_AUTORIZADO" }, 401);
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
