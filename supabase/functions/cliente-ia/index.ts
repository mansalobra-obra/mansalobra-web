// Client nou des d'una captura. Des de l'app:
//  POST {imagenes:[jpeg en base64], texto}  -> Claude llegeix la captura (Cronoshare, Habitissimo, IKEA, WhatsApp, un correu…)
//  i torna les dades del client per omplir el formulari. No desa res: l'equip ho revisa i prem «Añadir cliente».
// Només per a membres de l'equip (JWT de Supabase). Secret: ANTHROPIC_API_KEY.
import { cors, json, miembro } from "../_shared/comun.ts";

const MODELO = "claude-sonnet-5-5";
const ORIGENS = ["web", "whatsapp", "telefono", "recomendacion", "colaborador", "redes", "cronoshare", "habitissimo", "ikea", "otro"];
const PREF = ["whatsapp", "telefono", "email"];

const SISTEMA = `Eres el ayudante de Mans a l'Obra, una empresa de reformas de Sabadell (Vallès).
Te pasan capturas de pantalla y/o texto pegado de un cliente que pide una reforma: una solicitud de Cronoshare, Habitissimo, IKEA, un WhatsApp, un correo, una nota…
Saca los datos del CLIENTE (no los de Mans a l'Obra, ni los de la plataforma, ni los de otros profesionales). No inventes nada: si un dato no aparece, déjalo vacío.

- nombre: nombre (y apellido si aparece) del cliente.
- telefono: solo dígitos y +, p. ej. "612345678" o "+34612345678". Vacío si está oculto o con asteriscos.
- email: vacío si no aparece o está oculto.
- servicio: qué quiere hacer, corto (máx. 60 caracteres), p. ej. "Reforma de baño completo", "Pintar piso de 80 m²".
- municipio: población. direccion: calle y número si aparecen.
- origen: uno de ${ORIGENS.join(", ")}. Cronoshare → "cronoshare"; Habitissimo → "habitissimo"; IKEA → "ikea"; una conversación de WhatsApp → "whatsapp"; si no se sabe, "otro".
- prefiere: cómo quiere que le contacten, uno de ${PREF.join(", ")} o vacío si no lo dice. ("llamada" → "telefono").
- notas: todo lo útil para la visita y el presupuesto, en frases cortas separadas por saltos de línea: detalle del trabajo, medidas, materiales, cuándo lo quiere, presupuesto que tiene, horario para llamar, si es propietario o inquilino, respuestas del formulario de la plataforma, fecha de la solicitud y precio que costó el contacto si aparece. En castellano.
- aviso: si falta algo importante (p. ej. el teléfono no se ve porque aún no habéis comprado el contacto), dilo en una frase; si no, vacío.

Devuelve SOLO un JSON válido dentro de <cliente>…</cliente>:
{"nombre":"","telefono":"","email":"","servicio":"","municipio":"","direccion":"","origen":"","prefiere":"","notas":"","aviso":""}`;

const txt = (v: unknown, n = 200) => String(v ?? "").trim().slice(0, n);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const quien = await miembro(req);
  if (!quien) return json({ error: "No autorizado" }, 401);
  try {
    const b = await req.json();
    const imgs: string[] = (b.imagenes ?? []).filter((x: unknown) => typeof x === "string" && x.length > 100).slice(0, 6);
    const texto = txt(b.texto, 8000);
    if (!imgs.length && !texto) return json({ error: "Pasa una captura o pega el texto" }, 400);
    const contenido: unknown[] = [];
    imgs.forEach((d, i) => {
      contenido.push({ type: "text", text: `Captura ${i + 1}:` });
      contenido.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: d.replace(/^data:image\/\w+;base64,/, "") } });
    });
    contenido.push({ type: "text", text: texto ? `Texto pegado:\n${texto}` : "Saca los datos del cliente de las capturas." });

    const key = Deno.env.get("ANTHROPIC_API_KEY");
    if (!key) throw new Error("Falta la clave de Claude (ANTHROPIC_API_KEY)");
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: MODELO, max_tokens: 1500, system: SISTEMA, messages: [{ role: "user", content: contenido }] }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error("Claude: " + (j?.error?.message ?? r.status));
    const t = (j.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");
    const m = t.match(/<cliente>([\s\S]*?)<\/cliente>/);
    if (!m) throw new Error("La IA no ha podido leer la captura");
    const c = JSON.parse(m[1].trim().replace(/^```(json)?|```$/g, ""));
    const origen = ORIGENS.includes(c.origen) ? c.origen : "otro";
    const prefiere = PREF.includes(c.prefiere) ? c.prefiere : "";
    return json({
      nombre: txt(c.nombre, 80), telefono: txt(c.telefono, 20).replace(/[^\d+]/g, ""), email: txt(c.email, 120),
      servicio: txt(c.servicio, 80), municipio: txt(c.municipio, 60), direccion: txt(c.direccion, 120),
      origen, prefiere, notas: txt(c.notas, 3000), aviso: txt(c.aviso, 300),
    });
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
