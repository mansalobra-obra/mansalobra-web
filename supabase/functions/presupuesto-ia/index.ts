// Pressupost amb IA. Des de l'app, en sortir d'una visita:
//  POST {accion:'crear', fotos:[rutes al bucket «obras»], texto, cliente, telefono, email, direccion, municipio, oportunidad_id}
//    -> Claude mira les fotos i l'explicació, fa les partides amb els preus de la calculadora i dels pressupostos anteriors,
//       proposa dates segons la feina que ja hi ha a l'agenda, i deixa un ESBORRANY de pressupost. Torna {id}.
//  POST {accion:'ajustar', id, texto}  -> aplica els canvis demanats (de veu o escrits) a l'esborrany. Torna {id}.
// Només per a membres de l'equip (JWT de Supabase). Secret: ANTHROPIC_API_KEY.
import { admin, cors, json, miembro } from "../_shared/comun.ts";

const RAW = "https://raw.githubusercontent.com/mansalobra-obra/mansalobra-web/main";
const MODELO = "claude-sonnet-5-5";
const MAX_FOTOS = 10;

// Festius a Catalunya (i Sabadell) per no posar-hi dies de feina
const FESTIUS = ["2026-12-25", "2026-12-26", "2027-01-01", "2027-01-06", "2027-03-26", "2027-03-29", "2027-05-01", "2027-06-24",
  "2027-08-15", "2027-09-11", "2027-10-12", "2027-11-01", "2027-12-06", "2027-12-08", "2027-12-25", "2027-12-26"];

function b64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function planPagos(total: number) {
  if (total < 1000) return [{ concepto: "Al acabar la obra", pct: 100 }];
  if (total < 6000) return [{ concepto: "Al aceptar el presupuesto (materiales)", pct: 30 }, { concepto: "Al acabar la obra", pct: 70 }];
  return [{ concepto: "Al aceptar el presupuesto (materiales)", pct: 30 }, { concepto: "A mitad de obra", pct: 40 }, { concepto: "Al acabar la obra", pct: 30 }];
}

async function precios() {
  const r = await fetch(`${RAW}/src/src.html`);
  const src = r.ok ? await r.text() : "";
  return (src.match(/const P = \{[\s\S]*?\n\};/)?.[0] ?? "") + "\n" + (src.match(/const SV=\[[\s\S]*?\n\];/)?.[0] ?? "");
}

async function agenda(db: ReturnType<typeof admin>) {
  const hoy = new Date().toISOString().slice(0, 10);
  const fins = new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10);
  const [{ data: dias }, { data: obras }] = await Promise.all([
    db.from("obra_dias").select("fecha, obra_id, quien").gte("fecha", hoy).lte("fecha", fins).order("fecha"),
    db.from("obras").select("id, titulo, estado, fecha_inicio, fecha_fin_prevista, responsable").in("estado", ["planificada", "en_curso", "pausada"]),
  ]);
  return { hoy, dias_ocupados: dias ?? [], obras_abiertas: obras ?? [] };
}

async function anteriores(db: ReturnType<typeof admin>) {
  const { data } = await db.from("presupuestos").select("titulo, municipio, partidas, plazo, estado").order("created_at", { ascending: false }).limit(15);
  return (data ?? []).map((p: any) => ({ titulo: p.titulo, estado: p.estado, plazo: p.plazo, partidas: (p.partidas ?? []).map((x: any) => [x.concepto, x.cantidad, x.unidad, x.precio]) }));
}

