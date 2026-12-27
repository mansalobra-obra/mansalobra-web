// Agent de xarxes «al moment»: quan a l'app es demanen CANVIS en una publicació o es fa un ENCÀRREC,
// aquesta funció engega el workflow de GitHub que la refà (imatges incloses) i la torna a deixar a l'app.
//  - Crida interna (trigger de la base de dades): {tipo: 'cambios'|'encargo', id}  -> llança el workflow
//  - Crida del workflow (OIDC de GitHub Actions): {tarea, error?, previo?}         -> retorna el nou post.json fet amb Claude
//  - Crida del workflow: {tarea, fallo}                                             -> avisa a l'app que no s'ha pogut
// Secrets: ANTHROPIC_API_KEY, GITHUB_DISPATCH_TOKEN (token de GitHub amb permís Actions: write al repo).
import { admin, cors, esGithubActions, esInterno, json } from "../_shared/comun.ts";

const REPO = "mansalobra-obra/mansalobra-web";
const RAW = `https://raw.githubusercontent.com/${REPO}`;
const MODELO = "claude-sonnet-5-5";

async function texto(url: string) {
  const r = await fetch(url);
  return r.ok ? await r.text() : "";
}

function slugify(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "publicacion";
}

async function contexto() {
  const [instr, src] = await Promise.all([texto(`${RAW}/main/social/INSTRUCCIONES.md`), texto(`${RAW}/main/src/src.html`)]);
  const p = src.match(/const P = \{[\s\S]*?\n\};/)?.[0] ?? "";
  const sv = src.match(/const SV=\[[\s\S]*?\n\];/)?.[0] ?? "";
  return { instr, precios: p, servicios: sv };
}

