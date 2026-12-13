// Calendari de l'equip.
// - GET ?t=TOKEN → fitxer .ics per subscriure-s'hi des de Google Calendar o el calendari del mòbil
//   (visites a clients, dies d'obra, entregues i tasques amb data).
// - GET ?google=1 amb l'usuari de l'app → esdeveniments del calendari de Google compartit, per veure'ls a l'app.
import { admin, configGet, cors, json, miembro } from "../_shared/comun.ts";

const pad = (n: number) => String(n).padStart(2, "0");
const diaICS = (iso: string) => iso.slice(0, 10).replaceAll("-", "");
const utcICS = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
const escICS = (s: unknown) => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
function plegar(l: string) {
  const out: string[] = [];
  const enc = new TextEncoder();
  let cur = "";
  for (const ch of l) {
    if (enc.encode(cur + ch).length > 73) { out.push(cur); cur = " " + ch; } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n");
}
const sumaDia = (iso: string, n = 1) => { const d = new Date(iso.slice(0, 10) + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

type Ev = { uid: string; titulo: string; dia?: string; inicio?: Date; fin?: Date; lugar?: string; desc?: string };

async function eventos(): Promise<Ev[]> {
  const db = admin();
  const desde = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
  const [ops, dias, obras, tareas] = await Promise.all([
    db.from("oportunidades").select("id,nombre,telefono,servicio,direccion,municipio,visita_fecha,responsable,estado").not("visita_fecha", "is", null).gte("visita_fecha", desde),
    db.from("obra_dias").select("id,obra_id,fecha,quien,nota").gte("fecha", desde),
    db.from("obras").select("id,titulo,cliente,telefono,direccion,municipio,fecha_fin_prevista,estado"),
    db.from("tareas").select("id,titulo,detalle,owner,fecha,estado").eq("estado", "pendiente").not("fecha", "is", null),
  ]);
  const ob = new Map((obras.data ?? []).map((o) => [o.id, o]));
  const lugar = (x: { direccion?: string | null; municipio?: string | null }) => [x.direccion, x.municipio].filter(Boolean).join(", ");
  const ev: Ev[] = [];
  for (const o of ops.data ?? []) {
    if (o.estado === "perdido") continue;
    const ini = new Date(o.visita_fecha);
    ev.push({ uid: `visita-${o.id}`, titulo: `Visita: ${o.nombre}${o.servicio ? " · " + o.servicio : ""}${o.responsable ? " (" + o.responsable + ")" : ""}`,
      inicio: ini, fin: new Date(ini.getTime() + 3600e3), lugar: lugar(o), desc: `Tel. ${o.telefono ?? ""}\nhttps://www.mansalobra.com/app/#op/${o.id}` });
  }
  for (const d of dias.data ?? []) {
    const o = ob.get(d.obra_id); if (!o || o.estado === "cancelada") continue;
    ev.push({ uid: `dia-${d.id}`, titulo: `Obra: ${o.titulo}${(d.quien ?? []).length ? " (" + d.quien.join(" y ") + ")" : ""}`, dia: d.fecha,
      lugar: lugar(o), desc: `${d.nota ?? ""}\n${o.cliente ?? ""} · ${o.telefono ?? ""}\nhttps://www.mansalobra.com/app/#ob/${o.id}` });
  }
  for (const o of obras.data ?? []) {
    if (!o.fecha_fin_prevista || ["terminada", "cancelada"].includes(o.estado)) continue;
    ev.push({ uid: `entrega-${o.id}`, titulo: `Entrega: ${o.titulo} · ${o.cliente ?? ""}`, dia: o.fecha_fin_prevista, lugar: lugar(o),
      desc: `https://www.mansalobra.com/app/#ob/${o.id}` });
  }
  for (const t of tareas.data ?? []) {
    ev.push({ uid: `tarea-${t.id}`, titulo: `Tarea${t.owner ? " (" + t.owner + ")" : ""}: ${t.titulo}`, dia: t.fecha,
      desc: `${t.detalle ?? ""}\nhttps://www.mansalobra.com/app/#ta/${t.id}` });
  }
  return ev;
}

function ics(ev: Ev[]) {
  const ahora = utcICS(new Date());
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Mans a l'Obra//App//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:Mans a l'Obra (app)", "X-WR-TIMEZONE:Europe/Madrid", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"];
  for (const e of ev) {
    L.push("BEGIN:VEVENT", `UID:${e.uid}@mansalobra.com`, `DTSTAMP:${ahora}`);
    if (e.dia) L.push(`DTSTART;VALUE=DATE:${diaICS(e.dia)}`, `DTEND;VALUE=DATE:${diaICS(sumaDia(e.dia))}`);
    else L.push(`DTSTART:${utcICS(e.inicio!)}`, `DTEND:${utcICS(e.fin!)}`);
    L.push(`SUMMARY:${escICS(e.titulo)}`);
    if (e.lugar) L.push(`LOCATION:${escICS(e.lugar)}`);
    if (e.desc) L.push(`DESCRIPTION:${escICS(e.desc.trim())}`);
    L.push("END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return L.map(plegar).join("\r\n") + "\r\n";
}

// Lector senzill del .ics de Google (sense repeticions: només la primera vegada de cada esdeveniment repetit)
function leerGoogle(txt: string) {
  const lineas = txt.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const out: { titulo: string; dia?: string; inicio?: string; fin?: string; lugar?: string; repite?: boolean }[] = [];
  let e: Record<string, string> | null = null;
  const fecha = (k: string, v: string) => {
    if (/VALUE=DATE/.test(k) || /^\d{8}$/.test(v)) return { dia: `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}` };
    const m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
    if (!m) return {};
    const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
    if (m[7]) return { hora: new Date(iso + "Z").toISOString() };
    // TZID local: Europe/Madrid (desplaçament segons la data)
    const prov = new Date(iso + "Z");
    const madrid = new Date(prov.toLocaleString("en-US", { timeZone: "Europe/Madrid" }));
    const utc = new Date(prov.toLocaleString("en-US", { timeZone: "UTC" }));
    return { hora: new Date(prov.getTime() - (madrid.getTime() - utc.getTime())).toISOString() };
  };
  for (const l of lineas) {
    if (l === "BEGIN:VEVENT") { e = {}; continue; }
    if (l === "END:VEVENT" && e) {
      const i = fecha(e.__ks ?? "", e.DTSTART ?? ""), f = fecha(e.__ke ?? "", e.DTEND ?? "");
      if (e.STATUS !== "CANCELLED") out.push({ titulo: (e.SUMMARY ?? "(sin título)").replace(/\\([,;\\])/g, "$1").replace(/\\n/g, " "),
        dia: i.dia, inicio: i.hora, fin: f.hora, lugar: e.LOCATION?.replace(/\\([,;\\])/g, "$1"), repite: !!e.RRULE });
      e = null; continue;
    }
    if (!e) continue;
    const p = l.indexOf(":"); if (p < 0) continue;
    const k = l.slice(0, p), v = l.slice(p + 1), base = k.split(";")[0];
    if (base === "DTSTART") e.__ks = k; if (base === "DTEND") e.__ke = k;
    e[base] = v;
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const u = new URL(req.url);
    if (u.searchParams.get("google")) {
      if (!(await miembro(req))) return json({ error: "NO_AUTORIZADO" }, 401);
      const url = await configGet("calendario_google");
      if (!url) return json({ eventos: [], configurado: false });
      const r = await fetch(url);
      if (!r.ok) return json({ error: "No se ha podido leer el calendario de Google (" + r.status + ")" }, 502);
      const desde = new Date(Date.now() - 864e5).toISOString().slice(0, 10), hasta = new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10);
      const ev = leerGoogle(await r.text()).filter((x) => { const d = (x.dia ?? x.inicio ?? "").slice(0, 10); return d >= desde && d <= hasta; });
      return json({ eventos: ev, configurado: true });
    }
    const t = u.searchParams.get("t") ?? "";
    const real = await configGet("calendario_token");
    if (!t || !real || t !== real) return new Response("No autorizado", { status: 401, headers: cors });
    return new Response(ics(await eventos()), {
      headers: { ...cors, "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "no-cache", "Content-Disposition": 'inline; filename="mansalobra.ics"' },
    });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
