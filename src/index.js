const KINDS = new Set(["feeding", "sleep", "diaper", "pumping", "freezing", "thawing", "tummy_time"]);
const DETAIL_TABLES = ["feeding_details", "diaper_details", "pumping_details", "tummy_time_details", "thaw_details"];

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
const fail = (message, status = 400) => json({ error: message }, status);
const nowIso = () => new Date().toISOString();
const isDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00Z")) && new Date(value + "T00:00:00Z").toISOString().slice(0, 10) === value;
const isIso = (value) => typeof value === "string" && !Number.isNaN(Date.parse(value));
const positiveInt = (value) => Number.isInteger(value) && value > 0;
const uuid = () => crypto.randomUUID();

function dateParts(date) {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day };
}

function zonedMidnightUtc(date, timeZone = "Europe/Warsaw") {
  const { year, month, day } = dateParts(date);
  const target = Date.UTC(year, month - 1, day);
  let candidate = target;
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  });
  for (let i = 0; i < 3; i += 1) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(candidate)).map((part) => [part.type, part.value]));
    const represented = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
    candidate += target - represented;
  }
  return new Date(candidate);
}

function nextCalendarDate(date) {
  const { year, month, day } = dateParts(date);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

function activitySelect() {
  return `SELECT a.id, a.kind, a.occurred_at AS occurredAt, a.ended_at AS endedAt, a.note,
    a.created_at AS createdAt, a.updated_at AS updatedAt,
    f.amount_ml AS amountMl, d.diaper_type AS diaperType,
    p.side AS side, p.left_ml AS leftMl, p.right_ml AS rightMl,
    t.duration_minutes AS durationMinutes,
    b.frozen_on AS frozenOn, b.amount_ml AS bagAmountMl,
    th.frozen_on AS thawedBagDate, th.amount_ml AS thawedBagAmountMl
    FROM activities a
    LEFT JOIN feeding_details f ON f.activity_id = a.id
    LEFT JOIN diaper_details d ON d.activity_id = a.id
    LEFT JOIN pumping_details p ON p.activity_id = a.id
    LEFT JOIN tummy_time_details t ON t.activity_id = a.id
    LEFT JOIN freezer_bags b ON b.frozen_activity_id = a.id
    LEFT JOIN thaw_details th ON th.activity_id = a.id`;
}

function detailsFor(row) {
  switch (row.kind) {
    case "feeding": return { amountMl: row.amountMl };
    case "diaper": return { diaperType: row.diaperType };
    case "pumping": return { side: row.side, leftMl: row.leftMl, rightMl: row.rightMl };
    case "tummy_time": return { durationMinutes: row.durationMinutes };
    case "freezing": return { frozenOn: row.frozenOn, amountMl: row.bagAmountMl };
    case "thawing": return { frozenOn: row.thawedBagDate, amountMl: row.thawedBagAmountMl };
    default: return {};
  }
}

function toActivity(row) {
  return {
    id: row.id, kind: row.kind, occurredAt: row.occurredAt, endedAt: row.endedAt,
    note: row.note, createdAt: row.createdAt, updatedAt: row.updatedAt,
    details: detailsFor(row)
  };
}

function validatePayload(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "Nieprawidłowe dane.";
  if (!KINDS.has(input.kind)) return "Wybierz prawidłowy rodzaj aktywności.";
  if (!isIso(input.occurredAt)) return "Podaj prawidłową datę i godzinę.";
  if (input.note != null && typeof input.note !== "string") return "Notatka musi być tekstem.";
  if (input.note && input.note.length > 1000) return "Notatka może mieć maksymalnie 1000 znaków.";
  const details = input.details || {};
  if (input.kind === "sleep") {
    if (!isIso(input.endedAt) || Date.parse(input.endedAt) <= Date.parse(input.occurredAt)) return "Koniec snu musi być późniejszy niż początek.";
  } else if (input.endedAt != null) return "Tylko sen może mieć czas końca.";
  if (["feeding", "freezing"].includes(input.kind) && !positiveInt(details.amountMl)) return "Ilość mleka musi być dodatnią liczbą całkowitą.";
  if (input.kind === "diaper" && !["pee", "poop", "mixed"].includes(details.diaperType)) return "Wybierz rodzaj pieluchy.";
  if (input.kind === "pumping") {
    if (!["left", "right", "both"].includes(details.side)) return "Wybierz stronę piersi.";
    if (details.side === "left" && (!positiveInt(details.leftMl) || details.rightMl != null)) return "Podaj ilość dla lewej piersi.";
    if (details.side === "right" && (!positiveInt(details.rightMl) || details.leftMl != null)) return "Podaj ilość dla prawej piersi.";
    if (details.side === "both" && (!positiveInt(details.leftMl) || !positiveInt(details.rightMl))) return "Podaj osobną ilość dla obu piersi.";
  }
  if (input.kind === "tummy_time" && !positiveInt(details.durationMinutes)) return "Czas na brzuszku musi wynosić co najmniej minutę.";
  if (input.kind === "freezing" && !isDate(details.frozenOn)) return "Wybierz datę zamrożenia.";
  if (input.kind === "thawing" && (!isDate(details.frozenOn) || !positiveInt(details.amountMl))) return "Wybierz woreczek do rozmrożenia.";
  return null;
}

function detailInsert(kind, id, d) {
  switch (kind) {
    case "feeding": return ["INSERT INTO feeding_details (activity_id, amount_ml) VALUES (?, ?)", [id, d.amountMl]];
    case "diaper": return ["INSERT INTO diaper_details (activity_id, diaper_type) VALUES (?, ?)", [id, d.diaperType]];
    case "pumping": return ["INSERT INTO pumping_details (activity_id, side, left_ml, right_ml) VALUES (?, ?, ?, ?)", [id, d.side, d.leftMl ?? null, d.rightMl ?? null]];
    case "tummy_time": return ["INSERT INTO tummy_time_details (activity_id, duration_minutes) VALUES (?, ?)", [id, d.durationMinutes]];
    case "freezing": return ["INSERT INTO freezer_bags (frozen_on, amount_ml, frozen_activity_id) VALUES (?, ?, ?)", [d.frozenOn, d.amountMl, id]];
    case "thawing": return ["INSERT INTO thaw_details (activity_id, frozen_on, amount_ml) VALUES (?, ?, ?)", [id, d.frozenOn, d.amountMl]];
    default: return null;
  }
}

function activityBase(input, id, stamp) {
  return [id, input.kind, new Date(input.occurredAt).toISOString(),
    input.kind === "sleep" ? new Date(input.endedAt).toISOString() : null,
    input.note?.trim() || null, stamp, stamp];
}

async function listRows(db, from, to, kind) {
  const clauses = ["a.occurred_at >= ?", "a.occurred_at < ?"];
  const values = [from, to];
  if (kind && kind !== "all") { clauses.push("a.kind = ?"); values.push(kind); }
  return db.prepare(`${activitySelect()} WHERE ${clauses.join(" AND ")} ORDER BY a.occurred_at DESC LIMIT 500`).bind(...values).all();
}

async function summary(db, date) {
  const start = zonedMidnightUtc(date);
  const end = zonedMidnightUtc(nextCalendarDate(date));
  const rows = (await listRows(db, start.toISOString(), end.toISOString(), "all")).results.map(toActivity);
  const overnightSleep = await db.prepare(`${activitySelect()} WHERE a.kind = 'sleep' AND a.occurred_at < ? AND a.ended_at > ? ORDER BY a.occurred_at DESC`).bind(end.toISOString(), start.toISOString()).all();
  const knownIds = new Set(rows.map((item) => item.id));
  for (const row of overnightSleep.results) if (!knownIds.has(row.id)) rows.push(toActivity(row));
  const last = {};
  const latestRows = await Promise.all([...KINDS].map((kind) => db.prepare(`${activitySelect()} WHERE a.kind = ? ORDER BY a.occurred_at DESC LIMIT 1`).bind(kind).first()));
  latestRows.filter(Boolean).forEach((row) => { last[row.kind] = toActivity(row); });
  const totals = { feedingMl: 0, sleepMinutes: 0, diapers: 0, pumpingLeftMl: 0, pumpingRightMl: 0, pumpingMl: 0, tummyMinutes: 0, frozenMl: 0, thawedMl: 0 };
  for (const item of rows) {
    if (item.kind === "feeding") totals.feedingMl += item.details.amountMl;
    if (item.kind === "diaper") totals.diapers += 1;
    if (item.kind === "pumping") {
      totals.pumpingLeftMl += item.details.leftMl || 0;
      totals.pumpingRightMl += item.details.rightMl || 0;
    }
    if (item.kind === "tummy_time") totals.tummyMinutes += item.details.durationMinutes;
    if (item.kind === "freezing") totals.frozenMl += item.details.amountMl;
    if (item.kind === "thawing") totals.thawedMl += item.details.amountMl;
    if (item.kind === "sleep") {
      const overlapStart = Math.max(Date.parse(item.occurredAt), start.getTime());
      const overlapEnd = Math.min(Date.parse(item.endedAt), end.getTime());
      totals.sleepMinutes += Math.max(0, Math.round((overlapEnd - overlapStart) / 60000));
    }
  }
  totals.pumpingMl = totals.pumpingLeftMl + totals.pumpingRightMl;
  const inventory = await db.prepare("SELECT COUNT(*) AS bagCount, COALESCE(SUM(amount_ml), 0) AS stockMl FROM freezer_bags WHERE thawed_on IS NULL").first();
  return { date, last, totals, inventory };
}

async function freezer(db) {
  const bags = await db.prepare(`SELECT frozen_on AS frozenOn, amount_ml AS amountMl
    FROM freezer_bags WHERE thawed_on IS NULL ORDER BY frozen_on ASC, amount_ml ASC`).all();
  const history = await db.prepare(`SELECT frozen_on AS frozenOn, amount_ml AS amountMl, thawed_on AS thawedOn
    FROM freezer_bags WHERE thawed_on IS NOT NULL ORDER BY thawed_on DESC LIMIT 100`).all();
  const total = bags.results.reduce((sum, bag) => sum + bag.amountMl, 0);
  return { bags: bags.results, history: history.results, totalMl: total, bagCount: bags.results.length };
}

async function handleCreate(db, input) {
  const validation = validatePayload(input);
  if (validation) return fail(validation);
  const id = uuid();
  const stamp = nowIso();
  const base = input.kind === "thawing"
    ? ["INSERT INTO activities (id, kind, occurred_at, ended_at, note, created_at, updated_at) VALUES (?, ?, ?, NULL, ?, ?, ?)", [id, input.kind, new Date(input.occurredAt).toISOString(), input.note?.trim() || null, stamp, stamp]]
    : ["INSERT INTO activities (id, kind, occurred_at, ended_at, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)", activityBase(input, id, stamp)];
  const detail = detailInsert(input.kind, id, input.details);
  const statements = [db.prepare(base[0]).bind(...base[1])];
  if (input.kind === "freezing") statements.push(db.prepare(detail[0]).bind(...detail[1]));
  else if (input.kind === "thawing") {
    statements.push(db.prepare("UPDATE freezer_bags SET thawed_on = ?, thaw_activity_id = ? WHERE frozen_on = ? AND amount_ml = ? AND thawed_on IS NULL").bind(input.details.frozenOn, id, input.details.frozenOn, input.details.amountMl));
    statements.push(db.prepare(detail[0]).bind(...detail[1]));
  } else if (detail) statements.push(db.prepare(detail[0]).bind(...detail[1]));
  try {
    await db.batch(statements);
    return json({ id }, 201);
  } catch (error) {
    const message = String(error?.message || "");
    if (message.includes("UNIQUE constraint failed: freezer_bags.frozen_on")) return fail("Istnieje już woreczek o tej dacie i ilości.", 409);
    if (message.includes("FOREIGN KEY constraint failed") || message.includes("freezer_bags") || message.includes("freezer bag")) return fail("Ten woreczek nie jest dostępny. Odśwież zapas i spróbuj ponownie.", 409);
    throw error;
  }
}

async function getRawActivity(db, id) {
  return db.prepare(`${activitySelect()} WHERE a.id = ?`).bind(id).first();
}

async function handleUpdate(db, id, input) {
  const validation = validatePayload(input);
  if (validation) return fail(validation);
  const old = await getRawActivity(db, id);
  if (!old) return fail("Nie znaleziono aktywności.", 404);
  if (old.kind === "freezing" && old.frozenOn && (old.kind !== input.kind || old.frozenOn !== input.details?.frozenOn || old.bagAmountMl !== input.details?.amountMl) && old.thawActivityId) return fail("Nie można zmienić zamrożonego woreczka, który został już rozmrożony.", 409);
  if (old.kind === "thawing" && input.kind !== "thawing") return fail("Wpis rozmrożenia można usunąć, ale nie zmienić jego rodzaju.", 400);
  const stamp = nowIso();
  const statements = [];
  const sameBag = old.kind === "freezing" && input.kind === "freezing" && old.frozenOn === input.details?.frozenOn && old.bagAmountMl === input.details?.amountMl;
  if (old.kind === "freezing" && !sameBag) {
    statements.push(db.prepare("DELETE FROM freezer_bags WHERE frozen_on = ? AND amount_ml = ? AND thawed_on IS NULL").bind(old.frozenOn, old.bagAmountMl));
  }
  if (old.kind === "thawing") {
    statements.push(db.prepare("UPDATE freezer_bags SET thawed_on = NULL, thaw_activity_id = NULL WHERE thaw_activity_id = ?").bind(id));
    statements.push(db.prepare("DELETE FROM thaw_details WHERE activity_id = ?").bind(id));
  }
  for (const table of DETAIL_TABLES) statements.push(db.prepare(`DELETE FROM ${table} WHERE activity_id = ?`).bind(id));
  statements.push(db.prepare("UPDATE activities SET kind = ?, occurred_at = ?, ended_at = ?, note = ?, updated_at = ? WHERE id = ?").bind(
    input.kind, new Date(input.occurredAt).toISOString(), input.kind === "sleep" ? new Date(input.endedAt).toISOString() : null,
    input.note?.trim() || null, stamp, id
  ));
  const detail = detailInsert(input.kind, id, input.details);
  if (input.kind === "freezing" && !sameBag) statements.push(db.prepare(detail[0]).bind(...detail[1]));
  else if (input.kind === "thawing") {
    statements.push(db.prepare("UPDATE freezer_bags SET thawed_on = ?, thaw_activity_id = ? WHERE frozen_on = ? AND amount_ml = ? AND thawed_on IS NULL").bind(input.details.frozenOn, id, input.details.frozenOn, input.details.amountMl));
    statements.push(db.prepare(detail[0]).bind(...detail[1]));
  } else if (detail) statements.push(db.prepare(detail[0]).bind(...detail[1]));
  try {
    await db.batch(statements);
    return json({ id });
  } catch (error) {
    const message = String(error?.message || "");
    if (message.includes("UNIQUE constraint failed: freezer_bags.frozen_on")) return fail("Istnieje już woreczek o tej dacie i ilości.", 409);
    if (message.includes("FOREIGN KEY constraint failed") || message.includes("freezer_bags") || message.includes("freezer bag")) return fail("Nie można wykonać tej zmiany dla wybranego woreczka.", 409);
    throw error;
  }
}

async function handleDelete(db, id) {
  const old = await getRawActivity(db, id);
  if (!old) return fail("Nie znaleziono aktywności.", 404);
  if (old.kind === "freezing" && old.thawActivityId) return fail("Nie można usunąć woreczka, który został już rozmrożony.", 409);
  try {
    if (old.kind === "thawing") {
      await db.batch([
        db.prepare("UPDATE freezer_bags SET thawed_on = NULL, thaw_activity_id = NULL WHERE thaw_activity_id = ?").bind(id),
        db.prepare("DELETE FROM activities WHERE id = ?").bind(id)
      ]);
    } else await db.prepare("DELETE FROM activities WHERE id = ?").bind(id).run();
    return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (String(error?.message || "").includes("FOREIGN KEY")) return fail("Nie można usunąć tego wpisu, ponieważ woreczek jest powiązany z rozmrożeniem.", 409);
    throw error;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS", "access-control-allow-headers": "content-type" } });
    try {
      if (url.pathname === "/api/health" && request.method === "GET") return json({ ok: true, service: "bobo-spy" });
      if (url.pathname === "/api/summary" && request.method === "GET") {
        const date = url.searchParams.get("date");
        if (!isDate(date)) return fail("Podaj datę w formacie YYYY-MM-DD.");
        return json(await summary(env.DB, date));
      }
      if (url.pathname === "/api/activities" && request.method === "GET") {
        const date = url.searchParams.get("date");
        if (!isDate(date)) return fail("Podaj datę w formacie YYYY-MM-DD.");
        const from = zonedMidnightUtc(date).toISOString();
        const to = zonedMidnightUtc(nextCalendarDate(date)).toISOString();
        const result = await listRows(env.DB, from, to, url.searchParams.get("kind") || "all");
        return json({ activities: result.results.map(toActivity) });
      }
      if (url.pathname === "/api/activities" && request.method === "POST") {
        let input; try { input = await request.json(); } catch { return fail("Treść żądania musi być poprawnym JSON-em."); }
        return await handleCreate(env.DB, input);
      }
      const match = url.pathname.match(/^\/api\/activities\/([\w-]+)$/);
      if (match && request.method === "PUT") {
        let input; try { input = await request.json(); } catch { return fail("Treść żądania musi być poprawnym JSON-em."); }
        return await handleUpdate(env.DB, match[1], input);
      }
      if (match && request.method === "DELETE") return await handleDelete(env.DB, match[1]);
      if (url.pathname === "/api/freezer" && request.method === "GET") return json(await freezer(env.DB));
      return fail("Nie znaleziono endpointu.", 404);
    } catch (error) {
      console.error("Bobo Spy API error", error);
      return fail("Wystąpił błąd serwera. Spróbuj ponownie.", 500);
    }
  }
};