const SISTEMA = (ctx: string) => `Eres el jefe de obra y presupuestista de Mans a l'Obra, la empresa de reformas de Llorenç y David en Sabadell y el Vallès.
Ellos lo hacen TODO ellos mismos (albañilería, pintura, fontanería, electricidad, pladur, suelos, cocinas, baños): nunca hablas de subcontratar.
Acaban de salir de una visita. Con las FOTOS y su EXPLICACIÓN (dictada por voz, puede tener errores de transcripción) haces el presupuesto que le mandarán al cliente hoy mismo.

Cómo lo haces:
- Partidas claras para el cliente, en castellano, agrupadas en orden de obra (protección y derribo, albañilería, instalaciones, revestimientos, carpintería, pintura, limpieza y retirada de escombros). Cada partida: concepto (qué se hace y con qué, sin jerga innecesaria), cantidad, unidad (m², ml, ud, h, pa = partida alzada) y precio unitario SIN IVA.
- Precios: usa los de la calculadora de la web y los de los presupuestos anteriores como referencia (están más abajo). Los de la calculadora son por m² de vivienda o por trabajo completo: repártelos en partidas con sentido. Si algo no está, usa precios razonables de mercado del Vallès (Barcelona) para una empresa pequeña, sin inflar.
- Medidas: sácalas de la explicación. Si no las dicen, estímalas por las fotos y apúntalo en "supuestos" («baño de unos 4 m², calculado por las fotos»).
- Materiales: si no dicen la calidad, calidad media; dilo en "supuestos". Si el cliente pone material, dilo en la partida («colocación, material a cargo del cliente»).
- Nunca inventes cosas que no se ven ni se dicen. Lo que no esté claro va a "preguntas" (cosas que deben confirmar antes de enviarlo) y, si afecta al precio, pon la opción más probable.
- Incluye siempre retirada de escombros y limpieza final si hay obra, y protección si hay polvo.
- No pongas «presupuesto cerrado» ni «sin sorpresas». Las notas para el cliente dicen que si al abrir aparece algo que no se podía ver, se le enseña y se le dice el precio antes de hacer nada.
- IVA: pon 21. Si parece una vivienda de un particular, añade en "preguntas": «¿Aplica el IVA reducido del 10 %? (vivienda de particular, con más de 2 años, y materiales por debajo del 40 % de la base)».
- Fechas: propón el inicio en el primer hueco libre a partir de 5 días laborables desde hoy, sin pisar los días ocupados ni las obras abiertas de la agenda (son 2 personas: si hay una obra pequeña de 1 persona se puede solapar, dilo). Solo lunes a viernes y sin festivos. Calcula los días de trabajo por fases realistas (p. ej. un baño completo ~10-15 días laborables; pintar 80 m² ~3 días con 2 personas). Si alguna fase depende de material con plazo (mampara, muebles de cocina, encimera), tenlo en cuenta y dilo.
- "plazo" es una frase para el cliente: «Empezamos el lunes 11 de enero de 2027 y acabamos el viernes 22 de enero (10 días laborables).»

${ctx}

Devuelve SOLO un JSON válido dentro de <presupuesto>…</presupuesto> con estas claves:
{"titulo": "Reforma del baño", "resumen": "2-3 frases para el equipo: qué se hace", "partidas": [{"concepto": "…", "cantidad": 4.5, "unidad": "m²", "precio": 45}],
 "iva_pct": 21, "fecha_inicio": "AAAA-MM-DD", "fecha_fin": "AAAA-MM-DD", "dias_laborables": 10,
 "fases": [{"nombre": "Derribo y retirada", "desde": "AAAA-MM-DD", "hasta": "AAAA-MM-DD", "quien": "Llorenç y David"}],
 "plazo": "frase para el cliente", "notas": "notas para el cliente (breves)",
 "materiales": ["lista de materiales a pedir, con cantidades aproximadas"], "supuestos": ["…"], "preguntas": ["…"]}`;

async function claude(sistema: string, contenido: unknown[]) {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new Error("Falta la clave de Claude (ANTHROPIC_API_KEY)");
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODELO, max_tokens: 8000, system: sistema, messages: [{ role: "user", content: contenido }] }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Claude: " + (j?.error?.message ?? r.status));
  const t = (j.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");
  const m = t.match(/<presupuesto>([\s\S]*?)<\/presupuesto>/);
  if (!m) throw new Error("La IA no ha devuelto el presupuesto");
  const p = JSON.parse(m[1].trim().replace(/^```(json)?|```$/g, ""));
  p.partidas = (p.partidas ?? []).map((x: any) => ({
    concepto: String(x.concepto ?? "").trim(), cantidad: Number(x.cantidad) || 1, unidad: String(x.unidad ?? "ud"), precio: Math.round((Number(x.precio) || 0) * 100) / 100,
  })).filter((x: any) => x.concepto);
  if (!p.partidas.length) throw new Error("La IA no ha hecho ninguna partida");
  return p;
}