async function claude(sistema: string, usuario: string, buscar: boolean) {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new Error("Falta la clave de Claude (ANTHROPIC_API_KEY)");
  const body: Record<string, unknown> = {
    model: MODELO, max_tokens: 6000, system: sistema,
    messages: [{ role: "user", content: usuario }],
  };
  if (buscar) body.tools = [{ type: "web_search_20250305", name: "web_search", max_uses: 6 }];
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Claude: " + (j?.error?.message ?? r.status));
  const t = (j.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");
  const m = t.match(/<post>([\s\S]*?)<\/post>/);
  if (!m) throw new Error("Claude no ha devuelto la publicación");
  return JSON.parse(m[1].trim().replace(/^```(json)?|```$/g, ""));
}

const FORMATO = `Devuelve SOLO el post.json completo dentro de <post>...</post>, JSON válido, con las claves:
"slug" (palabras-clave-con-guiones, en castellano), "titulo", "resumen" (una frase para el equipo), "fondo", "slides" (1-5) y "texto".
Tipos de diapositiva: portada (kicker, titulo, precio, texto), lista (kicker, titulo, items: [[texto, valor, nota]], texto), pasos (kicker, titulo, pasos: [[titulo, texto]]),
etiquetas (kicker, titulo, etiquetas, destacadas, texto), texto (kicker, titulo, texto). Cada diapositiva puede llevar "fondo" (terra, crema, tinta).
*palabra* = color de acento; **palabra** = negrita. Títulos cortos (menos de 40 caracteres si se puede) y textos breves: deben caber en 1080x1350.`;

async function tarea(db: ReturnType<typeof admin>, t: string, error?: string, previo?: unknown) {
  const [tipo, idTxt] = t.split(":");
  const ctx = await contexto();
  const sistema = `Eres el agente de redes de Mans a l'Obra (Instagram y Facebook). Sigue estas instrucciones y reglas al pie de la letra:\n\n${ctx.instr}\n\n` +
    `Precios de la calculadora (sin IVA):\n${ctx.precios}\n\nServicios de la web:\n${ctx.servicios}\n\nHoy es ${new Date().toISOString().slice(0, 10)}.\n\n${FORMATO}`;
  if (tipo === "cambios") {
    const { data: p } = await db.from("propuestas").select("*").eq("id", idTxt).maybeSingle();
    if (!p) throw new Error("No encuentro la propuesta");
    const rama = p.clave as string, carpeta = p.contenido?.carpeta as string;
    if (p.tipo === "reel") {
      // Reel: Claude corregeix el reel.json; el workflow el puja i torna a muntar el vídeo.
      const actualR = JSON.parse(await texto(`${RAW}/${rama}/${carpeta}/reel.json`) || "null");
      if (!actualR) throw new Error("No encuentro el reel.json de la propuesta");
      const pideR = `${p.decidido_por ?? "El equipo"} pide estos CAMBIOS en el Reel: «${p.comentario ?? ""}».\n\nreel.json actual:\n${JSON.stringify(actualR, null, 1)}\n\n` +
        `Aplica exactamente lo que piden (en la voz, los títulos, las escenas o el texto del post, donde haga falta) y no cambies nada más. ` +
        `Mantén el mismo formato de reel.json (sección «Formato de reel.json» de las instrucciones) y usa solo fotos que ya salgan en el reel.json actual.\n\n` +
        `Devuelve SOLO el reel.json completo dentro de <post>...</post>, JSON válido.`;
      const reel = await claude(sistema.replace(FORMATO, ""), pideR, false);
      // Si encara falten més de 30 minuts per a les 19:00 (Madrid), es publica sola a les 19:00; si no, l'aproven a mà.
      const ara = new Date();
      const madrid = new Date(ara.toLocaleString("en-US", { timeZone: "Europe/Madrid" }));
      const offset = Math.round((madrid.getTime() - ara.getTime()) / 36e5);
      const dia = madrid.toISOString().slice(0, 10);
      const set19 = new Date(`${dia}T19:00:00${offset >= 0 ? "+" : "-"}${String(Math.abs(offset)).padStart(2, "0")}:00`);
      if (set19.getTime() - ara.getTime() > 30 * 60e3) reel.auto_publicar = `${dia}T19:00:00+0${offset}:00`; else delete reel.auto_publicar;
      return { rama, carpeta, reel, titulo: p.titulo, nueva: false };
    }
    const actual = previo ?? JSON.parse(await texto(`${RAW}/${rama}/${carpeta}/post.json`) || "null");
    if (!actual) throw new Error("No encuentro el post.json de la propuesta");
    const pide = `${p.decidido_por ?? "El equipo"} pide estos CAMBIOS: «${p.comentario ?? ""}».\n\nPublicación actual:\n${JSON.stringify(actual, null, 1)}\n\n` +
      `Aplica exactamente lo que piden y no cambies nada más.` + (error ? `\n\nOJO, el intento anterior falló así: ${error}. Corrígelo (normalmente, acortar textos).` : "");
    const post = await claude(sistema, pide, false);
    return { rama, carpeta, post, titulo: p.titulo, nueva: false };
  }
  if (tipo === "encargo") {
    const { data: e } = await db.from("encargos").select("*").eq("id", idTxt).maybeSingle();
    if (!e) throw new Error("No encuentro el encargo");
    if (/v[ií]deos?\b|\breels?\b|\bvideo/i.test(e.texto ?? "")) {
      // Un vídeo el fa l'agent de xarxes (Reels, format «plano», imatges d'IA): el deixem per a ell
      await db.from("encargos").update({ estado: "agente" }).eq("id", idTxt);
      await db.from("avisos").insert({ area: "marketing", titulo: "Vídeo encargado",
        texto: "El vídeo lo prepara el agente de redes en su próxima vuelta (9:41, 13:41 o 16:41) y te aparecerá aquí para aprobarlo.", url: "/app/#marketing" });
      return { saltar: true };
    }
    const pide = `${e.autor ?? "El equipo"} te encarga: «${e.texto}».\n` +
      (previo ? `\nTu intento anterior:\n${JSON.stringify(previo, null, 1)}\n` : "") +
      (error ? `\nEl intento anterior falló así: ${error}. Corrígelo (normalmente, acortar textos).\n` : "") +
      `\nPrepara la publicación. Si es una noticia o necesitas datos de fuera, búscalos primero y cita la fuente en el texto. Si el encargo choca con las reglas, hazlo lo más parecido posible sin romperlas y explícalo en "resumen".`;
    const post = await claude(sistema, pide, !previo);
    const fecha = new Date().toISOString().slice(0, 10);
    const slug = `${fecha}-${slugify(post.slug ?? post.titulo ?? "encargo")}`;
    return { rama: `social/${slug}`, carpeta: `social/posts/${slug}`, post, titulo: post.titulo, nueva: true };
  }
  throw new Error("Tarea desconocida");
}

async function lanzar(t: string) {
  const tok = Deno.env.get("GITHUB_DISPATCH_TOKEN");
  if (!tok) throw new Error("Falta GITHUB_DISPATCH_TOKEN");
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/xarxes-rehacer.yml/dispatches`, {
    method: "POST",
    headers: { Authorization: `Bearer ${tok}`, Accept: "application/vnd.github+json", "User-Agent": "mansalobra-app" },
    body: JSON.stringify({ ref: "main", inputs: { tarea: t } }),
  });
  if (!r.ok) throw new Error("GitHub: " + r.status + " " + (await r.text()).slice(0, 200));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const db = admin();
  try {
    const b = await req.json();
    if (await esInterno(req)) {
      const t = `${b.tipo}:${b.id}`;
      try {
        await lanzar(t);
      } catch (e) {
        await db.from("avisos").insert({ area: "marketing", titulo: "El agente no ha podido empezar", texto: (e as Error).message, url: "/app/#marketing" });
        throw e;
      }
      return json({ ok: true });
    }
    if (!(await esGithubActions(req))) return json({ error: "NO_AUTORIZADO" }, 401);
    const [tipo, id] = String(b.tarea).split(":");
    if (b.fallo) {
      if (tipo === "encargo") await db.from("encargos").update({ estado: "error" }).eq("id", id);
      await db.from("avisos").insert({ area: "marketing", titulo: "El agente no ha podido hacerlo", texto: String(b.fallo).slice(0, 300), url: tipo === "cambios" ? "/app/#p/" + id : "/app/#marketing" });
      return json({ ok: true });
    }
    if (b.hecho) {
      if (tipo === "encargo") await db.from("encargos").update({ estado: "hecho" }).eq("id", id);
      return json({ ok: true });
    }
    return json(await tarea(db, String(b.tarea), b.error, b.previo));
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
