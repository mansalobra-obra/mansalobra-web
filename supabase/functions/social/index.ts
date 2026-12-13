// Publica a Instagram i a la pàgina de Facebook les propostes de xarxes aprovades a l'app.
// La crida el trigger de la base de dades quan una proposta de tipus post/carrusel passa a «aprobada».
// El token de Meta (usuari del sistema del portfolio Mans a l'Obra) és el secret META_TOKEN.
import { admin, cors, esGithubActions, esInterno, json } from "../_shared/comun.ts";

const G = "https://graph.facebook.com/v23.0";
const TIPOS = ["post", "carrusel"];

async function graph(path: string, params: Record<string, string>, token: string, method = "POST") {
  const url = new URL(G + path);
  const body = new URLSearchParams({ ...params, access_token: token });
  const r = method === "GET"
    ? await fetch(url + "?" + body.toString())
    : await fetch(url, { method, body });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(`${path}: ${j.error?.message ?? r.status}`);
  return j;
}

async function cuentas(token: string) {
  const j = await graph("/me/accounts", { fields: "id,name,access_token,instagram_business_account{id,username}" }, token, "GET");
  const pag = (j.data ?? []).find((p: any) => p.instagram_business_account) ?? (j.data ?? [])[0];
  if (!pag) throw new Error("El token no tiene acceso a ninguna página");
  return { pageId: pag.id as string, pageToken: pag.access_token as string, igId: pag.instagram_business_account?.id as string | undefined };
}

async function esperar(id: string, token: string) {
  for (let i = 0; i < 30; i++) {
    const s = await graph(`/${id}`, { fields: "status_code" }, token, "GET");
    if (s.status_code === "FINISHED") return;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error("Instagram no ha podido procesar la imagen");
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error("Instagram tarda demasiado en procesar las imágenes");
}

async function aInstagram(igId: string, token: string, imgs: string[], texto: string) {
  let creacion: string;
  if (imgs.length === 1) {
    creacion = (await graph(`/${igId}/media`, { image_url: imgs[0], caption: texto }, token)).id;
  } else {
    const hijos: string[] = [];
    for (const u of imgs.slice(0, 10)) hijos.push((await graph(`/${igId}/media`, { image_url: u, is_carousel_item: "true" }, token)).id);
    for (const h of hijos) await esperar(h, token);
    creacion = (await graph(`/${igId}/media`, { media_type: "CAROUSEL", children: hijos.join(","), caption: texto }, token)).id;
  }
  await esperar(creacion, token);
  const pub = await graph(`/${igId}/media_publish`, { creation_id: creacion }, token);
  const p = await graph(`/${pub.id}`, { fields: "permalink" }, token, "GET");
  return p.permalink as string;
}

async function aFacebook(pageId: string, pageToken: string, imgs: string[], texto: string) {
  const ids: string[] = [];
  for (const u of imgs.slice(0, 10)) ids.push((await graph(`/${pageId}/photos`, { url: u, published: "false" }, pageToken)).id);
  const params: Record<string, string> = { message: texto };
  ids.forEach((id, i) => (params[`attached_media[${i}]`] = JSON.stringify({ media_fbid: id })));
  const post = await graph(`/${pageId}/feed`, params, pageToken);
  return `https://www.facebook.com/${post.id}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!(await esInterno(req)) && !(await esGithubActions(req))) return json({ error: "NO_AUTORIZADO" }, 401);
  const db = admin();
  let id: string | null = null;
  try {
    const b = await req.json();
    // Comprovació de la connexió, sense publicar res
    if (b.comprobar) {
      const token = Deno.env.get("META_TOKEN");
      if (!token) return json({ ok: false, error: "Falta META_TOKEN" });
      const c = await cuentas(token);
      const ig = c.igId ? await graph(`/${c.igId}`, { fields: "username" }, token, "GET") : null;
      return json({ ok: true, pagina: c.pageId, instagram: ig?.username ?? null });
    }
    id = String(b.id);
    const { data: p, error } = await db.from("propuestas").update({ estado: "ejecutando" })
      .eq("id", id).eq("estado", "aprobada").in("tipo", TIPOS).select("*").maybeSingle();
    if (error) throw error;
    if (!p) return json({ ok: false, motivo: "no_aprobada" });
    const token = Deno.env.get("META_TOKEN");
    if (!token) throw new Error("Falta conectar Meta (secreto META_TOKEN)");
    const imgs: string[] = p.contenido?.imagenes ?? [];
    const texto: string = p.contenido?.texto ?? "";
    if (!imgs.length) throw new Error("La propuesta no tiene imágenes");
    const c = await cuentas(token);
    const enlaces: { texto: string; url: string }[] = [];
    const fallos: string[] = [];
    if (c.igId) {
      try { enlaces.push({ texto: "Ver en Instagram", url: await aInstagram(c.igId, token, imgs, texto) }); }
      catch (e) { fallos.push("Instagram: " + (e as Error).message); }
    } else fallos.push("Instagram: la página no tiene cuenta de Instagram conectada");
    try { enlaces.push({ texto: "Ver en Facebook", url: await aFacebook(c.pageId, c.pageToken, imgs, texto) }); }
    catch (e) { fallos.push("Facebook: " + (e as Error).message); }
    const ok = enlaces.length > 0;
    await db.from("propuestas").update({
      estado: ok ? "publicada" : "error",
      resultado: ok ? ("Publicado" + (fallos.length ? ". Aviso: " + fallos.join(" · ") : "")) : fallos.join(" · "),
      enlaces: [...(p.enlaces ?? []).filter((l: any) => !/^Ver en (Instagram|Facebook)/.test(l.texto)), ...enlaces],
      ejecutada_at: new Date().toISOString(),
    }).eq("id", id);
    await db.from("avisos").insert({
      area: "marketing",
      titulo: (ok ? "Publicado: " : "No se ha podido publicar: ") + p.titulo,
      texto: ok ? enlaces.map((l) => l.texto.replace("Ver en ", "")).join(" y ") + (fallos.length ? " (con avisos)" : "") : fallos.join(" · "),
      url: "/app/#p/" + id,
    });
    return json({ ok, enlaces, fallos });
  } catch (e) {
    console.error(e);
    if (id) {
      await db.from("propuestas").update({ estado: "error", resultado: (e as Error).message }).eq("id", id).eq("estado", "ejecutando");
      await db.from("avisos").insert({ area: "marketing", titulo: "No se ha podido publicar", texto: (e as Error).message, url: "/app/#p/" + id });
    }
    return json({ error: (e as Error).message }, 500);
  }
});
