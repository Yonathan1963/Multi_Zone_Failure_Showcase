/* Multi-zone Failure Showcase: rendering and playback. No dependencies. */
"use strict";
(function () {
const UI = {
  en: {
    title: "Multi-zone Failure Showcase",
    subtitle: "Part 17 of “Learning by Doing: AI Data Centers & AI Networking Infrastructure” · A multi-zone AI data center region",
    restart: "Restart", back: "Back", step: "Step", play: "Play", pause: "Pause", again: "Replay", speed: "Speed", stepword: "Step", clock: "Incident clock",
    scenh: "1. Pick a scenario", concepth: "2. Pick a design concept", spech: "This design", predh: "3. Your prediction",
    predq: "Before you press Play: what happens when the zone fails?", p_ok: "Survives", p_deg: "Degrades", p_fail: "Fails",
    lgrep: "replica (8 accelerators)", lgdown: "lost", lghot: "overloaded", lgvote: "voting replica", lglead: "leader / primary", lgflow: "requests per second",
    charth: "Served vs. target, per step", allsteps: "All steps",
    foot: "Simulation for learning: all designs, numbers and times are illustrative. Scenario 1 follows the pattern of the public Google Cloud incident report for europe-west9 (April 2023). No real systems are called.",
    keys: "Keys: Space = play/pause, → = step, ← = back.",
    served: "Served", failed: "Failed or rejected", queued: "queued", rps: "req/s", of: "of",
    stepof: (a, b) => `Step ${a} of ${b}`,
    zst: { ok: "healthy", gray: "gray failure", fire: "fire", dark: "dark", blocked: "shifted away", returning: "returning", overload: "overloaded" },
    gw: "Gateway", gws: { ok: "up", warn: "degraded", bad: "failing", down: "down" },
    load: "Load", leader: "leader",
    ops: { idle: "standing by", locked: "locked out", in: "logged in", wait: "waiting" },
    atk: { hidden: "not visible yet", probe: "probing", in: "inside, unnoticed", blocked: "blocked" },
    outcome: { ok: "Survives", deg: "Degrades as planned", fail: "Fails", unsafe: "Available, but not secure" },
    outIcon: { ok: "✅", deg: "🟠", fail: "❌", unsafe: "⚠️" },
    predYou: "Your prediction", predNone: "You didn’t make a prediction. Try it with the next concept.",
    predRight: "Right.", predWrong: "Not quite.", predUnsafe: "This one counts as a failure: the service stayed up, but the design fails security and audit.",
    lessonh: "Lesson", tryNext: "Try another concept:",
    introPlay: "<p>Press <b>Play</b> to break a zone and watch what happens, step by step. <b>Step</b> moves one step forward, <b>Pause</b> holds it.</p>",
    times: { "Result": "Result", "Days later": "Days later", "T+3 weeks": "T+3 weeks" }
  },
  de: {
    title: "Ausfall einer Zone: Showcase",
    subtitle: "Teil 17 von „Learning by Doing: AI Data Centers & AI Networking Infrastructure“ · Eine KI-Rechenzentrumsregion mit mehreren Zonen",
    restart: "Neustart", back: "Zurück", step: "Schritt", play: "Abspielen", pause: "Pause", again: "Nochmal", speed: "Tempo", stepword: "Schritt", clock: "Vorfall-Uhr",
    scenh: "1. Szenario wählen", concepth: "2. Designkonzept wählen", spech: "Dieses Design", predh: "3. Ihre Vorhersage",
    predq: "Bevor Sie auf Abspielen drücken: Was passiert, wenn die Zone ausfällt?", p_ok: "Übersteht", p_deg: "Eingeschränkt", p_fail: "Fällt aus",
    lgrep: "Replikat (8 Beschleuniger)", lgdown: "verloren", lghot: "überlastet", lgvote: "stimmberechtigtes Replikat", lglead: "Leader / Primary", lgflow: "Anfragen pro Sekunde",
    charth: "Bedient vs. Ziel, pro Schritt", allsteps: "Alle Schritte",
    foot: "Simulation zum Lernen: Alle Designs, Zahlen und Zeiten sind beispielhaft. Szenario 1 folgt dem Muster des öffentlichen Google-Cloud-Incident-Reports für europe-west9 (April 2023). Es werden keine echten Systeme aufgerufen.",
    keys: "Tasten: Leertaste = Abspielen/Pause, → = Schritt, ← = zurück.",
    served: "Bedient", failed: "Fehler oder abgelehnt", queued: "in Queue", rps: "Anfr./s", of: "von",
    stepof: (a, b) => `Schritt ${a} von ${b}`,
    zst: { ok: "gesund", gray: "Gray Failure", fire: "Brand", dark: "dunkel", blocked: "herausgenommen", returning: "kommt zurück", overload: "überlastet" },
    gw: "Gateway", gws: { ok: "läuft", warn: "eingeschränkt", bad: "fällt aus", down: "aus" },
    load: "Last", leader: "Leader",
    ops: { idle: "in Bereitschaft", locked: "ausgesperrt", in: "angemeldet", wait: "wartet" },
    atk: { hidden: "noch nicht sichtbar", probe: "tastet ab", in: "drin, unbemerkt", blocked: "blockiert" },
    outcome: { ok: "Übersteht", deg: "Planmäßig eingeschränkt", fail: "Fällt aus", unsafe: "Verfügbar, aber nicht sicher" },
    outIcon: { ok: "✅", deg: "🟠", fail: "❌", unsafe: "⚠️" },
    predYou: "Ihre Vorhersage", predNone: "Sie haben keine Vorhersage abgegeben. Probieren Sie es beim nächsten Konzept.",
    predRight: "Richtig.", predWrong: "Nicht ganz.", predUnsafe: "Das zählt als Ausfall: Der Dienst lief weiter, aber das Design fällt bei Sicherheit und Audit durch.",
    lessonh: "Lehre", tryNext: "Ein anderes Konzept ausprobieren:",
    introPlay: "<p>Drücken Sie <b>Abspielen</b>, um eine Zone ausfallen zu lassen, und sehen Sie Schritt für Schritt, was passiert. <b>Schritt</b> geht einen Schritt weiter, <b>Pause</b> hält an.</p>",
    times: { "Result": "Ergebnis", "Days later": "Tage später", "T+3 weeks": "T+3 Wochen" }
  }
};
const SC = window.SCENARIOS;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let lang = "en", si = 0, ck = "A";
let states = [], cur = -1, playing = false, elapsed = 0, lastTs = 0, speed = 1, prevState = null;
const preds = {}, seen = {};
const tx = v => v == null ? "" : (typeof v === "string" ? v : v[lang]);
const T = () => UI[lang];

/* ---------- state ---------- */
const isObj = v => v && typeof v === "object" && !Array.isArray(v);
function merge(a, p) { for (const k in p) { if (isObj(p[k]) && isObj(a[k])) merge(a[k], p[k]); else a[k] = isObj(p[k]) ? JSON.parse(JSON.stringify(p[k])) : p[k]; } return a; }
const concept = () => SC[si].concepts[ck];
const steps = () => concept().steps;
function build() {
  states = [];
  let s = JSON.parse(JSON.stringify(concept().init));
  states.init = s;
  for (const st of steps()) { s = merge(JSON.parse(JSON.stringify(s)), st.p || {}); states.push(s); }
}
const stateAt = i => i < 0 ? states.init : states[i];

/* ---------- hash ---------- */
function readHash() {
  const parts = location.hash.replace(/^#/, "").split("/");
  if (parts[0] === "de" || parts[0] === "en") lang = parts[0];
  else lang = (navigator.language || "").toLowerCase().startsWith("de") ? "de" : "en";
  const i = SC.findIndex(s => s.id === parts[1]);
  if (i >= 0) si = i;
  if (parts[2] && SC[si].concepts[parts[2].toUpperCase()]) ck = parts[2].toUpperCase();
}
function writeHash() { history.replaceState(null, "", `#${lang}/${SC[si].id}/${ck}`); }

/* ---------- left ---------- */
function renderLeft() {
  const t = T();
  $("scens").innerHTML = SC.map((s, i) => `<button class="scen" role="radio" aria-checked="${i === si}" data-s="${i}"><b>${esc(tx(s.title))}</b><small>${esc(tx(s.short))}</small></button>`).join("");
  $("scenintro").textContent = tx(SC[si].intro);
  $("concepts").innerHTML = Object.entries(SC[si].concepts).map(([k, c]) => {
    const key = SC[si].id + k, o = seen[key];
    const badge = o ? `<span class="seen o-${o}">${t.outIcon[o]} ${esc(t.outcome[o])}</span>` : "";
    return `<button class="concept" role="radio" aria-checked="${k === ck}" data-c="${k}"><span class="letter">${k}</span><span><b>${esc(tx(c.name))}</b><small>${esc(tx(c.desc))}</small>${badge}</span></button>`;
  }).join("");
  $("spec").innerHTML = concept().spec.map(x => `<li>${esc(tx(x))}</li>`).join("");
  const p = preds[SC[si].id + ck];
  document.querySelectorAll("[data-pred]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.pred === p)));
}

/* ---------- center ---------- */
function flowCls(z) {
  if (z.kind === "site") return "none";
  if (!z.load || z.st === "dark" || z.st === "blocked") return "off";
  if (z.gw === "bad") return "err";
  if (z.load > z.cap) return "over";
  return "";
}
function renderStage(s, hl, animateFrom) {
  const t = T();
  const zk = Object.keys(s.zones);
  const tmpl = zk.map(k => s.zones[k].kind === "site" ? "0.75fr" : "1fr").join(" ");
  const has = id => hl.includes(id) ? " hl" : "";
  const ops = s.ops ? `<div class="actor ${s.ops.st === "locked" ? "locked" : s.ops.st === "in" ? "in" : ""}${has("ops")}"><span class="ic">🧑‍💻</span><span><b>${esc(tx(s.ops.t))}</b><span class="s">${esc(t.ops[s.ops.st])}</span></span></div>` : `<div class="actor none"></div>`;
  const atk = s.atk ? `<div class="actor atk-${s.atk.st}${has("atk")}"><span class="ic">${s.atk.st === "blocked" ? "🛡" : "🕵"}</span><span><b>${esc(tx(s.atk.t))}</b><span class="s">${esc(t.atk[s.atk.st])}</span></span></div>` : `<div class="actor none"></div>`;
  let h = `<div class="toprow">${ops}<div class="actor users"><span class="ic">👥</span><b>${esc(tx(s.users))}</b></div>${atk}</div>`;
  h += `<div class="gw ${s.gwst}${has("gw")}">${esc(tx(s.gwt))}</div>`;
  h += `<div class="cols" style="grid-template-columns:${tmpl}">`;
  for (const k of zk) {
    const z = s.zones[k], fc = flowCls(z);
    if (fc === "none") { h += `<div class="flow"></div>`; continue; }
    const w = fc === "off" ? 0 : Math.max(3, Math.min(16, 2 + z.load / 5));
    h += `<div class="flow ${fc}"><span class="ln" style="width:${w}px"></span><span class="lab">${fc === "off" ? "0" : z.load} ${t.rps}</span></div>`;
  }
  h += `</div><div class="cols" style="grid-template-columns:${tmpl}">`;
  for (const k of zk) {
    const z = s.zones[k];
    h += `<div class="zone ${z.st} ${z.kind === "site" ? "site" : ""}${has(k)}" data-z="${k}">`;
    h += `<div class="zh"><span><b>${esc(tx(z.name))}</b> <small>${esc(tx(z.bld))}</small></span><span class="pill">${z.st === "fire" ? "🔥 " : ""}${esc(t.zst[z.st])}</span></div>`;
    if (z.kind !== "site") {
      const gs = z.gw || "ok";
      h += `<div class="gwchip">${t.gw}: <i class="${gs}">${esc(t.gws[gs])}</i></div>`;
      const down = Math.min(z.reps, z.rdown || 0), over = z.load > z.cap;
      h += `<div class="reps">` + Array.from({ length: z.reps }, (_, i) => `<span class="rep${i >= z.reps - down ? " down" : over ? " hot" : ""}"></span>`).join("") + `</div>`;
      const live = Math.max(0, z.cap * (z.reps - down) / z.reps), ratio = live ? z.load / live : (z.load ? 2 : 0);
      const pct = Math.min(100, ratio * 100), cls = ratio > 1 ? "bad" : ratio >= 0.85 ? "warn" : "";
      const from = animateFrom && animateFrom.zones[k] ? (() => { const p = animateFrom.zones[k]; const pl = Math.max(0, p.cap * (p.reps - Math.min(p.reps, p.rdown || 0)) / p.reps); return Math.min(100, (pl ? p.load / pl : 0) * 100); })() : pct;
      h += `<div class="bar"><i class="${cls}" data-w="${pct}" style="width:${from}%"></i></div>`;
      h += `<div class="loadtxt"><span>${t.load}</span><span><b class="${ratio > 1 ? "bad" : ""}">${z.load}</b> / ${Math.round(live)} ${t.rps}</span></div>`;
    }
    const chips = Object.entries(z.chips || {});
    if (chips.length) {
      h += `<div class="chips">` + chips.map(([ci, c]) => {
        const g = c.st === "lead" ? "★" : c.k === "voter" ? "◉" : c.k === "bg" ? "🔑" : c.k === "log" ? "🧾" : "▣";
        return `<div class="chip ${c.st} k-${c.k}${has(k + "." + ci)}"><span class="g">${g}</span><span>${esc(tx(c.t))}</span></div>`;
      }).join("") + `</div>`;
    }
    h += `</div>`;
  }
  h += `</div>`;
  $("stage").innerHTML = h;
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll(".bar i").forEach(i => i.style.width = i.dataset.w + "%")));
}

/* ---------- right ---------- */
function tile(label, val, st) { return `<div class="tile ${st || ""}"><small>${esc(label)}</small><b>${val}</b></div>`; }
function renderTiles(s) {
  const t = T(), m = s.m;
  const r = m.served / m.target, sst = r >= 1 ? "ok" : r >= 0.75 ? "warn" : "bad";
  let h = tile(t.served, `${m.served} / ${m.target} <small style="display:inline;text-transform:none">${t.rps}</small>`, sst);
  h += tile(t.failed, `${m.rej}${m.queued ? ` <small style="display:inline;text-transform:none">· ${m.queued} ${t.queued}</small>` : ""}`, m.rej > 5 ? "bad" : m.rej > 0 || m.queued ? "warn" : "ok");
  if (m.k1) h += tile(tx(m.k1.l), esc(tx(m.k1.v)), m.k1.st);
  if (m.k2) h += tile(tx(m.k2.l), esc(tx(m.k2.v)), m.k2.st);
  $("tiles").innerHTML = h;
}
function renderChart() {
  const n = steps().filter(x => !x.verdict).length;
  const W = 320, H = 96, L = 26, R = 8, top = 6, bot = 16, max = 80;
  const x = i => L + (n > 1 ? i * (W - L - R) / (n - 1) : 0), y = v => top + (H - top - bot) * (1 - Math.min(v, max) / max);
  let h = "";
  for (const v of [0, 30, 60]) h += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 4}" y="${y(v) + 3}" text-anchor="end">${v}</text>`;
  h += `<line x1="${L}" x2="${W - R}" y1="${y(60)}" y2="${y(60)}" stroke="var(--red)" stroke-dasharray="4 3"/>`;
  const upto = Math.min(cur, n - 1);
  if (upto >= 0) {
    const pts = (f) => states.slice(0, upto + 1).map((s, i) => `${x(i)},${y(f(s))}`).join(" ");
    h += `<polyline points="${pts(s => s.m.rej)}" fill="none" stroke="var(--red)" stroke-width="2" opacity=".7"/>`;
    h += `<polyline points="${pts(s => s.m.served)}" fill="none" stroke="var(--blue)" stroke-width="2.5"/>`;
    const s = states[upto];
    h += `<circle cx="${x(upto)}" cy="${y(s.m.served)}" r="3.5" fill="var(--blue)"/>`;
  }
  for (let i = 0; i < n; i++) h += `<text x="${x(i)}" y="${H - 3}" text-anchor="middle">${i + 1}</text>`;
  const t = T();
  h += `<text x="${W - R}" y="${y(60) - 3}" text-anchor="end" style="fill:var(--red)">${lang === "de" ? "Ziel" : "target"}</text>`;
  h += `<text x="${L + 4}" y="${top + 8}" style="fill:var(--blue)">${t.served}</text><text x="${L + 50}" y="${top + 8}" style="fill:var(--red)">${t.failed}</text>`;
  $("chart").innerHTML = h;
}
const para = s => s.split("\n\n").map(p => `<p>${esc(p)}</p>`).join("");
function renderVerdict() {
  const t = T(), c = concept(), o = c.outcome, v = $("verdict");
  const p = preds[SC[si].id + ck];
  const effective = o === "unsafe" ? "fail" : o;
  let pred;
  if (!p) pred = t.predNone;
  else pred = `${t.predYou}: <b>${esc(t["p_" + p])}</b>. ${p === effective ? t.predRight : t.predWrong}${o === "unsafe" ? " " + t.predUnsafe : ""}`;
  const others = Object.keys(SC[si].concepts).filter(k => k !== ck).map(k => `<button data-goto="${k}">${k} · ${esc(tx(SC[si].concepts[k].name))}</button>`).join("");
  v.className = "verdict " + o;
  v.innerHTML = `<div class="vh"><span class="big">${t.outIcon[o]}</span><span>${ck} · ${esc(t.outcome[o])}</span></div>
    <div class="pred">${pred}</div>
    <p><b>${t.lessonh}:</b> ${esc(tx(c.lesson))}</p>
    <p class="cap" style="margin:4px 0">${esc(tx(c.article))}</p>
    <p class="cap" style="margin:8px 0 2px">${t.tryNext}</p><div class="next">${others}</div>`;
  v.hidden = false;
  seen[SC[si].id + ck] = o;
  renderLeft();
}
function renderToc() {
  $("toc").innerHTML = steps().map((s, i) => `<li class="${i === cur ? "cur" : i < cur ? "done" : ""}"><a data-i="${i}">${esc(s.verdict ? T().times.Result : tx(s.title))}</a></li>`).join("");
}
function tlabel(s) { return T().times[s.t] || s.t; }

/* ---------- render all ---------- */
function render(animate) {
  const t = T(), st = steps(), n = st.length;
  const s = stateAt(cur);
  const step = cur >= 0 ? st[cur] : null;
  renderStage(s, step && step.hl ? step.hl : [], animate ? prevState : null);
  prevState = s;
  renderTiles(s);
  renderChart();
  renderToc();
  $("stepnum").textContent = `${Math.max(0, cur + 1)} / ${n}`;
  $("prog").firstElementChild.style.width = `${(cur + 1) / n * 100}%`;
  $("clock").textContent = step ? tlabel(step) : "–";
  const bn = $("banner");
  if (step && step.ev) { bn.textContent = tx(step.ev); bn.className = "banner on"; void bn.offsetWidth; }
  else { bn.textContent = step && step.verdict ? `${t.outIcon[concept().outcome]} ${t.outcome[concept().outcome]}` : `${tx(SC[si].title)} · ${ck}: ${tx(concept().name)}`; bn.className = "banner"; }
  if (cur < 0) {
    $("intro").hidden = false; $("card").hidden = true; $("verdict").hidden = true;
    $("intro").innerHTML = `<p><b>${esc(tx(SC[si].title))}</b></p><p>${esc(tx(SC[si].intro))}</p><p><b>${ck} · ${esc(tx(concept().name))}:</b> ${esc(tx(concept().desc))}</p>${t.introPlay}`;
  } else if (step.verdict) {
    $("intro").hidden = true; $("card").hidden = true; renderVerdict();
  } else {
    $("intro").hidden = true; $("verdict").hidden = true; $("card").hidden = false;
    $("rstep").textContent = t.stepof(cur + 1, n);
    $("rtime").textContent = tlabel(step);
    $("rtitle").textContent = tx(step.title);
    $("rbody").innerHTML = para(tx(step.body));
    $("rwire").textContent = step.wire || "";
  }
  updatePlayBtn();
}

/* ---------- playback ---------- */
const words = s => tx(s.body).split(/\s+/).length + (s.wire || "").split(/\s+/).length * 0.3;
const dur = s => s.verdict ? 0 : Math.max(5000, words(s) / 190 * 60000 + 2500) / speed;
function goTo(i, animate = true) { cur = Math.max(-1, Math.min(steps().length - 1, i)); elapsed = 0; render(animate); if (cur === steps().length - 1) { playing = false; updatePlayBtn(); } }
function updatePlayBtn() {
  const t = T(), end = cur === steps().length - 1;
  $("playicon").textContent = playing ? "⏸" : end ? "↻" : "▶";
  $("playtxt").textContent = playing ? t.pause : end ? t.again : t.play;
  $("b-back").disabled = cur < 0;
  $("b-step").disabled = end;
}
function tick(ts) {
  if (playing && cur >= 0) {
    const st = steps()[cur];
    elapsed += Math.min(100, ts - (lastTs || ts));
    const d = dur(st);
    $("timer").style.width = `${Math.min(100, elapsed / d * 100)}%`;
    if (elapsed >= d) goTo(cur + 1);
  } else if (!playing) { /* keep bar */ }
  lastTs = ts;
  requestAnimationFrame(tick);
}
function play() { if (cur === steps().length - 1) goTo(-1, false); playing = true; if (cur < 0) goTo(0); updatePlayBtn(); }
function pause() { playing = false; updatePlayBtn(); }
function step() { pause(); $("timer").style.width = "0"; goTo(cur + 1); }
function back() { pause(); $("timer").style.width = "0"; goTo(cur - 1, false); }
function restart() { pause(); $("timer").style.width = "0"; goTo(-1, false); }
function select(newSi, newCk) {
  pause(); si = newSi; ck = newCk || "A"; build(); prevState = null; writeHash(); renderLeft(); goTo(-1, false);
}

/* ---------- language ---------- */
function setLang(l) {
  lang = l; document.documentElement.lang = l;
  const t = T();
  document.querySelectorAll("[data-i18n]").forEach(e => { const v = t[e.dataset.i18n]; if (typeof v === "string") e.textContent = v; });
  document.title = t.title;
  $("lang-en").setAttribute("aria-pressed", String(l === "en"));
  $("lang-de").setAttribute("aria-pressed", String(l === "de"));
  writeHash(); renderLeft(); render(false);
}

/* ---------- events ---------- */
$("b-play").onclick = () => playing ? pause() : play();
$("b-step").onclick = step;
$("b-back").onclick = back;
$("b-restart").onclick = restart;
$("speed").onchange = e => { speed = parseFloat(e.target.value); };
$("lang-en").onclick = () => setLang("en");
$("lang-de").onclick = () => setLang("de");
$("scens").onclick = e => { const b = e.target.closest("[data-s]"); if (b) select(+b.dataset.s, "A"); };
$("concepts").onclick = e => { const b = e.target.closest("[data-c]"); if (b) select(si, b.dataset.c); };
document.querySelector(".predbtns").onclick = e => { const b = e.target.closest("[data-pred]"); if (!b) return; preds[SC[si].id + ck] = b.dataset.pred; renderLeft(); if (cur === steps().length - 1) renderVerdict(); };
$("toc").onclick = e => { const a = e.target.closest("[data-i]"); if (a) { pause(); goTo(+a.dataset.i, false); } };
$("verdict").onclick = e => { const b = e.target.closest("[data-goto]"); if (b) select(si, b.dataset.goto); };
document.addEventListener("keydown", e => {
  if (e.target.closest("select")) return;
  if (e.key === " " && !e.target.closest("button")) { e.preventDefault(); playing ? pause() : play(); }
  else if (e.key === "ArrowRight") step();
  else if (e.key === "ArrowLeft") back();
  else if (e.key === "Home") restart();
});
window.addEventListener("hashchange", () => { const ol = lang, os = si, oc = ck; readHash(); if (os !== si || oc !== ck) { build(); renderLeft(); goTo(-1, false); } if (ol !== lang) setLang(lang); });

readHash(); build(); setLang(lang); goTo(-1, false); requestAnimationFrame(tick);
})();
