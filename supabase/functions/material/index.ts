// Fotos i vídeos de les obres que puja l'equip a l'app («Fotos y vídeos de obras»), per fer-ne contingut.
//  - Crida interna (trigger): {id}
//      · foto/vídeo «listo» sense descripció -> Claude la descriu (estança, abans/durant/després, si surten persones, si és apta)
//      · vídeo «procesando» (pujat a trossos)  -> llança el workflow material-video.yml, que l'ajunta i el comprimeix
//  - GitHub Actions (OIDC del repo de la web):
//      {accion:'catalogo'}                 -> obres i material llest (sense imatges), per a social/material/CATALOGO.md
//      {accion:'urls', ids}                -> enllaços temporals per baixar fotos/pòsters (per fer un post o un Reel)
//      {accion:'usado', ids, donde}        -> apunta on s'ha fet servir
//      {accion:'video', id}                -> enllaços dels trossos + enllaços per pujar el vídeo comprimit i el pòster
//      {accion:'video_hecho', id, …}       -> vídeo llest (esborra els trossos)
//      {accion:'video_error', id, error}
// Secrets: ANTHROPIC_API_KEY, GITHUB_DISPATCH_TOKEN.
import { admin, cors, esGithubActions, esInterno, json, REPO } from "../_shared/comun.ts";

const MODELO = "claude-sonnet-5-5";
const B = "material";

const SISTEMA = `Eres el ayudante de Mans a l'Obra, una empresa de reformas del Vallès (Barcelona). Te pasan una foto de una de sus obras para usarla en Instagram y Facebook.
Descríbela para que el agente de redes la pueda elegir sin verla. Devuelve SOLO un JSON válido dentro de <foto>…</foto>:
{"descripcion": "1-2 frases concretas: qué se ve, estado, materiales, colores", "estancia": "baño|cocina|salón|dormitorio|pasillo|fachada|terraza|escalera|local|otra",
 "etapa": "antes|durante|despues", "personas": true/false (si se ve alguna persona o parte reconocible), "datos_personales": true/false (matrículas, documentos, nombres, direcciones, fotos familiares, pantallas),
 "apta": true/false (true si se puede publicar tal cual: sin personas ni datos personales y se entiende lo que es), "calidad": 1-5 (nitidez, luz, encuadre), "nota": "si hace falta, algo a tener en cuenta (p. ej. 'espejo con reflejo', 'muy oscura'), si no vacío"}
La etapa que te dicen es la que puso el equipo: respétala salvo que sea claramente otra.`;