function filaDe(p: any) {
  const base = p.partidas.reduce((s: number, x: any) => s + x.cantidad * x.precio, 0);
  const iva = Number(p.iva_pct) === 10 ? 10 : 21;
  return {
    titulo: String(p.titulo || "Reforma").slice(0, 120), partidas: p.partidas, iva_pct: iva, plazo: p.plazo || null,
    pagos: planPagos(base * (1 + iva / 100)),
    notas: p.notas || "Precio para los trabajos descritos. Si en la obra aparece algo que no se podía ver antes, te lo enseñamos y te decimos el precio antes de hacer nada: ningún extra sin tu sí.",
    ia: { resumen: p.resumen, supuestos: p.supuestos ?? [], preguntas: p.preguntas ?? [], fases: p.fases ?? [], materiales: p.materiales ?? [],
          fecha_inicio: p.fecha_inicio ?? null, fecha_fin: p.fecha_fin ?? null, dias_laborables: p.dias_laborables ?? null },
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const quien = await miembro(req);
  if (!quien) return json({ error: "No autorizado" }, 401);
  const db = admin();
  try {
    const b = await req.json();
    const [tabla, ag, prev] = await Promise.all([precios(), agenda(db), anteriores(db)]);
    const ctx = `HOY: ${ag.hoy}. Festivos: ${FESTIUS.join(", ")}.\n\nAGENDA (días ya ocupados y obras abiertas):\n${JSON.stringify({ dias: ag.dias_ocupados, obras: ag.obras_abiertas })}\n\n` +
      `PRECIOS DE LA CALCULADORA DE LA WEB (sin IVA; P = €/m² o por trabajo; [mínimo, máximo]):\n${tabla}\n\nPRESUPUESTOS ANTERIORES (concepto, cantidad, unidad, precio):\n${JSON.stringify(prev)}`;

    if (b.accion === "ajustar") {
      const { data: pr } = await db.from("presupuestos").select("*").eq("id", b.id).maybeSingle();
      if (!pr) return json({ error: "No encuentro el presupuesto" }, 404);
      if (pr.estado === "aceptado") return json({ error: "Este presupuesto ya está aceptado: no se cambia" }, 400);
      const actual = { titulo: pr.titulo, partidas: pr.partidas, iva_pct: pr.iva_pct, plazo: pr.plazo, notas: pr.notas, ...(pr.ia ?? {}) };
      const contenido = [{ type: "text", text: `Presupuesto actual:\n${JSON.stringify(actual, null, 1)}\n\n${quien} pide estos cambios (dictados por voz, pueden tener errores): «${String(b.texto ?? "").slice(0, 4000)}».\n\nAplica exactamente lo que pide, recalcula fechas si cambia la duración, y no cambies nada más. Devuelve el presupuesto completo con el mismo formato.` }];
      const p = await claude(SISTEMA(ctx), contenido);
      const fila = filaDe(p);
      fila.ia = { ...(pr.ia ?? {}), ...fila.ia, explicacion: pr.ia?.explicacion, cambios: [...(pr.ia?.cambios ?? []), { quien, texto: b.texto, cuando: new Date().toISOString() }] };
      const { error } = await db.from("presupuestos").update({ ...fila, updated_by: quien }).eq("id", pr.id);
      if (error) throw error;
      return json({ id: pr.id });
    }

    // crear
    const rutes: string[] = (b.fotos ?? []).slice(0, MAX_FOTOS);
    const contenido: unknown[] = [];
    for (const [i, ruta] of rutes.entries()) {
      const { data, error } = await db.storage.from("obras").download(ruta);
      if (error || !data) continue;
      contenido.push({ type: "text", text: `Foto ${i + 1}:` });
      contenido.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: b64(await data.arrayBuffer()) } });
    }
    const texto = String(b.texto ?? "").trim();
    if (!texto && !contenido.length) return json({ error: "Pon al menos unas fotos o una explicación" }, 400);
    contenido.push({ type: "text", text: `Cliente: ${b.cliente || "(sin nombre)"}${b.municipio ? ", " + b.municipio : ""}.\n\nEXPLICACIÓN DE ${quien} (dictada al salir de la visita):\n«${texto.slice(0, 8000) || "(sin explicación: guíate por las fotos y pon todas las dudas en preguntas)"}»\n\nHaz el presupuesto.` });
    const p = await claude(SISTEMA(ctx), contenido);
    const fila: any = filaDe(p);
    fila.ia.explicacion = texto;
    const { data: nou, error } = await db.from("presupuestos").insert({
      ...fila, cliente: String(b.cliente || "Cliente").slice(0, 120), telefono: b.telefono || null, email: b.email || null,
      direccion: b.direccion || null, municipio: b.municipio || null, oportunidad_id: b.oportunidad_id || null, fotos: rutes, updated_by: quien,
    }).select("id").single();
    if (error) throw error;
    return json({ id: nou.id });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
