// Publica a Instagram i a la pàgina de Facebook les propostes de xarxes aprovades a l'app.
// La crida el trigger de la base de dades quan una proposta de tipus post/carrusel passa a «aprobada».
// El token de Meta (usuari del sistema del portfolio Mans a l'Obra) és el secret META_TOKEN.
import { admin, cors, esGithubActions, esInterno, json } from "../_shared/comun.ts";

const G = "https://graph.facebook.com/v23.0";
const TIPOS = ["post", "carrusel", "reel"];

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

// ---------------------------------------------------------------- Reels
// El vídeo es copia al bucket públic «reels» (Instagram i Facebook el baixen d'allà).
async function copiaPublica(db: any, url: string, nom: string, tipus: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`No puedo bajar ${nom} (${r.status})`);
  const bytes = new Uint8Array(await r.arrayBuffer());
  const { error } = await db.storage.from("reels").upload(nom, bytes, { contentType: tipus, upsert: true });
  if (error) throw new Error("Storage: " + error.message);
  return db.storage.from("reels").getPublicUrl(nom).data.publicUrl as string;
}

async function estatIG(id: string, token: string) {
  const s = await graph(`/${id}`, { fields: "status_code,status" }, token, "GET");
  return { codi: s.status_code as string, detall: (s.status ?? "") as string };
}

async function publicaIG(igId: string, contenidor: string, token: string) {
  const pub = await graph(`/${igId}/media_publish`, { creation_id: contenidor }, token);
  const p = await graph(`/${pub.id}`, { fields: "permalink" }, token, "GET");
  return p.permalink as string;
}

async function tanca(db: any, p: any, enlaces: { texto: string; url: string }[], fallos: string[]) {
  const ok = enlaces.length > 0;
  const { ig_contenedor: _, ...resta } = p.contenido ?? {};
  await db.from("propuestas").update({
    estado: ok ? "publicada" : "error",
    resultado: ok ? ("Publicado" + (fallos.length ? ". Aviso: " + fallos.join(" · ") : "")) : fallos.join(" · "),
    enlaces: [...(p.enlaces ?? []).filter((l: any) => !/^Ver en (Instagram|Facebook)/.test(l.texto)), ...enlaces],
    contenido: resta,
    ejecutada_at: new Date().toISOString(),
  }).eq("id", p.id);
  await db.from("avisos").insert({
    area: "marketing",
    titulo: (ok ? "Publicado: " : "No se ha podido publicar: ") + p.titulo,
    texto: ok ? enlaces.map((l) => l.texto.replace("Ver en ", "")).join(" y ") + (fallos.length ? " (con avisos)" : "") : fallos.join(" · "),
    url: "/app/#p/" + p.id,
  });
  return { ok, enlaces, fallos };
}

// Primera passada: puja el vídeo, el dona a Facebook i a Instagram i espera fins a ~80 s.
async function reel(db: any, p: any, token: string) {
  const c = p.contenido ?? {};
  if (!c.video) throw new Error("La propuesta no tiene vídeo");
  const video = await copiaPublica(db, c.video, `${p.id}.mp4`, "video/mp4");
  const portada = c.portada ? await copiaPublica(db, c.portada, `${p.id}.jpg`, "image/jpeg") : null;
  const texto: string = c.texto ?? "";
  const cu = await cuentas(token);
  const enlaces: { texto: string; url: string }[] = [];
  const fallos: string[] = [];
  let contenidor: string | null = null;
  if (cu.igId) {
    try {
      const params: Record<string, string> = { media_type: "REELS", video_url: video, caption: texto, share_to_feed: "true" };
      if (portada) params.cover_url = portada;
      contenidor = (await graph(`/${cu.igId}/media`, params, token)).id;
    } catch (e) { fallos.push("Instagram: " + (e as Error).message); }
  } else fallos.push("Instagram: la página no tiene cuenta de Instagram conectada");
  try {
    const v = await graph(`/${cu.pageId}/videos`, { file_url: video, description: texto }, cu.pageToken);
    enlaces.push({ texto: "Ver en Facebook", url: `https://www.facebook.com/${cu.pageId}/videos/${v.id}` });
  } catch (e) { fallos.push("Facebook: " + (e as Error).message); }
  if (contenidor) {
    for (let i = 0; i < 16; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      const s = await estatIG(contenidor, token);
      if (s.codi === "FINISHED") {
        try { enlaces.push({ texto: "Ver en Instagram", url: await publicaIG(cu.igId!, contenidor, token) }); }
        catch (e) { fallos.push("Instagram: " + (e as Error).message); }
        return await tanca(db, p, enlaces, fallos);
      }
      if (s.codi === "ERROR" || s.codi === "EXPIRED") { fallos.push("Instagram no ha podido procesar el vídeo " + s.detall); return await tanca(db, p, enlaces, fallos); }
    }
    // Encara processant: ho acaba la feina programada «continuar-reels»
    await db.from("propuestas").update({
      contenido: { ...c, ig_contenedor: contenidor, fb_enlaces: enlaces, fallos },
      resultado: "Instagram está procesando el vídeo; se publica en unos minutos", updated_at: new Date().toISOString(),
    }).eq("id", p.id);
    return { ok: true, procesando: true };
  }
  return await tanca(db, p, enlaces, fallos);
}

async function continuar(db: any, token: string) {
  const { data } = await db.from("propuestas").select("*").eq("tipo", "reel").eq("estado", "ejecutando");
  const fet: unknown[] = [];
  for (const p of data ?? []) {
    const c = p.contenido ?? {};
    if (!c.ig_contenedor) continue;
    const enlaces = c.fb_enlaces ?? [], fallos = c.fallos ?? [];
    const s = await estatIG(c.ig_contenedor, token);
    const vell = Date.now() - new Date(p.updated_at).getTime() > 30 * 60000;
    if (s.codi === "FINISHED") {
      const cu = await cuentas(token);
      try { enlaces.push({ texto: "Ver en Instagram", url: await publicaIG(cu.igId!, c.ig_contenedor, token) }); }
      catch (e) { fallos.push("Instagram: " + (e as Error).message); }
      fet.push(await tanca(db, p, enlaces, fallos));
    } else if (s.codi === "ERROR" || s.codi === "EXPIRED" || vell) {
      fallos.push("Instagram no ha podido procesar el vídeo " + s.detall);
      fet.push(await tanca(db, p, enlaces, fallos));
    } else {
      await db.from("propuestas").update({ updated_at: new Date().toISOString() }).eq("id", p.id);
    }
  }
  return fet;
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
    if (b.continuar) {
      const token = Deno.env.get("META_TOKEN");
      if (!token) return json({ ok: false, error: "Falta META_TOKEN" });
      return json({ ok: true, fet: await continuar(db, token) });
    }
    id = String(b.id);
    const { data: p, error } = await db.from("propuestas").update({ estado: "ejecutando" })
      .eq("id", id).eq("estado", "aprobada").in("tipo", TIPOS).select("*").maybeSingle();
    if (error) throw error;
    if (!p) return json({ ok: false, motivo: "no_aprobada" });
    const token = Deno.env.get("META_TOKEN");
    if (!token) throw new Error("Falta conectar Meta (secreto META_TOKEN)");
    if (p.tipo === "reel") return json(await reel(db, p, token));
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