async function claudeFoto(bytes: Uint8Array, mime: string, contexto: string) {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new Error("Falta ANTHROPIC_API_KEY");
  let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: MODELO, max_tokens: 700, system: SISTEMA,
      messages: [{ role: "user", content: [
        { type: "image", source: { type: "base64", media_type: mime, data: btoa(bin) } },
        { type: "text", text: contexto },
      ] }],
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Claude: " + (j?.error?.message ?? r.status));
  const t = (j.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");
  const m = t.match(/<foto>([\s\S]*?)<\/foto>/);
  if (!m) throw new Error("La IA no ha descrito la foto");
  return JSON.parse(m[1].trim().replace(/^```(json)?|```$/g, ""));
}

async function describir(db: ReturnType<typeof admin>, m: any) {
  const ruta = m.tipo === "video" ? m.poster : m.ruta;
  if (!ruta) return;
  const { data: f, error } = await db.storage.from(B).download(ruta);
  if (error || !f) throw new Error("No puedo bajar " + ruta);
  const { data: o } = await db.from("material_obras").select("*").eq("id", m.obra_id).maybeSingle();
  const ctx = `Obra: ${o?.nombre ?? ""} (${o?.municipio ?? ""}). Trabajo: ${o?.trabajo ?? ""}. Notas del equipo: ${o?.notas ?? ""}.\n` +
    `Etapa que ha puesto el equipo: ${m.etapa ?? "no la han dicho"}.` + (m.tipo === "video" ? " (Es un fotograma de un vídeo.)" : "");
  const ia = await claudeFoto(new Uint8Array(await f.arrayBuffer()), "image/jpeg", ctx);
  const etapa = m.etapa ?? (["antes", "durante", "despues"].includes(ia.etapa) ? ia.etapa : null);
  await db.from("material").update({ ia, etapa }).eq("id", m.id);
}

async function lanzarVideo(id: number) {
  const tok = Deno.env.get("GITHUB_DISPATCH_TOKEN");
  if (!tok) throw new Error("Falta GITHUB_DISPATCH_TOKEN");
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/material-video.yml/dispatches`, {
    method: "POST",
    headers: { Authorization: `Bearer ${tok}`, Accept: "application/vnd.github+json", "User-Agent": "mansalobra-app" },
    body: JSON.stringify({ ref: "main", inputs: { id: String(id) } }),
  });
  if (!r.ok) throw new Error("GitHub: " + r.status + " " + (await r.text()).slice(0, 200));
}

const partes = (id: number, n: number) => Array.from({ length: n }, (_, i) => `partes/${id}/${String(i).padStart(3, "0")}`);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const db = admin();
  try {
    const b = await req.json();
    if (await esInterno(req)) {
      const { data: m } = await db.from("material").select("*").eq("id", b.id).maybeSingle();
      if (!m) return json({ ok: true });
      if (m.estado === "procesando") { await lanzarVideo(m.id); return json({ ok: true, video: true }); }
      if (m.estado === "listo" && !m.ia) {
        try { await describir(db, m); } catch (e) {
          await db.from("material").update({ ia: { error: (e as Error).message.slice(0, 200) } }).eq("id", m.id);
          throw e;
        }
      }
      return json({ ok: true });
    }
    if (!(await esGithubActions(req))) return json({ error: "NO_AUTORIZADO" }, 401);

    if (b.accion === "catalogo") {
      const [{ data: obras }, { data: mat }] = await Promise.all([
        db.from("material_obras").select("id,nombre,municipio,trabajo,fecha,notas,created_at").order("id"),
        db.from("material").select("id,obra_id,tipo,etapa,ia,usado_en,duracion,ancho,alto").eq("estado", "listo").order("id"),
      ]);
      return json({ obras: obras ?? [], material: mat ?? [] });
    }
    if (b.accion === "urls") {
      const ids = (b.ids ?? []).map(Number).filter(Boolean).slice(0, 60);
      const { data: mat } = await db.from("material").select("id,tipo,ruta,poster").in("id", ids).eq("estado", "listo");
      const out: Record<string, { url: string; poster?: string; tipo: string }> = {};
      for (const m of mat ?? []) {
        const { data: u } = await db.storage.from(B).createSignedUrl(m.ruta, 3600);
        const p = m.poster ? (await db.storage.from(B).createSignedUrl(m.poster, 3600)).data?.signedUrl : undefined;
        if (u?.signedUrl) out[m.id] = { url: u.signedUrl, poster: p, tipo: m.tipo };
      }
      return json({ urls: out });
    }
    if (b.accion === "usado") {
      for (const id of (b.ids ?? []).map(Number).filter(Boolean)) {
        const { data: m } = await db.from("material").select("usado_en").eq("id", id).maybeSingle();
        if (m && !(m.usado_en ?? []).includes(b.donde)) await db.from("material").update({ usado_en: [...(m.usado_en ?? []), String(b.donde)] }).eq("id", id);
      }
      return json({ ok: true });
    }
    if (b.accion === "video") {
      const { data: m } = await db.from("material").select("*").eq("id", b.id).maybeSingle();
      if (!m || !m.partes) return json({ error: "No existe o no tiene partes" }, 404);
      const baj = [];
      for (const p of partes(m.id, m.partes)) {
        const { data: u, error } = await db.storage.from(B).createSignedUrl(p, 3600);
        if (error || !u) throw new Error("Falta la parte " + p);
        baj.push(u.signedUrl);
      }
      const ruta = `${m.obra_id}/${m.id}.mp4`, poster = `${m.obra_id}/${m.id}.jpg`;
      const sv = await db.storage.from(B).createSignedUploadUrl(ruta, { upsert: true });
      const sp = await db.storage.from(B).createSignedUploadUrl(poster, { upsert: true });
      if (sv.error || sp.error) throw new Error("No puedo preparar la subida: " + (sv.error ?? sp.error)?.message);
      return json({ partes: baj, ruta, poster, subir_video: sv.data.signedUrl, subir_poster: sp.data.signedUrl });
    }
    if (b.accion === "video_hecho") {
      const { data: m } = await db.from("material").select("*").eq("id", b.id).maybeSingle();
      if (!m) return json({ error: "No existe" }, 404);
      await db.from("material").update({
        ruta: b.ruta, poster: b.poster, estado: "listo", duracion: b.duracion ?? null, ancho: b.ancho ?? null, alto: b.alto ?? null, bytes: b.bytes ?? null,
      }).eq("id", m.id);
      if (m.partes) await db.storage.from(B).remove(partes(m.id, m.partes));
      return json({ ok: true });
    }
    if (b.accion === "video_error") {
      await db.from("material").update({ estado: "error", ia: { error: String(b.error ?? "").slice(0, 300) } }).eq("id", b.id);
      return json({ ok: true });
    }
    return json({ error: "Acción desconocida" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
