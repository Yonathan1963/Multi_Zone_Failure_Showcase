/* Multi-zone Failure Showcase: scenario data.
   Every step carries a patch that is merged into the state of the step before.
   L(en, de) holds both languages. All numbers are illustrative. */
"use strict";
const L = (en, de) => ({ en, de });

/* ---------- building blocks ---------- */
const zone = (name, bld, cap, load, chips, extra) =>
  Object.assign({ name, bld, kind: "zone", st: "ok", cap, load, reps: Math.round(cap / 7.5), rdown: 0, gw: "ok", chips: chips || {} }, extra || {});
const site = (name, bld, chips) => ({ name, bld, kind: "site", st: "ok", chips: chips || {} });
const chip = (t, k, st) => ({ t, k: k || "svc", st: st || "ok" });

const ZA = L("Zone A", "Zone A"), ZB = L("Zone B", "Zone B"), ZC = L("Zone C", "Zone C");
const B1 = L("Building 1", "Gebäude 1"), B2 = L("Building 2", "Gebäude 2"), B3 = L("Building 3", "Gebäude 3");
const SITE3 = L("Small site 3", "Kleiner Standort 3");
const CP = () => chip(L("Control plane + IAM", "Control Plane + IAM"));
const voter = (en, de, st) => chip(L(en, de), "voter", st);

/* ---------- scenario 1: quorum ---------- */
const s1fire = {
  t: "T+0:00", ev: L("🔥 Fire in the UPS battery room, building 1", "🔥 Brand im USV-Batterieraum, Gebäude 1"),
  title: L("Water meets batteries", "Wasser trifft Batterien"),
  body: L(
    "A cooling water pipe leaks in building 1. The water finds its way into the room with the batteries of the uninterruptible power supply, and the batteries catch fire. The fire brigade comes, nobody is hurt. For the moment, zone A still serves its share.\n\nThis is exactly the event that zones are built for. On paper, the region should shrug it off.",
    "In Gebäude 1 leckt eine Kühlwasserleitung. Das Wasser findet seinen Weg in den Raum mit den Batterien der unterbrechungsfreien Stromversorgung, und die Batterien fangen Feuer. Die Feuerwehr kommt, niemand wird verletzt. Im Moment bedient Zone A noch ihren Anteil.\n\nGenau für dieses Ereignis baut man Zonen. Auf dem Papier sollte die Region das wegstecken."),
  wire: "T+0:00  facility  building-1  water ingress, UPS battery room\nT+0:03  facility  building-1  fire alarm, fire brigade called",
  p: { zones: { A: { st: "fire" } } }, hl: ["A"]
};
const s1dark = (perZone, extraEn, extraDe) => ({
  t: "T+0:20", ev: L("⚡ Building 1 powered down: zone A is gone", "⚡ Gebäude 1 abgeschaltet: Zone A ist weg"),
  title: L("Zone A goes dark", "Zone A wird dunkel"),
  body: L(
    "Building 1 is powered down. Zone A disappears with everything in it: its replicas, the requests they were working on and their KV caches. Half-finished streams break, and the clients retry.\n\n" + extraEn,
    "Gebäude 1 wird abgeschaltet. Zone A verschwindet mit allem, was darin ist: ihren Replikaten, den Anfragen, an denen sie gerade gearbeitet haben, und deren KV-Caches. Halb fertige Streams brechen ab, und die Clients versuchen es erneut.\n\n" + extraDe),
  wire: "T+0:20  facility  building-1  power off (fire brigade request)\nT+0:20  gateway   zone-a  all targets unhealthy -> weight 0",
  p: { zones: Object.assign({ A: { st: "dark", load: 0, rdown: 99, gw: "down" } }, perZone) }, hl: ["A", "gw"]
});

const S1 = {
  id: "quorum",
  title: L("1 · Quorum placement", "1 · Platzierung des Quorums"),
  short: L("Where do the voters of the regional database stand?", "Wo stehen die Stimmen der regionalen Datenbank?"),
  intro: L(
    "A regional control database holds the data of identity and access management and of the control planes of all zones. A write needs a majority of its voting replicas. In every concept, one building burns, as in Paris in April 2023. What decides the outcome is where the voters stand.",
    "Eine regionale Steuerungsdatenbank hält die Daten des Identitäts- und Zugriffsmanagements und der Control Planes aller Zonen. Ein Schreibvorgang braucht eine Mehrheit ihrer stimmberechtigten Replikate. In jedem Konzept brennt ein Gebäude, wie in Paris im April 2023. Über das Ergebnis entscheidet, wo die Stimmen stehen."),
  concepts: {
    A: {
      name: L("Two voters, one building", "Zwei Stimmen, ein Gebäude"),
      desc: L("3 zones, 3 voters: two in zone A (two clusters), one in zone B.", "3 Zonen, 3 Stimmen: zwei in Zone A (zwei Cluster), eine in Zone B."),
      spec: [L("3 zones × 30 req/s, 96 accelerators", "3 Zonen × 30 Anfragen/s, 96 Beschleuniger"), L("Control DB: 3 voters, write quorum 2", "Steuerungs-DB: 3 Stimmen, Schreibquorum 2"), L("Voters placed by cluster, not by building", "Stimmen nach Cluster platziert, nicht nach Gebäude")],
      outcome: "fail",
      lesson: L("Count the voters per building, not per zone label or cluster. A majority in one building is a single point of failure for the whole region.", "Zählen Sie die Stimmen pro Gebäude, nicht pro Zonenname oder Cluster. Eine Mehrheit in einem Gebäude ist ein Single Point of Failure für die ganze Region."),
      article: L("Article: “State: Quorum Needs a Majority”, Table 4 and Figure 5. The story: Figure 1.", "Artikel: „State: Quorum Needs a Majority“, Tabelle 4 und Abbildung 5. Die Geschichte: Abbildung 1."),
      init: {
        users: L("Users · 60 requests/s", "Nutzer · 60 Anfragen/s"),
        gwt: L("Regional gateway · sends work to healthy zones", "Regionales Gateway · schickt Arbeit an gesunde Zonen"), gwst: "ok",
        zones: {
          A: zone(ZA, B1, 30, 20, { v1: voter("Voter 1 · cluster 1", "Stimme 1 · Cluster 1", "lead"), v2: voter("Voter 2 · cluster 2", "Stimme 2 · Cluster 2"), cp: CP() }),
          B: zone(ZB, B2, 30, 20, { v3: voter("Voter 3", "Stimme 3"), cp: CP() }),
          C: zone(ZC, B3, 30, 20, { cp: CP() })
        },
        m: { target: 60, served: 60, rej: 0, k1: { l: L("Control DB quorum", "Quorum der Steuerungs-DB"), v: L("3 of 3 · needs 2", "3 von 3 · braucht 2"), st: "ok" } }
      },
      steps: [
        { t: "T−0:05", title: L("A normal Tuesday night", "Ein normaler Dienstagabend"),
          body: L("The region has three zones in three buildings. Each zone runs 4 model replicas and serves 20 of the 60 requests per second. The regional control database has three voting replicas, and a write needs 2 of 3.\n\nLook at where the voters stand: two in zone A, in two different clusters, and one in zone B. Two clusters sound like two failure domains. They share one building.",
                  "Die Region hat drei Zonen in drei Gebäuden. Jede Zone betreibt 4 Modellreplikate und bedient 20 der 60 Anfragen pro Sekunde. Die regionale Steuerungsdatenbank hat drei stimmberechtigte Replikate, ein Schreibvorgang braucht 2 von 3.\n\nSchauen Sie, wo die Stimmen stehen: zwei in Zone A, in zwei verschiedenen Clustern, und eine in Zone B. Zwei Cluster klingen nach zwei Fehlerdomänen. Sie teilen sich ein Gebäude."),
          wire: "control-db   voters: 3   write quorum: 2\n  voter-1   zone-a   cluster-1   building-1   (leader)\n  voter-2   zone-a   cluster-2   building-1\n  voter-3   zone-b   cluster-1   building-2",
          p: {}, hl: ["A.v1", "A.v2"] },
        s1fire,
        s1dark({ B: { load: 30 }, C: { load: 30 } },
          "The gateway sends the traffic to zones B and C, 30 requests per second each. That's exactly their capacity. No gap, but no headroom either. So far, everything goes to plan.",
          "Das Gateway schickt den Verkehr an die Zonen B und C, je 30 Anfragen pro Sekunde. Das ist genau ihre Kapazität. Keine Lücke, aber auch kein Puffer. Bis hierhin läuft alles nach Plan."),
        { t: "T+0:20", ev: L("❌ Control database: no quorum", "❌ Steuerungsdatenbank: kein Quorum"), title: L("Count the voters", "Zählen Sie die Stimmen"),
          body: L("Now the configuration detail matters. Two of the three voters were in building 1. One voter is left, in zone B. One out of three isn't a majority, so the control database can't accept a single write.\n\nIt doesn't help that zones B and C are healthy. The database is regional, but its majority stood in one building.",
                  "Jetzt zählt das Konfigurationsdetail. Zwei der drei Stimmen standen in Gebäude 1. Eine Stimme ist übrig, in Zone B. Eine von drei ist keine Mehrheit, also kann die Steuerungsdatenbank keinen einzigen Schreibvorgang mehr annehmen.\n\nEs hilft nicht, dass die Zonen B und C gesund sind. Die Datenbank ist regional, aber ihre Mehrheit stand in einem Gebäude."),
          wire: "control-db  voter-3  election timeout, votes 1/3 (need 2)\ncontrol-db  voter-3  no leader, writes rejected: NO_QUORUM",
          p: { zones: { A: { chips: { v1: { st: "down" }, v2: { st: "down" } } }, B: { chips: { v3: { st: "warn" } } } },
               m: { k1: { v: L("1 of 3 · needs 2", "1 von 3 · braucht 2"), st: "bad" } } }, hl: ["B.v3"] },
        { t: "T+0:25", ev: L("❌ IAM and control planes stop in every zone", "❌ IAM und Control Planes stehen in allen Zonen"), title: L("Identity stops everywhere", "Die Identität steht überall still"),
          body: L("Identity and access management keeps its data in the control database. Without writes, it can't issue new tokens, record sessions or change permissions. The control planes of zones B and C stop too: nothing can be deployed, scaled or reconfigured, in any zone.\n\nThe replicas in B and C keep running, because a running replica needs very little. They answer with the tokens they already hold. Customers are told that they might be unable to access resources anywhere in the region.",
                  "Das Identitäts- und Zugriffsmanagement hält seine Daten in der Steuerungsdatenbank. Ohne Schreibvorgänge kann es keine neuen Tokens ausstellen, keine Sitzungen speichern und keine Berechtigungen ändern. Auch die Control Planes der Zonen B und C stehen: Nichts kann mehr ausgerollt, skaliert oder umkonfiguriert werden, in keiner Zone.\n\nDie Replikate in B und C laufen weiter, weil ein laufendes Replikat sehr wenig braucht. Sie antworten mit den Tokens, die sie schon haben. Den Kunden wird mitgeteilt, dass sie möglicherweise in der ganzen Region nicht auf ihre Ressourcen zugreifen können."),
          wire: "iam        token.issue        -> UNAVAILABLE (control-db: NO_QUORUM)\ncontrol    zone-b deploy      -> FAILED\ncontrol    zone-c autoscale   -> FAILED",
          p: { gwt: L("Regional gateway · tokens only from cache", "Regionales Gateway · Tokens nur noch aus dem Cache"), gwst: "warn",
               zones: { A: { chips: { cp: { st: "down" } } }, B: { chips: { cp: { st: "bad" } } }, C: { chips: { cp: { st: "bad" } } } } }, hl: ["B.cp", "C.cp"] },
        { t: "T+1:00", ev: L("⏳ Cached tokens expire", "⏳ Zwischengespeicherte Tokens laufen ab"), title: L("The cached tokens run out", "Die Tokens im Cache laufen ab"),
          body: L("Tokens and credentials have lifetimes. An hour after the fire, the first ones expire, and nothing can renew them. Gateway instances start rejecting requests, telemetry stops, autoscaling is blind.\n\nTwo healthy zones with 8 healthy replicas now serve a fraction of the load. The fire burned one room. The placement took the region.",
                  "Tokens und Zugangsdaten haben eine Lebensdauer. Eine Stunde nach dem Brand laufen die ersten ab, und nichts kann sie erneuern. Gateway-Instanzen beginnen, Anfragen abzulehnen, die Telemetrie bricht ab, das Autoscaling ist blind.\n\nZwei gesunde Zonen mit 8 gesunden Replikaten bedienen nur noch einen Bruchteil der Last. Das Feuer hat einen Raum zerstört. Die Platzierung hat die Region mitgenommen."),
          wire: "gateway  zone-b  credential refresh -> 503 (iam unavailable)\ngateway  zone-b  upstream auth failed, rejecting\nreplica  zone-c  telemetry export -> 401 expired",
          p: { gwst: "bad", zones: { B: { load: 8, gw: "bad" }, C: { load: 8, gw: "bad" } }, m: { served: 16, rej: 44 } }, hl: ["gw", "B", "C"] },
        { t: "T+13:00", ev: L("🛠 Quorum rebuilt by hand", "🛠 Quorum von Hand wiederhergestellt"), title: L("Thirteen hours to a quorum", "Dreizehn Stunden bis zum Quorum"),
          body: L("In Paris, it took about 13 hours to restore the quorum, and most of the next day to bring back identity and then the control planes of the other zones. The burned zone was still down two weeks later.\n\nIn this simulation, the quorum comes back the same way: engineers add a new voter in building 3, the survivors form a new majority, identity restarts, tokens flow again. The region serves, on two zones, with no headroom.",
                  "In Paris dauerte es etwa 13 Stunden, das Quorum wiederherzustellen, und den größten Teil des nächsten Tages, die Identität und dann die Control Planes der anderen Zonen zurückzubringen. Die ausgebrannte Zone war zwei Wochen später noch immer außer Betrieb.\n\nIn dieser Simulation kommt das Quorum genauso zurück: Die Techniker fügen in Gebäude 3 eine neue Stimme hinzu, die Überlebenden bilden eine neue Mehrheit, die Identität startet neu, Tokens fließen wieder. Die Region bedient, auf zwei Zonen, ohne Puffer."),
          wire: "control-db  reconfigure  remove voter-1, voter-2  add voter-4 (zone-c, building-3)\ncontrol-db  leader voter-3  votes 2/2   writes OK\niam         token.issue  OK",
          p: { gwst: "ok", gwt: L("Regional gateway · sends work to healthy zones", "Regionales Gateway · schickt Arbeit an gesunde Zonen"),
               zones: { A: { chips: { v1: { st: "off" }, v2: { st: "off" } } }, B: { load: 30, gw: "ok", chips: { v3: { st: "lead" }, cp: { st: "ok" } } }, C: { load: 30, gw: "ok", chips: { v4: voter("Voter 4 (new)", "Stimme 4 (neu)", "ok"), cp: { st: "ok" } } } },
               m: { served: 60, rej: 0, k1: { v: L("2 of 2 · rebuilt", "2 von 2 · neu aufgebaut"), st: "warn" } } }, hl: ["C.v4"] },
        { t: "Result", verdict: true }
      ]
    },
    B: {
      name: L("Two zones, two voters", "Zwei Zonen, zwei Stimmen"),
      desc: L("Doubled capacity: 2 zones × 60, one voter per zone.", "Doppelte Kapazität: 2 Zonen × 60, eine Stimme pro Zone."),
      spec: [L("2 zones × 60 req/s, 128 accelerators", "2 Zonen × 60 Anfragen/s, 128 Beschleuniger"), L("Control DB: 2 voters, write quorum 2", "Steuerungs-DB: 2 Stimmen, Schreibquorum 2"), L("No third site", "Kein dritter Standort")],
      outcome: "fail",
      lesson: L("Two voters can't form a majority after losing one. A two-zone design needs a tie-breaker: a third zone or a witness site.", "Zwei Stimmen bilden nach dem Verlust von einer keine Mehrheit. Ein Design mit zwei Zonen braucht einen Schiedsrichter: eine dritte Zone oder einen Witness-Standort."),
      article: L("Article: Table 4, third row, and the paragraph after it. Appendix D, Experiment 1 lets you lose a quorum on purpose.", "Artikel: Tabelle 4, dritte Zeile, und der Absatz danach. Anhang D, Experiment 1 lässt Sie ein Quorum absichtlich verlieren."),
      init: {
        users: L("Users · 60 requests/s", "Nutzer · 60 Anfragen/s"),
        gwt: L("Regional gateway · sends work to healthy zones", "Regionales Gateway · schickt Arbeit an gesunde Zonen"), gwst: "ok",
        zones: {
          A: zone(ZA, B1, 60, 30, { v1: voter("Voter 1", "Stimme 1", "lead"), cp: CP() }),
          B: zone(ZB, B2, 60, 30, { v2: voter("Voter 2", "Stimme 2"), cp: CP() })
        },
        m: { target: 60, served: 60, rej: 0, k1: { l: L("Control DB quorum", "Quorum der Steuerungs-DB"), v: L("2 of 2 · needs 2", "2 von 2 · braucht 2"), st: "ok" } }
      },
      steps: [
        { t: "T−0:05", title: L("Two zones, twice the capacity", "Zwei Zonen, doppelte Kapazität"),
          body: L("This region has two zones with 8 replicas each, 60 requests per second of capacity per zone. That's the doubled design from Table 6: one zone can carry the whole load on its own. It costs 128 accelerators.\n\nThe control database has two voters, one per zone. Symmetric and tidy. But a write needs a majority, and the majority of two is two.",
                  "Diese Region hat zwei Zonen mit je 8 Replikaten, 60 Anfragen pro Sekunde Kapazität pro Zone. Das ist das verdoppelte Design aus Tabelle 6: Eine Zone kann die ganze Last allein tragen. Es kostet 128 Beschleuniger.\n\nDie Steuerungsdatenbank hat zwei Stimmen, eine pro Zone. Symmetrisch und ordentlich. Aber ein Schreibvorgang braucht eine Mehrheit, und die Mehrheit von zwei ist zwei."),
          wire: "control-db   voters: 2   write quorum: 2\n  voter-1   zone-a   building-1   (leader)\n  voter-2   zone-b   building-2",
          p: {}, hl: ["A.v1", "B.v2"] },
        s1fire,
        s1dark({ B: { load: 60 } },
          "The gateway sends all 60 requests per second to zone B, which was built for exactly that. In this design, capacity is not the problem.",
          "Das Gateway schickt alle 60 Anfragen pro Sekunde an Zone B, die genau dafür gebaut wurde. In diesem Design ist die Kapazität nicht das Problem."),
        { t: "T+0:20", ev: L("❌ Control database: no quorum", "❌ Steuerungsdatenbank: kein Quorum"), title: L("Count the voters", "Zählen Sie die Stimmen"),
          body: L("One voter out of two is left. One isn't more than half of two, so the database stops accepting writes. It can still answer reads that don't need the latest state.\n\nThe second zone added a second way to lose the quorum, not a way to keep it.",
                  "Eine Stimme von zweien ist übrig. Eins ist nicht mehr als die Hälfte von zwei, also nimmt die Datenbank keine Schreibvorgänge mehr an. Lesezugriffe, die nicht den neuesten Stand brauchen, beantwortet sie noch.\n\nDie zweite Zone hat einen zweiten Weg hinzugefügt, das Quorum zu verlieren, keinen Weg, es zu behalten."),
          wire: "control-db  voter-2  election timeout, votes 1/2 (need 2)\ncontrol-db  voter-2  read-only (stale reads allowed)",
          p: { zones: { A: { chips: { v1: { st: "down" }, cp: { st: "down" } } }, B: { chips: { v2: { st: "warn" } } } }, m: { k1: { v: L("1 of 2 · needs 2", "1 von 2 · braucht 2"), st: "bad" } } }, hl: ["B.v2"] },
        { t: "T+0:25", ev: L("⚠️ Region is read-only", "⚠️ Die Region kann nur noch lesen"), title: L("A read-only region", "Eine Region, die nur noch lesen kann"),
          body: L("Running replicas in zone B keep answering, because they mostly read. But everything that writes fails: new conversations can't be saved, quota counters freeze, identity can't issue new tokens, the control plane can't change anything.\n\nThe app shows errors for new chats. Users get answers they can't keep.",
                  "Laufende Replikate in Zone B antworten weiter, weil sie überwiegend lesen. Aber alles, was schreibt, scheitert: Neue Unterhaltungen können nicht gespeichert werden, Kontingentzähler frieren ein, die Identität kann keine neuen Tokens ausstellen, die Control Plane kann nichts ändern.\n\nDie App zeigt Fehler für neue Chats. Nutzer bekommen Antworten, die sie nicht behalten können."),
          wire: "app     POST /v1/conversations   -> 503 (store read-only)\niam     token.issue              -> UNAVAILABLE\nquota   counter.increment        -> UNAVAILABLE",
          p: { gwst: "warn", gwt: L("Regional gateway · writes failing", "Regionales Gateway · Schreibvorgänge scheitern"), zones: { B: { load: 30, chips: { cp: { st: "bad" } } } }, m: { served: 30, rej: 30 } }, hl: ["B.cp"] },
        { t: "T+0:40", ev: L("🛠 Forced single-member cluster", "🛠 Erzwungener Ein-Mitglied-Cluster"), title: L("The tempting button", "Der verlockende Knopf"),
          body: L("The on-call engineer finds the runbook step: force the surviving voter to become a cluster of one. It works, and writes resume. But was zone A really dead, or only cut off? If its voter is still running behind a broken link and accepts writes from somewhere, there are now two databases that both believe they are the only one. That's split brain.\n\nForcing a quorum is a decision for a person with facts, here the confirmation that building 1 has no power, never an automatic reflex.",
                  "Der Bereitschaftsingenieur findet den Runbook-Schritt: die überlebende Stimme zu einem Cluster aus einem Mitglied zwingen. Es funktioniert, Schreibvorgänge laufen wieder. Aber war Zone A wirklich tot oder nur abgeschnitten? Wenn ihre Stimme hinter einer kaputten Leitung weiterläuft und von irgendwoher Schreibvorgänge annimmt, gibt es jetzt zwei Datenbanken, die beide glauben, die einzige zu sein. Das ist Split Brain.\n\nEin Quorum zu erzwingen ist eine Entscheidung für einen Menschen mit Fakten, hier der Bestätigung, dass Gebäude 1 keinen Strom hat, niemals ein automatischer Reflex."),
          wire: "# runbook step 7: manual, two approvers\n# precondition: zone A fenced (power confirmed off)\ndb-admin promote --member voter-2 --force-new-cluster",
          p: { gwst: "ok", gwt: L("Regional gateway · sends work to healthy zones", "Regionales Gateway · schickt Arbeit an gesunde Zonen"), zones: { B: { load: 60, chips: { v2: { st: "lead" }, cp: { st: "ok" } } } }, m: { served: 60, rej: 0, k1: { v: L("1 of 1 · forced", "1 von 1 · erzwungen"), st: "warn" } } }, hl: ["B.v2"] },
        { t: "Days later", ev: L("↩ Zone A returns", "↩ Zone A kommt zurück"), title: L("Zone A comes back", "Zone A kommt zurück"),
          body: L("When zone A returns, its old voter must not simply rejoin: its history differs from the new cluster's. It is wiped and added as a new member. Then the cluster has two voters again, and still can't survive the next loss.\n\nThe real fix is a third vote: a third zone, or a small witness site, as in concept D.",
                  "Wenn Zone A zurückkommt, darf ihre alte Stimme nicht einfach wieder beitreten: Ihre Historie unterscheidet sich von der des neuen Clusters. Sie wird gelöscht und als neues Mitglied hinzugefügt. Dann hat der Cluster wieder zwei Stimmen und übersteht den nächsten Verlust trotzdem nicht.\n\nDie eigentliche Lösung ist eine dritte Stimme: eine dritte Zone oder ein kleiner Witness-Standort, wie in Konzept D."),
          wire: "control-db  member voter-1  data wiped, re-added as learner -> voter\ncontrol-db  voters 2, quorum 2   (still no tolerance for one loss)",
          p: { zones: { A: { st: "returning", rdown: 0, load: 6, gw: "ok", chips: { v1: { st: "ok" }, cp: { st: "ok" } } }, B: { load: 54 } }, m: { k1: { v: L("2 of 2 · needs 2", "2 von 2 · braucht 2"), st: "warn" } } }, hl: ["A.v1"] },
        { t: "Result", verdict: true }
      ]
    },
    C: {
      name: L("One voter per building", "Eine Stimme pro Gebäude"),
      desc: L("3 zones, 3 voters, placed by zone ID and building.", "3 Zonen, 3 Stimmen, platziert nach Zonen-ID und Gebäude."),
      spec: [L("3 zones × 30 req/s, 96 accelerators", "3 Zonen × 30 Anfragen/s, 96 Beschleuniger"), L("Control DB: 3 voters, write quorum 2", "Steuerungs-DB: 3 Stimmen, Schreibquorum 2"), L("Placement checked by building", "Platzierung nach Gebäude geprüft")],
      outcome: "ok",
      lesson: L("Three voters in three buildings survive any single building. The check that proves it costs an afternoon: list every voter with its building and zone ID.", "Drei Stimmen in drei Gebäuden überstehen den Ausfall jedes einzelnen Gebäudes. Die Prüfung dafür kostet einen Nachmittag: jede Stimme mit Gebäude und Zonen-ID auflisten."),
      article: L("Article: Table 4, first row, and the first acceptance check in the runbook list.", "Artikel: Tabelle 4, erste Zeile, und die erste Abnahmeprüfung in der Runbook-Liste."),
      init: {
        users: L("Users · 60 requests/s", "Nutzer · 60 Anfragen/s"),
        gwt: L("Regional gateway · sends work to healthy zones", "Regionales Gateway · schickt Arbeit an gesunde Zonen"), gwst: "ok",
        zones: {
          A: zone(ZA, B1, 30, 20, { v1: voter("Voter 1", "Stimme 1", "lead"), cp: CP() }),
          B: zone(ZB, B2, 30, 20, { v2: voter("Voter 2", "Stimme 2"), cp: CP() }),
          C: zone(ZC, B3, 30, 20, { v3: voter("Voter 3", "Stimme 3"), cp: CP() })
        },
        m: { target: 60, served: 60, rej: 0, k1: { l: L("Control DB quorum", "Quorum der Steuerungs-DB"), v: L("3 of 3 · needs 2", "3 von 3 · braucht 2"), st: "ok" } }
      },
      steps: [
        { t: "T−0:05", title: L("Three voters, three buildings", "Drei Stimmen, drei Gebäude"),
          body: L("The same region as in concept A: three zones in three buildings, 4 replicas each, 20 of the 60 requests per second per zone. The control database has three voters again. This time, someone checked the physical location of each one, by zone ID and building, not by zone name: one voter per building.\n\nThat check cost an afternoon.",
                  "Dieselbe Region wie in Konzept A: drei Zonen in drei Gebäuden, je 4 Replikate, 20 der 60 Anfragen pro Sekunde pro Zone. Die Steuerungsdatenbank hat wieder drei Stimmen. Diesmal hat jemand den physischen Ort jeder einzelnen geprüft, nach Zonen-ID und Gebäude, nicht nach Zonenname: eine Stimme pro Gebäude.\n\nDiese Prüfung hat einen Nachmittag gekostet."),
          wire: "control-db   voters: 3   write quorum: 2\n  voter-1   zone-a   building-1   (leader)\n  voter-2   zone-b   building-2\n  voter-3   zone-c   building-3\ncheck: max voters per building = 1   OK",
          p: {}, hl: ["A.v1", "B.v2", "C.v3"] },
        s1fire,
        s1dark({ B: { load: 30 }, C: { load: 30 } },
          "The gateway sends the traffic to zones B and C, 30 requests per second each. That's exactly their capacity.",
          "Das Gateway schickt den Verkehr an die Zonen B und C, je 30 Anfragen pro Sekunde. Das ist genau ihre Kapazität."),
        { t: "T+0:20", ev: L("✅ New leader elected in zone B", "✅ Neuer Leader in Zone B gewählt"), title: L("Count the voters", "Zählen Sie die Stimmen"),
          body: L("One voter is gone, two remain, in B and C. Two out of three is a majority. The database elects a new leader within seconds and keeps accepting writes. Each write now waits for a round trip between B and C, about a millisecond. Nobody notices.",
                  "Eine Stimme ist weg, zwei bleiben, in B und C. Zwei von drei sind eine Mehrheit. Die Datenbank wählt innerhalb von Sekunden einen neuen Leader und nimmt weiter Schreibvorgänge an. Jeder Schreibvorgang wartet jetzt auf einen Umlauf zwischen B und C, etwa eine Millisekunde. Niemand merkt es."),
          wire: "control-db  voter-2  election won, votes 2/3   term 42\ncontrol-db  writes OK   p99 commit 1.4 ms",
          p: { zones: { A: { chips: { v1: { st: "down" }, cp: { st: "down" } } }, B: { chips: { v2: { st: "lead" } } } }, m: { k1: { v: L("2 of 3 · needs 2", "2 von 3 · braucht 2"), st: "ok" } } }, hl: ["B.v2", "C.v3"] },
        { t: "T+0:25", title: L("Identity keeps working", "Die Identität arbeitet weiter"),
          body: L("Identity issues tokens, the control planes deploy and scale, the gateway keeps its credentials fresh. Zones B and C serve 30 requests per second each.\n\nOne weakness is left: B and C run at 100 percent. There's no room for a retry wave. That's scenario 2.",
                  "Die Identität stellt Tokens aus, die Control Planes rollen aus und skalieren, das Gateway hält seine Zugangsdaten frisch. Die Zonen B und C bedienen je 30 Anfragen pro Sekunde.\n\nEine Schwäche bleibt: B und C laufen bei 100 Prozent. Für eine Welle von Wiederholungen ist kein Platz. Das ist Szenario 2."),
          wire: "iam      token.issue   OK\ncontrol  zone-b   healthy\ncontrol  zone-c   healthy",
          p: {}, hl: ["B", "C"] },
        { t: "T+1:00", title: L("Nothing happens, which is the point", "Nichts passiert, und genau darum geht es"),
          body: L("An hour after the fire, tokens are renewed as usual. The incident team works on the building, not on the region. Users with streams in zone A lost them and retried. That's all they saw.",
                  "Eine Stunde nach dem Brand werden Tokens wie gewohnt erneuert. Das Incident-Team kümmert sich um das Gebäude, nicht um die Region. Nutzer mit Streams in Zone A haben diese verloren und neu gestartet. Das ist alles, was sie gesehen haben."),
          wire: "gateway  zone-b  credential refresh OK\ngateway  zone-c  credential refresh OK",
          p: {}, hl: [] },
        { t: "Days later", ev: L("↩ Zone A returns in steps", "↩ Zone A kommt schrittweise zurück"), title: L("Come back slowly", "Langsam zurückkommen"),
          body: L("When zone A returns, its voter rejoins and catches up from the log of the other two. Its replicas are checked for the right model version. Then traffic returns in steps, 10, 50 and 100 percent, with a bake time in between.",
                  "Wenn Zone A zurückkommt, tritt ihre Stimme wieder bei und holt den Stand aus dem Log der anderen beiden nach. Ihre Replikate werden auf die richtige Modellversion geprüft. Dann kommt der Verkehr in Schritten zurück, 10, 50 und 100 Prozent, mit einer Beobachtungszeit dazwischen."),
          wire: "control-db  voter-1  rejoined, caught up to index 918227\nmodel       zone-a  version sha256:7c1e… matches fleet   OK\nzonal-shift zone-a  weight 10% -> bake 30 min -> 50% -> 100%",
          p: { zones: { A: { st: "returning", rdown: 0, load: 6, gw: "ok", chips: { v1: { st: "ok" }, cp: { st: "ok" } } }, B: { load: 27 }, C: { load: 27 } }, m: { k1: { v: L("3 of 3 · needs 2", "3 von 3 · braucht 2") } } }, hl: ["A"] },
        { t: "Result", verdict: true }
      ]
    },
    D: {
      name: L("Two zones plus a witness", "Zwei Zonen plus Witness"),
      desc: L("2 zones × 60, plus a small third site that only votes.", "2 Zonen × 60, plus ein kleiner dritter Standort, der nur abstimmt."),
      spec: [L("2 zones × 60 req/s, 128 accelerators", "2 Zonen × 60 Anfragen/s, 128 Beschleuniger"), L("Control DB: 2 voters + witness, quorum 2", "Steuerungs-DB: 2 Stimmen + Witness, Quorum 2"), L("Witness stores votes, not data", "Witness speichert Stimmen, keine Daten")],
      outcome: "ok",
      lesson: L("A witness turns two zones into three votes. It needs little space and power, but it must be in its own building and within the write latency budget.", "Ein Witness macht aus zwei Zonen drei Stimmen. Er braucht wenig Platz und Strom, muss aber in einem eigenen Gebäude stehen und im Latenzbudget für Schreibvorgänge liegen."),
      article: L("Article: Table 4, fourth row, and the study check’s region with its witness site C.", "Artikel: Tabelle 4, vierte Zeile, und die Region der Lernkontrolle mit ihrem Witness-Standort C."),
      init: {
        users: L("Users · 60 requests/s", "Nutzer · 60 Anfragen/s"),
        gwt: L("Regional gateway · sends work to healthy zones", "Regionales Gateway · schickt Arbeit an gesunde Zonen"), gwst: "ok",
        zones: {
          A: zone(ZA, B1, 60, 30, { v1: voter("Voter 1", "Stimme 1", "lead"), cp: CP() }),
          B: zone(ZB, B2, 60, 30, { v2: voter("Voter 2", "Stimme 2"), cp: CP() }),
          W: site(L("Witness", "Witness"), SITE3, { w: voter("Witness · votes only", "Witness · nur Stimme") })
        },
        m: { target: 60, served: 60, rej: 0, k1: { l: L("Control DB quorum", "Quorum der Steuerungs-DB"), v: L("3 of 3 · needs 2", "3 von 3 · braucht 2"), st: "ok" } }
      },
      steps: [
        { t: "T−0:05", title: L("Two zones and a witness", "Zwei Zonen und ein Witness"),
          body: L("The doubled design from concept B, with one addition: a small third site, a few racks in a colocation, runs a witness. The witness votes but stores no data, so it needs little space, power and bandwidth.\n\nThree votes in three buildings. A write still needs two.",
                  "Das verdoppelte Design aus Konzept B, mit einer Ergänzung: Ein kleiner dritter Standort, ein paar Racks in einer Colocation, betreibt einen Witness. Der Witness stimmt ab, speichert aber keine Daten, und braucht deshalb wenig Platz, Strom und Bandbreite.\n\nDrei Stimmen in drei Gebäuden. Ein Schreibvorgang braucht weiter zwei."),
          wire: "control-db   voters: 2 + witness   quorum: 2\n  voter-1   zone-a   building-1   (leader)\n  voter-2   zone-b   building-2\n  witness   site-3   colocation    (no data)",
          p: {}, hl: ["W.w"] },
        s1fire,
        s1dark({ B: { load: 60 } },
          "The gateway sends all 60 requests per second to zone B, which was built to carry them alone.",
          "Das Gateway schickt alle 60 Anfragen pro Sekunde an Zone B, die dafür gebaut wurde, sie allein zu tragen."),
        { t: "T+0:20", ev: L("✅ New leader in zone B, witness voted", "✅ Neuer Leader in Zone B, Witness hat abgestimmt"), title: L("Count the voters", "Zählen Sie die Stimmen"),
          body: L("Voter A is gone. Voter B and the witness are two out of three, a majority. The leadership moves to zone B within seconds, and writes continue. The witness has never served a single request. Casting this one vote is its whole job.",
                  "Stimme A ist weg. Stimme B und der Witness sind zwei von drei, eine Mehrheit. Die Führung wechselt innerhalb von Sekunden nach Zone B, Schreibvorgänge laufen weiter. Der Witness hat nie eine einzige Anfrage bedient. Diese eine Stimme abzugeben ist seine ganze Aufgabe."),
          wire: "control-db  voter-2  election won, votes 2/3 (voter-2, witness)\ncontrol-db  writes OK   p99 commit 2.1 ms",
          p: { zones: { A: { chips: { v1: { st: "down" }, cp: { st: "down" } } }, B: { chips: { v2: { st: "lead" } } } }, m: { k1: { v: L("2 of 3 · needs 2", "2 von 3 · braucht 2"), st: "ok" } } }, hl: ["B.v2", "W.w"] },
        { t: "T+0:25", title: L("Full service from one zone", "Voller Dienst aus einer Zone"),
          body: L("Zone B carries all 60 requests per second, identity issues tokens, the control plane works. Each write waits for a round trip to the witness site, so the witness must sit within the latency budget of the store, a few milliseconds at most.",
                  "Zone B trägt alle 60 Anfragen pro Sekunde, die Identität stellt Tokens aus, die Control Plane arbeitet. Jeder Schreibvorgang wartet auf einen Umlauf zum Witness-Standort, deshalb muss der Witness im Latenzbudget der Datenbank liegen, höchstens ein paar Millisekunden."),
          wire: "iam      token.issue   OK\ncontrol  zone-b   healthy, load 60/60",
          p: {}, hl: ["B"] },
        { t: "T+1:00", title: L("Quiet, and expensive", "Ruhig, und teuer"),
          body: L("Tokens are renewed, the region serves. The price of this calm is in the capacity: 128 accelerators, where concept C survives the same fire with 96. Two zones plus a witness is a good design when you can't get a third full zone, not when you can.",
                  "Tokens werden erneuert, die Region bedient. Der Preis dieser Ruhe steckt in der Kapazität: 128 Beschleuniger, wo Konzept C denselben Brand mit 96 übersteht. Zwei Zonen plus Witness sind ein gutes Design, wenn man keine dritte volle Zone bekommt, nicht wenn man sie bekommen kann."),
          wire: "capacity  concept C: 3 × 4 replicas × 8 = 96 accelerators\ncapacity  concept D: 2 × 8 replicas × 8 = 128 accelerators",
          p: {}, hl: [] },
        { t: "Days later", ev: L("↩ Zone A returns in steps", "↩ Zone A kommt schrittweise zurück"), title: L("Come back slowly", "Langsam zurückkommen"),
          body: L("Zone A returns, its voter catches up from the log, its replicas are checked for the right model version, and traffic comes back in steps of 10, 50 and 100 percent.",
                  "Zone A kommt zurück, ihre Stimme holt den Stand aus dem Log nach, ihre Replikate werden auf die richtige Modellversion geprüft, und der Verkehr kommt in Schritten von 10, 50 und 100 Prozent zurück."),
          wire: "control-db  voter-1  rejoined, caught up\nzonal-shift zone-a  weight 10% -> 50% -> 100%",
          p: { zones: { A: { st: "returning", rdown: 0, load: 6, gw: "ok", chips: { v1: { st: "ok" }, cp: { st: "ok" } } }, B: { load: 54 } }, m: { k1: { v: L("3 of 3 · needs 2", "3 von 3 · braucht 2") } } }, hl: ["A"] },
        { t: "Result", verdict: true }
      ]
    }
  }
};

/* ---------- scenario 2: capacity, quota and shedding ---------- */
const MIX = L("Users · 60 req/s = 36 paid · 12 free · 12 batch", "Nutzer · 60 Anfragen/s = 36 zahlend · 12 kostenlos · 12 Batch");
const s2gray = {
  t: "T+0:00", ev: L("〰 Zone A: 3 % packet loss, health checks green", "〰 Zone A: 3 % Paketverlust, Health Checks grün"),
  title: L("A zone that is ill, not dead", "Eine Zone, die krank ist, nicht tot"),
  body: L("An aggregation switch in zone A starts dropping 3 percent of its packets. Every health check in zone A still passes, because the checks are small and retried. The users see something else: time to first token doubles, and 4 percent of the streams break.\n\nThis is a gray failure. The system’s own checks say everything is fine, while its users see the opposite.",
          "Ein Aggregation-Switch in Zone A beginnt, 3 Prozent seiner Pakete zu verwerfen. Jeder Health Check in Zone A ist weiter grün, weil die Checks klein sind und wiederholt werden. Die Nutzer sehen etwas anderes: Die Zeit bis zum ersten Token verdoppelt sich, und 4 Prozent der Streams brechen ab.\n\nDas ist ein Gray Failure. Die eigenen Checks des Systems sagen, alles ist gut, während seine Nutzer das Gegenteil sehen."),
  wire: "zone   ttft_p95   stream_errors   health\n a      2.9 s      4.1 %           green\n b      1.3 s      0.2 %           green",
  p: { zones: { A: { st: "gray" } }, m: { rej: 1 } }, hl: ["A"]
};
const s2shift = (perZone, served, rej, en, de) => ({
  t: "T+0:04", ev: L("↪ Zonal shift away from zone A", "↪ Zonal Shift weg von Zone A"),
  title: L("Move the traffic, not the machines", "Den Verkehr bewegen, nicht die Maschinen"),
  body: L("The per-zone comparison does what the health checks couldn’t: zone A is clearly worse than its sibling. The incident lead starts a zonal shift. The gateway stops sending new work to zone A and fences it off at the network level, to be safe.\n\n" + en,
          "Der Vergleich der Zonen leistet, was die Health Checks nicht konnten: Zone A ist deutlich schlechter als ihre Geschwister. Der Incident Lead startet einen Zonal Shift. Das Gateway schickt keine neue Arbeit mehr an Zone A und schottet sie zur Sicherheit auf Netzwerkebene ab.\n\n" + de),
  wire: "zonal-shift start --away-from zone-a --expires 3h\ngateway  zone-a  weight 0   fenced",
  p: { zones: Object.assign({ A: { st: "blocked", load: 0, gw: "down" } }, perZone), m: { served, rej } }, hl: ["A", "gw"]
});
const s2back = (perZone, en, de, extra) => ({
  t: "T+3:00", ev: L("↩ Zone A returns in steps", "↩ Zone A kommt schrittweise zurück"),
  title: L("Switch replaced, zone A returns", "Switch getauscht, Zone A kommt zurück"),
  body: L("The faulty switch is replaced. Zone A’s replicas are checked for the right model version, its caches are cold, and traffic returns in steps of 10, 50 and 100 percent. " + en,
          "Der defekte Switch wird getauscht. Die Replikate von Zone A werden auf die richtige Modellversion geprüft, ihre Caches sind kalt, und der Verkehr kommt in Schritten von 10, 50 und 100 Prozent zurück. " + de),
  wire: "zonal-shift zone-a  weight 10% -> bake 20 min -> 50% -> 100%",
  p: Object.assign({ zones: Object.assign({ A: { st: "returning", load: 6, gw: "ok", rdown: 0 } }, Object.fromEntries(Object.entries(perZone).map(([k, v]) => [k, Object.assign({ st: "ok" }, v)]))) }, extra || {}), hl: ["A"]
});
const PAID = L("Paying users served", "Zahlende Nutzer bedient");

const S2 = {
  id: "capacity",
  title: L("2 · Survivor and quota", "2 · Überlebende Zone und Kontingente"),
  short: L("Can the surviving zones carry the load, and who decides who gets in?", "Tragen die übrigen Zonen die Last, und wer entscheidet, wer hineinkommt?"),
  intro: L(
    "The service has a target load of 60 requests per second: 36 from paying users, 12 from free users and 12 from batch jobs. One replica of 8 accelerators serves 7.5 requests per second. In every concept, zone A gets ill and is shifted away. What decides the outcome is the capacity that’s left, the retry behavior, and where the quota mechanism keeps its counters.",
    "Der Dienst hat eine Ziellast von 60 Anfragen pro Sekunde: 36 von zahlenden Nutzern, 12 von kostenlosen Nutzern und 12 von Batch-Jobs. Ein Replikat aus 8 Beschleunigern bedient 7,5 Anfragen pro Sekunde. In jedem Konzept wird Zone A krank und per Shift herausgenommen. Über das Ergebnis entscheiden die verbleibende Kapazität, das Verhalten bei Wiederholungen und der Ort, an dem der Kontingentmechanismus seine Zähler hält."),
  concepts: {
    A: {
      name: L("No plan, unlimited retries", "Kein Plan, unbegrenzte Wiederholungen"),
      desc: L("2 zones × 45. Nominal 90 for 60 of load. Nothing else.", "2 Zonen × 45. Nominal 90 für 60 Last. Sonst nichts."),
      spec: [L("2 zones × 45 req/s, 96 accelerators", "2 Zonen × 45 Anfragen/s, 96 Beschleuniger"), L("No degraded-mode plan, no priorities", "Kein Plan für den eingeschränkten Betrieb, keine Prioritäten"), L("Clients retry immediately, without budget", "Clients wiederholen sofort, ohne Budget")],
      outcome: "fail",
      lesson: L("Nominal capacity says nothing about the bad day. Check (N − 1) × C ≥ L, and if you can’t buy the gap, write down who gets shed, before the incident. Retries need budgets.", "Die Nennkapazität sagt nichts über den schlechten Tag. Prüfen Sie (N − 1) × C ≥ L, und wenn Sie die Lücke nicht kaufen können, schreiben Sie vor dem Vorfall auf, wer abgeworfen wird. Wiederholungen brauchen Budgets."),
      article: L("Article: “Size the Survivor”, Table 6 and Figure 6, and the cascading failure paragraph.", "Artikel: „Size the Survivor“, Tabelle 6 und Abbildung 6, und der Absatz über kaskadierende Ausfälle."),
      init: {
        users: MIX, gwt: L("Regional gateway · no retry budget, no shedding plan", "Regionales Gateway · kein Retry-Budget, kein Lastabwurfplan"), gwst: "ok",
        zones: { A: zone(ZA, B1, 45, 30, { q: chip(L("Quota counters · local", "Kontingentzähler · lokal")) }), B: zone(ZB, B2, 45, 30, { q: chip(L("Quota counters · local", "Kontingentzähler · lokal")) }) },
        m: { target: 60, served: 60, rej: 0, k1: { l: PAID, v: L("36 of 36", "36 von 36"), st: "ok" } }
      },
      steps: [
        { t: "T−0:05", title: L("90 of capacity, 60 of load", "90 Kapazität, 60 Last"),
          body: L("Two zones with 6 replicas each, 45 requests per second per zone. Nominal capacity is 90, the load is 60. Every dashboard has been green for months.\n\nNobody has asked what one zone alone can do: 45 of capacity for 60 of load. That’s the chapter example, and its gap of 15.",
                  "Zwei Zonen mit je 6 Replikaten, 45 Anfragen pro Sekunde pro Zone. Die Nennkapazität ist 90, die Last 60. Jedes Dashboard ist seit Monaten grün.\n\nNiemand hat gefragt, was eine Zone allein schafft: 45 Kapazität für 60 Last. Das ist das Beispiel aus dem Kapitel, mit seiner Lücke von 15."),
          wire: "capacity  nominal  2 × 45 = 90 req/s\ncapacity  N-1      1 × 45 = 45 req/s   target 60   gap 15",
          p: {}, hl: ["A", "B"] },
        s2gray,
        s2shift({ B: { load: 60 } }, 45, 15,
          "The shift takes seconds. It moves traffic, not capacity: zone B now receives all 60 requests per second, with capacity for 45.",
          "Der Shift dauert Sekunden. Er bewegt Verkehr, keine Kapazität: Zone B bekommt jetzt alle 60 Anfragen pro Sekunde, mit Kapazität für 45."),
        { t: "T+0:05", ev: L("🌊 Retry wave", "🌊 Welle von Wiederholungen"), title: L("Everybody retries at once", "Alle wiederholen gleichzeitig"),
          body: L("The streams that broke in zone A come back as retries. Clients without a retry budget retry immediately, and often more than once. Zone B now sees about 75 requests per second for 45 of capacity.",
                  "Die Streams, die in Zone A abgebrochen sind, kommen als Wiederholungen zurück. Clients ohne Retry-Budget wiederholen sofort, und oft mehr als einmal. Zone B sieht jetzt etwa 75 Anfragen pro Sekunde für 45 Kapazität."),
          wire: "gateway  zone-b  in 75 req/s   capacity 45   queue 210 ↑\nclient   retry  attempt=3  backoff=none",
          p: { zones: { B: { load: 75, st: "overload" } }, m: { served: 45, rej: 30, k1: { v: L("≈ 27 of 36", "≈ 27 von 36"), st: "warn" } } }, hl: ["B"] },
        { t: "T+0:08", ev: L("🔥 Cascading failure in zone B", "🔥 Kaskadierender Ausfall in Zone B"), title: L("The survivor fails too", "Auch die überlebende Zone fällt"),
          body: L("Queues in zone B grow. Every request takes longer, so by Little’s law more of them are in flight at once, and the replicas run out of KV-cache memory. Timeouts trigger more retries. Health checks of B’s replicas start failing, and the load balancer removes them, which leaves even less capacity for the same load.\n\nThis is the pattern the Google SRE book calls a cascading failure.",
                  "Die Warteschlangen in Zone B wachsen. Jede Anfrage dauert länger, also sind nach Littles Gesetz mehr gleichzeitig in Arbeit, und den Replikaten geht der KV-Cache-Speicher aus. Timeouts lösen weitere Wiederholungen aus. Die Health Checks der Replikate in B schlagen fehl, und der Load Balancer nimmt sie heraus, was noch weniger Kapazität für dieselbe Last übrig lässt.\n\nDas ist das Muster, das das SRE-Buch von Google einen kaskadierenden Ausfall nennt."),
          wire: "replica-b3  kv-cache full, preempting 14 requests\nreplica-b5  health check timeout -> removed\ngateway     zone-b  ttft_p95 41 s   errors 63 %",
          p: { gwst: "bad", zones: { B: { load: 80, rdown: 3, gw: "bad" } }, m: { served: 22, rej: 58, k1: { v: L("≈ 13 of 36", "≈ 13 von 36"), st: "bad" } } }, hl: ["B"] },
        { t: "T+0:30", ev: L("❌ Everyone is affected", "❌ Alle sind betroffen"), title: L("Overload doesn’t choose", "Überlast wählt nicht aus"),
          body: L("Without priorities, the overload doesn’t pick its victims. Paying users, free users and batch jobs time out alike. The only lever left is to cut traffic hard at the gateway until zone B recovers. It feels like an outage, because it is one.",
                  "Ohne Prioritäten sucht sich die Überlast ihre Opfer nicht aus. Zahlende Nutzer, kostenlose Nutzer und Batch-Jobs laufen gleichermaßen in Timeouts. Der einzige Hebel, der bleibt, ist, den Verkehr am Gateway hart zu begrenzen, bis Zone B sich erholt. Es fühlt sich an wie ein Ausfall, weil es einer ist."),
          wire: "gateway  global rate limit 30 req/s (emergency)\ngateway  429 Too Many Requests   Retry-After: 120",
          p: { zones: { B: { load: 30, rdown: 2 } }, m: { served: 30, rej: 30, k1: { v: L("≈ 18 of 36", "≈ 18 von 36") } } }, hl: ["gw"] },
        s2back({ B: { load: 54, rdown: 0, gw: "ok" } }, "Zone B’s removed replicas need a cold start: minutes each, not seconds.", "Die herausgenommenen Replikate von Zone B brauchen einen Kaltstart: Minuten pro Replikat, nicht Sekunden.",
          { gwst: "ok", m: { served: 60, rej: 0, k1: { v: L("36 of 36", "36 von 36"), st: "ok" } } }),
        { t: "Result", verdict: true }
      ]
    },
    B: {
      name: L("Quota store in one zone", "Kontingentspeicher in einer Zone"),
      desc: L("2 zones × 45 with a shedding plan, but the quota primary lives in zone A.", "2 Zonen × 45 mit Lastabwurfplan, aber der Kontingent-Primary liegt in Zone A."),
      spec: [L("2 zones × 45 req/s, 96 accelerators", "2 Zonen × 45 Anfragen/s, 96 Beschleuniger"), L("Degraded-mode plan and retry budget exist", "Plan für eingeschränkten Betrieb und Retry-Budget vorhanden"), L("Quota store: primary in A, read replica in B, fail-closed", "Kontingentspeicher: Primary in A, Lesereplikat in B, fail-closed")],
      outcome: "fail",
      lesson: L("A zonal shift moves traffic, not dependencies. The admission path must survive the zone loss it is supposed to manage: local counters, slightly wrong, beat a precise store in the wrong zone.", "Ein Zonal Shift bewegt Verkehr, keine Abhängigkeiten. Der Zulassungspfad muss den Zonenverlust überleben, den er steuern soll: Lokale, leicht ungenaue Zähler schlagen einen präzisen Speicher in der falschen Zone."),
      article: L("Article: Table 3 (quota and session store), Table 5 (“slightly wrong counters are better than no admission”) and Table 7.", "Artikel: Tabelle 3 (Kontingent- und Session-Speicher), Tabelle 5 („Slightly wrong counters are better than no admission“) und Tabelle 7."),
      init: {
        users: MIX, gwt: L("Regional gateway · quota check on every request (fail-closed)", "Regionales Gateway · Kontingentprüfung bei jeder Anfrage (fail-closed)"), gwst: "ok",
        zones: { A: zone(ZA, B1, 45, 30, { q: chip(L("Quota store · primary", "Kontingentspeicher · Primary"), "svc", "lead") }), B: zone(ZB, B2, 45, 30, { q: chip(L("Quota store · read replica", "Kontingentspeicher · Lesereplikat")) }) },
        m: { target: 60, served: 60, rej: 0, k1: { l: PAID, v: L("36 of 36", "36 von 36"), st: "ok" } }
      },
      steps: [
        { t: "T−0:05", title: L("A plan, and one store", "Ein Plan, und ein Speicher"),
          body: L("This team learned from concept A. There is a degraded-mode plan with priorities, a smaller fallback model and a retry budget. Admission control sits in the gateway: before a request goes to a replica, the gateway checks and updates the user’s quota.\n\nThe quota counters live in one fast store. Its primary is in zone A, with a read replica in zone B. Every update goes to A.",
                  "Dieses Team hat aus Konzept A gelernt. Es gibt einen Plan für den eingeschränkten Betrieb mit Prioritäten, einem kleineren Ersatzmodell und einem Retry-Budget. Die Zulassungskontrolle sitzt im Gateway: Bevor eine Anfrage an ein Replikat geht, prüft und aktualisiert das Gateway das Kontingent des Nutzers.\n\nDie Kontingentzähler liegen in einem schnellen Speicher. Sein Primary steht in Zone A, mit einem Lesereplikat in Zone B. Jede Aktualisierung geht nach A."),
          wire: "gateway  admission:  quota.check_and_increment(user)  timeout 2 s\ngateway  on_error:   fail_closed   # no quota, no request\nquota    primary zone-a   replica zone-b (read only)",
          p: {}, hl: ["A.q", "B.q"] },
        s2gray,
        s2shift({ B: { load: 60 } }, 45, 15,
          "Zone B now receives all 60 requests per second, with capacity for 45. The plan is ready to shed. But first, every request has to pass the quota check.",
          "Zone B bekommt jetzt alle 60 Anfragen pro Sekunde, mit Kapazität für 45. Der Plan ist bereit, Last abzuwerfen. Aber vorher muss jede Anfrage durch die Kontingentprüfung."),
        { t: "T+0:05", ev: L("❌ Quota updates time out: gateway rejects everything", "❌ Kontingent-Updates laufen in Timeouts: Gateway lehnt alles ab"), title: L("The shift moved the traffic, not the dependency", "Der Shift hat den Verkehr bewegt, nicht die Abhängigkeit"),
          body: L("Zone A is fenced off, and with it the quota store’s primary. Every request in zone B needs a quota update, and every update now times out after 2 seconds.\n\nThe gateway was told to fail closed: no quota check, no request. So zone B, with 45 requests per second of healthy capacity, rejects everybody. The shedding plan never starts, because it runs after admission.",
                  "Zone A ist abgeschottet, und mit ihr der Primary des Kontingentspeichers. Jede Anfrage in Zone B braucht ein Kontingent-Update, und jedes Update läuft jetzt nach 2 Sekunden in einen Timeout.\n\nDas Gateway wurde auf fail-closed eingestellt: keine Kontingentprüfung, keine Anfrage. Also lehnt Zone B, mit 45 Anfragen pro Sekunde gesunder Kapazität, alle ab. Der Lastabwurfplan startet nie, weil er nach der Zulassung läuft."),
          wire: "gateway  quota.check_and_increment user=u-1842  timeout 2000 ms\ngateway  -> 503 Service Unavailable  (admission fail_closed)",
          p: { gwst: "bad", zones: { A: { chips: { q: { st: "down" } } }, B: { load: 0, chips: { q: { st: "bad" } } } }, m: { served: 0, rej: 60, k1: { v: L("0 of 36", "0 von 36"), st: "bad" } } }, hl: ["B.q", "gw"] },
        { t: "T+0:20", ev: L("⚠️ Gateway switched to fail-open", "⚠️ Gateway auf fail-open umgestellt"), title: L("Flip it to fail-open?", "Auf fail-open umschalten?"),
          body: L("After 15 minutes of reading logs, the on-call engineer finds the cause and flips the gateway to fail open: no quota check at all. Now every request is admitted. The shedding plan still can’t run, because it needs the quota data to know who is paying. Zone B gets 60 requests plus the retry backlog for 45 of capacity.",
                  "Nach 15 Minuten Logs lesen findet der Bereitschaftsingenieur die Ursache und schaltet das Gateway auf fail-open: gar keine Kontingentprüfung mehr. Jetzt wird jede Anfrage zugelassen. Der Lastabwurfplan kann trotzdem nicht laufen, weil er die Kontingentdaten braucht, um zu wissen, wer zahlt. Zone B bekommt 60 Anfragen plus den Rückstau an Wiederholungen für 45 Kapazität."),
          wire: "gateway  config admission.on_error = fail_open   (manual, T+0:20)\ngateway  zone-b  in 70 req/s   capacity 45   tier=unknown",
          p: { gwst: "warn", gwt: L("Regional gateway · fail-open, no admission", "Regionales Gateway · fail-open, keine Zulassung"), zones: { B: { load: 70, st: "overload" } }, m: { served: 45, rej: 25, k1: { v: L("≈ 27 of 36", "≈ 27 von 36"), st: "warn" } } }, hl: ["gw", "B"] },
        { t: "T+0:45", ev: L("🛠 Quota replica promoted by hand", "🛠 Kontingentreplikat von Hand befördert"), title: L("Promote by hand, shed at last", "Von Hand befördern, endlich abwerfen"),
          body: L("Another team promotes the read replica in zone B to primary. The counter updates of the last minutes in zone A are lost, so some users get a fresh quota and some are locked out. Admission works again, and the plan finally starts: batch paused, free users on the smaller model. Zone B settles at 38 of 45.\n\nForty-five minutes of outage and overload, with healthy capacity standing next to it.",
                  "Ein anderes Team befördert das Lesereplikat in Zone B zum Primary. Die Zähleränderungen der letzten Minuten in Zone A sind verloren, also bekommen manche Nutzer ein frisches Kontingent und manche werden ausgesperrt. Die Zulassung funktioniert wieder, und endlich startet der Plan: Batch pausiert, kostenlose Nutzer auf dem kleineren Modell. Zone B pendelt sich bei 38 von 45 ein.\n\nFünfundvierzig Minuten Ausfall und Überlast, mit gesunder Kapazität direkt daneben."),
          wire: "quota    promote replica zone-b -> primary   lost writes: ~4 min\ndegraded-mode  batch -> durable queue   free -> model small-8b\ngateway  zone-b  load 38/45",
          p: { gwst: "ok", gwt: L("Regional gateway · degraded-mode plan active", "Regionales Gateway · Plan für eingeschränkten Betrieb aktiv"), zones: { B: { load: 38, st: "ok", chips: { q: { st: "lead", t: L("Quota store · primary (promoted)", "Kontingentspeicher · Primary (befördert)") } } } }, m: { served: 48, rej: 0, queued: 12, k1: { v: L("36 of 36", "36 von 36"), st: "ok" } } }, hl: ["B.q"] },
        s2back({ B: { load: 30 } }, "The quota store gets a replica in zone A again, which brings the same weakness back, unless the design changes.", "Der Kontingentspeicher bekommt wieder ein Replikat in Zone A, was dieselbe Schwäche zurückbringt, wenn sich das Design nicht ändert.",
          { m: { served: 60, queued: 0 } }),
        { t: "Result", verdict: true }
      ]
    },
    C: {
      name: L("A degraded-mode plan", "Ein Plan für den eingeschränkten Betrieb"),
      desc: L("2 zones × 45, zone-local quota counters, priorities and a retry budget.", "2 Zonen × 45, zonenlokale Kontingentzähler, Prioritäten und ein Retry-Budget."),
      spec: [L("2 zones × 45 req/s, 96 accelerators", "2 Zonen × 45 Anfragen/s, 96 Beschleuniger"), L("Quota counters local per zone, synced every second", "Kontingentzähler lokal pro Zone, jede Sekunde abgeglichen"), L("Shedding: batch → queue, free → small model, retry budget 10 %", "Lastabwurf: Batch → Queue, kostenlos → kleines Modell, Retry-Budget 10 %")],
      outcome: "deg",
      lesson: L("When you can’t buy the headroom, decide the degradation in advance and make the admission path zone-safe. Then a zone loss becomes a planned, honest degradation instead of an outage.", "Wenn Sie den Puffer nicht kaufen können, legen Sie die Einschränkung vorher fest und machen den Zulassungspfad zonensicher. Dann wird ein Zonenverlust zu einer geplanten, ehrlichen Einschränkung statt zu einem Ausfall."),
      article: L("Article: “When You Can’t Buy the Headroom”, Table 7, and Table 8 (degrade phase).", "Artikel: „When You Can’t Buy the Headroom“, Tabelle 7, und Tabelle 8 (Phase Degrade)."),
      init: {
        users: MIX, gwt: L("Regional gateway · retry budget 10 % · paid > free > batch", "Regionales Gateway · Retry-Budget 10 % · zahlend > kostenlos > Batch"), gwst: "ok",
        zones: { A: zone(ZA, B1, 45, 30, { q: chip(L("Quota counters · local, synced", "Kontingentzähler · lokal, abgeglichen")) }), B: zone(ZB, B2, 45, 30, { q: chip(L("Quota counters · local, synced", "Kontingentzähler · lokal, abgeglichen")) }) },
        m: { target: 60, served: 60, rej: 0, k1: { l: PAID, v: L("36 of 36", "36 von 36"), st: "ok" } }
      },
      steps: [
        { t: "T−0:05", title: L("Two zones, and a plan", "Zwei Zonen, und ein Plan"),
          body: L("Same hardware as concept A: 2 zones × 45, 96 accelerators. The gap of 15 is known and written down. Instead of buying it, the team wrote a degraded-mode plan, and made the quota mechanism zone-safe: each zone’s gateway keeps its own counters and syncs them every second. If the sync breaks, each zone enforces its share of every user’s quota on its own.\n\nSlightly wrong counters are better than no admission.",
                  "Dieselbe Hardware wie in Konzept A: 2 Zonen × 45, 96 Beschleuniger. Die Lücke von 15 ist bekannt und aufgeschrieben. Statt sie zu kaufen, hat das Team einen Plan für den eingeschränkten Betrieb geschrieben und den Kontingentmechanismus zonensicher gemacht: Das Gateway jeder Zone hält eigene Zähler und gleicht sie jede Sekunde ab. Reißt der Abgleich, setzt jede Zone ihren Anteil am Kontingent jedes Nutzers allein durch.\n\nLeicht ungenaue Zähler sind besser als keine Zulassung."),
          wire: "quota  mode: zone-local, sync 1 s, on partition: enforce share per zone\nplan   1 batch -> durable queue\n       2 tier=free -> model small-8b, max_tokens 512\n       3 keep headroom for retries (budget 10 %)",
          p: {}, hl: ["A.q", "B.q"] },
        s2gray,
        s2shift({ B: { load: 60 } }, 45, 15,
          "Zone B now receives all 60 requests per second, with capacity for 45. Its quota counters keep working from their own copy.",
          "Zone B bekommt jetzt alle 60 Anfragen pro Sekunde, mit Kapazität für 45. Ihre Kontingentzähler arbeiten mit ihrer eigenen Kopie weiter."),
        { t: "T+0:05", ev: L("🌊 Retries, within budget", "🌊 Wiederholungen, im Budget"), title: L("A wave with a ceiling", "Eine Welle mit Obergrenze"),
          body: L("The broken streams from zone A come back, but clients and gateway share a retry budget: retries may add at most 10 percent to the load, with backoff and jitter. Zone B sees 63 requests per second instead of 75. Still too much, so the plan starts.",
                  "Die abgebrochenen Streams aus Zone A kommen zurück, aber Clients und Gateway teilen sich ein Retry-Budget: Wiederholungen dürfen die Last um höchstens 10 Prozent erhöhen, mit Backoff und Jitter. Zone B sieht 63 Anfragen pro Sekunde statt 75. Immer noch zu viel, also startet der Plan."),
          wire: "gateway  retry budget  6.0 of 6.0 req/s used   extra retries -> 429 Retry-After: 4\nclient   retry  attempt=2  backoff=2.1 s (jitter)",
          p: { zones: { A: { chips: { q: { st: "down" } } }, B: { load: 63, chips: { q: { st: "warn", t: L("Quota counters · local (partitioned)", "Kontingentzähler · lokal (getrennt)") } } } }, m: { served: 45, rej: 18, k1: { v: L("≈ 32 of 36", "≈ 32 von 36"), st: "warn" } } }, hl: ["gw", "B.q"] },
        { t: "T+0:06", ev: L("🧯 Degraded-mode plan, step by step", "🧯 Plan für eingeschränkten Betrieb, Schritt für Schritt"), title: L("Shed in order", "Der Reihe nach abwerfen"),
          body: L("The gateway applies the plan, row by row. Batch jobs are paused and queued durably: 48 left. Free users are routed to the smaller eligible model, about three times faster, so their 12 requests cost about 4. Free answers get a shorter maximum length. Zone B now runs at 38 of 45.\n\nThe quota counters keep working from zone B’s own copy, so the gateway still knows who pays.",
                  "Das Gateway wendet den Plan Zeile für Zeile an. Batch-Jobs werden pausiert und dauerhaft in eine Queue gestellt: 48 bleiben. Kostenlose Nutzer werden auf das kleinere zugelassene Modell geleitet, etwa dreimal schneller, ihre 12 Anfragen kosten also etwa 4. Kostenlose Antworten bekommen eine kürzere Maximallänge. Zone B läuft jetzt bei 38 von 45.\n\nDie Kontingentzähler arbeiten mit der eigenen Kopie von Zone B weiter, also weiß das Gateway noch, wer zahlt."),
          wire: "degraded-mode  step 1  batch -> queue (durable)        load 48\ndegraded-mode  step 2  free -> small-8b, max_tokens 512   load 38\nzone-b         load 38/45   headroom 7",
          p: { gwt: L("Regional gateway · degraded-mode plan active", "Regionales Gateway · Plan für eingeschränkten Betrieb aktiv"), gwst: "warn", zones: { B: { load: 38 } }, m: { served: 48, rej: 0, queued: 12, k1: { v: L("36 of 36", "36 von 36"), st: "ok" } } }, hl: ["gw", "B"] },
        { t: "T+0:30", title: L("Honest messages", "Ehrliche Meldungen"),
          body: L("Paying users notice nothing. Free users see a banner: answers are shorter for now. Batch users see an estimated delay. The 7 requests per second of headroom absorb the remaining retries.\n\nThis is a planned degradation, not an outage. Every row of it was decided weeks ago, by someone who owns it.",
                  "Zahlende Nutzer merken nichts. Kostenlose Nutzer sehen einen Hinweis: Antworten sind gerade kürzer. Batch-Nutzer sehen eine geschätzte Verzögerung. Die 7 Anfragen pro Sekunde Puffer fangen die restlichen Wiederholungen ab.\n\nDas ist eine geplante Einschränkung, kein Ausfall. Jede Zeile davon wurde vor Wochen entschieden, von jemandem, dem sie gehört."),
          wire: "banner  tier=free   \"We’re running in reduced mode. Answers may be shorter.\"\nbatch   queue 1 240 jobs   eta +2 h",
          p: {}, hl: [] },
        s2back({ B: { load: 30 } }, "The batch queue drains over the next two hours, and free users go back to the large model.", "Die Batch-Queue läuft in den nächsten zwei Stunden leer, und kostenlose Nutzer gehen zurück auf das große Modell.",
          { gwst: "ok", gwt: L("Regional gateway · retry budget 10 % · paid > free > batch", "Regionales Gateway · Retry-Budget 10 % · zahlend > kostenlos > Batch"), zones: { A: { chips: { q: { st: "ok" } } }, B: { chips: { q: { st: "ok", t: L("Quota counters · local, synced", "Kontingentzähler · lokal, abgeglichen") } } } }, m: { served: 60, queued: 0 } }),
        { t: "Result", verdict: true }
      ]
    },
    D: {
      name: L("Three zones, same hardware", "Drei Zonen, gleiche Hardware"),
      desc: L("3 zones × 30, 96 accelerators, pre-scaled, shifts practiced weekly.", "3 Zonen × 30, 96 Beschleuniger, vorskaliert, Shifts wöchentlich geübt."),
      spec: [L("3 zones × 30 req/s, the same 96 accelerators", "3 Zonen × 30 Anfragen/s, dieselben 96 Beschleuniger"), L("Zone-local quota counters, retry budget", "Zonenlokale Kontingentzähler, Retry-Budget"), L("Zonal shift practiced weekly for 30 minutes", "Zonal Shift wöchentlich 30 Minuten geübt")],
      outcome: "ok",
      lesson: L("Same hardware, more zones, better survival: the overhead of surviving a zone loss is 1 / (N − 1). Practice the shift weekly, and you measure your headroom on a Tuesday afternoon instead of during a fire.", "Gleiche Hardware, mehr Zonen, besseres Überleben: Der Aufschlag für einen Zonenverlust ist 1 / (N − 1). Üben Sie den Shift wöchentlich, dann messen Sie Ihren Puffer an einem Dienstagnachmittag statt während eines Brandes."),
      article: L("Article: Table 6, third row, Figure 6, and “Shift: Move the Traffic, Not the Machines”.", "Artikel: Tabelle 6, dritte Zeile, Abbildung 6, und „Shift: Move the Traffic, Not the Machines“."),
      init: {
        users: MIX, gwt: L("Regional gateway · retry budget 10 % · zonal autoshift", "Regionales Gateway · Retry-Budget 10 % · Zonal Autoshift"), gwst: "ok",
        zones: {
          A: zone(ZA, B1, 30, 20, { q: chip(L("Quota counters · local", "Kontingentzähler · lokal")) }),
          B: zone(ZB, B2, 30, 20, { q: chip(L("Quota counters · local", "Kontingentzähler · lokal")) }),
          C: zone(ZC, B3, 30, 20, { q: chip(L("Quota counters · local", "Kontingentzähler · lokal")) })
        },
        m: { target: 60, served: 60, rej: 0, k1: { l: PAID, v: L("36 of 36", "36 von 36"), st: "ok" } }
      },
      steps: [
        { t: "T−0:05", title: L("The same 96 accelerators, in three zones", "Dieselben 96 Beschleuniger, in drei Zonen"),
          body: L("This is the third row of Table 6: three zones with 4 replicas each, 30 requests per second per zone. Nominal capacity is 90, exactly as in concept A, with exactly the same 96 accelerators. But after losing one zone, 60 remain.\n\nThe team also runs a 30-minute practice shift every week. They have watched zones B and C carry the full load, on ordinary Tuesdays.",
                  "Das ist die dritte Zeile von Tabelle 6: drei Zonen mit je 4 Replikaten, 30 Anfragen pro Sekunde pro Zone. Die Nennkapazität ist 90, genau wie in Konzept A, mit genau denselben 96 Beschleunigern. Aber nach dem Verlust einer Zone bleiben 60.\n\nDas Team übt außerdem jede Woche 30 Minuten lang einen Shift. Es hat gesehen, wie die Zonen B und C die volle Last tragen, an ganz normalen Dienstagen."),
          wire: "capacity  nominal  3 × 30 = 90 req/s\ncapacity  N-1      2 × 30 = 60 req/s   target 60   gap 0\npractice  zonal shift  every Tue 14:00, 30 min   last: OK",
          p: {}, hl: ["A", "B", "C"] },
        s2gray,
        s2shift({ B: { load: 30 }, C: { load: 30 } }, 60, 0,
          "Zones B and C take 30 requests per second each. It looks exactly like last Tuesday’s practice run.",
          "Die Zonen B und C übernehmen je 30 Anfragen pro Sekunde. Es sieht genau aus wie die Übung vom letzten Dienstag."),
        { t: "T+0:05", ev: L("🌊 Retries, within budget", "🌊 Wiederholungen, im Budget"), title: L("A short queue", "Eine kurze Warteschlange"),
          body: L("The retries from zone A’s broken streams stay inside the retry budget and add about 2 requests per second. For a minute, the queues in B and C grow by a few requests, and time to first token rises a little. Then they drain.\n\nThe batch jobs could be paused if needed. They aren’t.",
                  "Die Wiederholungen aus den abgebrochenen Streams von Zone A bleiben im Retry-Budget und bringen etwa 2 Anfragen pro Sekunde zusätzlich. Eine Minute lang wachsen die Warteschlangen in B und C um ein paar Anfragen, und die Zeit bis zum ersten Token steigt ein wenig. Dann leeren sie sich.\n\nDie Batch-Jobs könnten bei Bedarf pausiert werden. Sie werden es nicht."),
          wire: "gateway  zone-b  in 31 req/s   capacity 30   queue 9 -> 0 in 70 s\ngateway  zone-c  in 31 req/s   capacity 30   queue 8 -> 0 in 65 s",
          p: { zones: { B: { load: 31 }, C: { load: 31 } }, m: { served: 60, rej: 0 } }, hl: ["B", "C"] },
        { t: "T+0:08", title: L("Nobody started anything", "Niemand hat etwas gestartet"),
          body: L("Zones B and C serve the full load. No replica was launched, no weights were pulled, no control plane was asked for anything. That’s static stability: the capacity for the bad day was already running.",
                  "Die Zonen B und C bedienen die volle Last. Kein Replikat wurde gestartet, keine Gewichte wurden geladen, keine Control Plane wurde um irgendetwas gebeten. Das ist statische Stabilität: Die Kapazität für den schlechten Tag lief bereits."),
          wire: "autoscaler  no action   (pre-scaled)\nzone-b 30/30   zone-c 30/30",
          p: { zones: { B: { load: 30 }, C: { load: 30 } } }, hl: [] },
        { t: "T+0:30", title: L("Full service, zero headroom", "Voller Dienst, kein Puffer"),
          body: L("Paying users, free users and batch jobs are all served. One honest note: B and C now run at 100 percent. A second problem, or a traffic peak, would need the degraded-mode plan from concept C. The best designs combine both: enough zones, and a written plan for the day when even that isn’t enough.",
                  "Zahlende Nutzer, kostenlose Nutzer und Batch-Jobs werden alle bedient. Ein ehrlicher Hinweis: B und C laufen jetzt bei 100 Prozent. Ein zweites Problem oder eine Lastspitze bräuchte den Plan für den eingeschränkten Betrieb aus Konzept C. Die besten Designs kombinieren beides: genug Zonen, und einen geschriebenen Plan für den Tag, an dem selbst das nicht reicht."),
          wire: "slo  ttft_p95 1.6 s (target 2.0 s)   errors 0.3 %",
          p: {}, hl: [] },
        s2back({ B: { load: 27 }, C: { load: 27 } }, "Nobody had to wake up the capacity planners.", "Niemand musste die Kapazitätsplaner wecken."),
        { t: "Result", verdict: true }
      ]
    }
  }
};

/* ---------- scenario 3: identity and break-glass ---------- */
const s3setup = (extraEn, extraDe) => L(
  "Like the study check: two serving zones and a small third site. Each zone can carry all 60 requests per second, so capacity is no issue here, and you can watch identity alone.\n\nWorkloads get short-lived credentials from an identity provider (IdP). The gateway refreshes its credentials every 30 minutes, replicas every 45, and they are valid for one hour. Administrators log in through the same IdP, with single sign-on and MFA.\n\n" + extraEn,
  "Wie in der Lernkontrolle: zwei Zonen, die bedienen, und ein kleiner dritter Standort. Jede Zone kann alle 60 Anfragen pro Sekunde tragen, die Kapazität ist hier also kein Thema, und Sie können die Identität allein beobachten.\n\nWorkloads bekommen kurzlebige Zugangsdaten von einem Identitätsanbieter (IdP). Das Gateway erneuert seine Zugangsdaten alle 30 Minuten, Replikate alle 45, gültig sind sie eine Stunde. Administratoren melden sich über denselben IdP an, mit Single Sign-on und MFA.\n\n" + extraDe);
const s3loss = {
  t: "T+0:00", ev: L("⚡ UPS failure: zone A is gone", "⚡ USV-Ausfall: Zone A ist weg"),
  title: L("Zone A is lost", "Zone A fällt aus"),
  body: L("A UPS failure takes down zone A. The gateway sends everything to zone B, which has room for it. Running replicas in B still hold valid credentials, so for now, nothing else happens.",
          "Ein USV-Ausfall legt Zone A lahm. Das Gateway schickt alles an Zone B, die Platz dafür hat. Laufende Replikate in B haben noch gültige Zugangsdaten, also passiert erst einmal nichts weiter."),
  wire: "T+0:00  facility  zone-a  UPS fault, load dropped\nT+0:00  gateway   zone-a  all targets unhealthy -> weight 0",
  p: { zones: { A: { st: "dark", load: 0, rdown: 99, gw: "down" }, B: { load: 60 } } }, hl: ["A"]
};
const s3idp = {
  t: "T+0:02", ev: L("❌ IdP can read, not write", "❌ IdP kann lesen, nicht schreiben"),
  title: L("Identity can read, not write", "Die Identität kann lesen, nicht schreiben"),
  body: L("The identity database lost its primary and its replica, both in zone A. The read replica in zone B answers lookups, but issuing a credential is a write, because every credential is logged. From now on, no new credentials are issued anywhere. The fix is known: promote the read replica in B. That’s a manual runbook step.",
          "Die Identitätsdatenbank hat ihren Primary und ihr Replikat verloren, beide in Zone A. Das Lesereplikat in Zone B beantwortet Abfragen, aber eine Zugangsberechtigung auszustellen ist ein Schreibvorgang, weil jede protokolliert wird. Ab jetzt werden nirgends neue Zugangsdaten ausgestellt. Die Lösung ist bekannt: das Lesereplikat in B befördern. Das ist ein manueller Runbook-Schritt."),
  wire: "idp  credential.issue  -> 503  (db: primary unreachable, replica read-only)\nidp  credential.verify -> OK   (read path)",
  p: { zones: { A: { chips: { idp: { st: "down" }, idp2: { st: "down" }, mg: { st: "down" } } }, B: { chips: { idp: { st: "warn" } } } } }, hl: ["B.idp"]
};
const IDP_A = () => ({ idp: chip(L("IdP DB · primary", "IdP-DB · Primary"), "svc", "lead"), idp2: chip(L("IdP DB · replica", "IdP-DB · Replikat")), mg: chip(L("Management plane", "Management Plane")) });
const IDP_B = () => ({ idp: chip(L("IdP DB · read replica", "IdP-DB · Lesereplikat")), mg: chip(L("Management plane", "Management Plane")) });
const ADM = L("Admin access", "Admin-Zugang");
const AUD = L("Audit trail", "Audit-Trail");
const OPS = L("On-call team", "Bereitschaftsteam");
const ATK = L("Attacker", "Angreifer");
const AT_HIDE = { st: "hidden", t: ATK };
const s3ok30 = (en, de) => ({
  t: "T+0:30", title: L("Credentials renew", "Zugangsdaten werden erneuert"),
  body: L("Half an hour after the zone loss, the gateway refreshes its credentials. " + en, "Eine halbe Stunde nach dem Zonenverlust erneuert das Gateway seine Zugangsdaten. " + de),
  wire: "gateway  zone-b  credential refresh OK   valid until T+1:30",
  p: {}, hl: ["gw"]
});

const S3 = {
  id: "access",
  title: L("3 · Identity and break-glass", "3 · Identität und Notfallzugang"),
  short: L("Who can still get in when identity fails, and who else can?", "Wer kommt noch hinein, wenn die Identität ausfällt, und wer noch?"),
  intro: L(
    "The tools you need during an incident must not depend on the thing that failed. But an emergency path is also a door, and attackers like doors that are opened in a hurry. In every concept, zone A is lost with the primary of the identity database, and in the confusion an attacker tries the emergency path.",
    "Die Werkzeuge, die man im Vorfall braucht, dürfen nicht von dem abhängen, was ausgefallen ist. Aber ein Notfallweg ist auch eine Tür, und Angreifer mögen Türen, die in Eile geöffnet werden. In jedem Konzept fällt Zone A mit dem Primary der Identitätsdatenbank aus, und im Durcheinander probiert ein Angreifer den Notfallweg."),
  concepts: {
    A: {
      name: L("No way in but the front door", "Kein Weg hinein außer der Haustür"),
      desc: L("All admin access goes through the IdP, whose database lives in zone A.", "Jeder Admin-Zugang geht über den IdP, dessen Datenbank in Zone A liegt."),
      spec: [L("2 zones × 60 req/s + small site 3", "2 Zonen × 60 Anfragen/s + kleiner Standort 3"), L("IdP DB: primary + replica in A, read replica in B", "IdP-DB: Primary + Replikat in A, Lesereplikat in B"), L("No break-glass path", "Kein Notfallzugang")],
      outcome: "fail",
      lesson: L("If the only way to fix identity goes through identity, you are locked out exactly when you need to get in. The recovery tools must not depend on what failed.", "Wenn der einzige Weg, die Identität zu reparieren, über die Identität führt, sind Sie genau dann ausgesperrt, wenn Sie hinein müssen. Die Werkzeuge für die Wiederherstellung dürfen nicht von dem abhängen, was ausgefallen ist."),
      article: L("Article: “Security in a Multi-zone Region” and the study check, Figure 9.", "Artikel: „Security in a Multi-zone Region“ und die Lernkontrolle, Abbildung 9."),
      init: {
        users: L("Users · 60 requests/s", "Nutzer · 60 Anfragen/s"), gwt: L("Regional gateway · credentials refreshed every 30 min", "Regionales Gateway · Zugangsdaten alle 30 Min. erneuert"), gwst: "ok",
        zones: { A: zone(ZA, B1, 60, 30, IDP_A()), B: zone(ZB, B2, 60, 30, IDP_B()), W: site(L("Site C", "Standort C"), SITE3, { s: chip(L("Session store witness", "Witness Session-Speicher"), "voter") }) },
        ops: { st: "idle", t: OPS }, atk: AT_HIDE,
        m: { target: 60, served: 60, rej: 0, k1: { l: ADM, v: L("SSO + MFA", "SSO + MFA"), st: "ok" } }
      },
      steps: [
        { t: "T−0:05", title: L("One front door", "Eine Haustür"),
          body: s3setup("The identity database has a primary and a replica in zone A, and a read replica in zone B. There is no other way in: no emergency account, no second path. That sounds secure.",
                        "Die Identitätsdatenbank hat einen Primary und ein Replikat in Zone A und ein Lesereplikat in Zone B. Es gibt keinen anderen Weg hinein: kein Notfallkonto, keinen zweiten Pfad. Das klingt sicher."),
          wire: "idp-db  primary zone-a   replica zone-a   read-replica zone-b\nadmin   login: SSO via idp, MFA required   break-glass: none",
          p: {}, hl: ["A.idp", "A.idp2"] },
        s3loss, s3idp,
        { t: "T+0:10", ev: L("🔒 On-call team locked out", "🔒 Bereitschaftsteam ausgesperrt"), title: L("Locked out of the lock", "Vom Schloss ausgesperrt"),
          body: L("To promote the read replica, someone needs admin rights on the database. Admins log in through single sign-on, which needs the IdP, which needs the database. The on-call team is locked out of the tools it needs to fix the lock.\n\nThey call the database team, who log in the same way.",
                  "Um das Lesereplikat zu befördern, braucht jemand Admin-Rechte auf der Datenbank. Admins melden sich per Single Sign-on an, das den IdP braucht, der die Datenbank braucht. Das Bereitschaftsteam ist von den Werkzeugen ausgesperrt, die es braucht, um das Schloss zu reparieren.\n\nSie rufen das Datenbankteam an, das sich auf demselben Weg anmeldet."),
          wire: "sso  login user=oncall-1  -> 503 (idp unavailable)\nsso  login user=dba-2     -> 503 (idp unavailable)",
          p: { ops: { st: "locked" }, m: { k1: { v: L("none", "keiner"), st: "bad" } } }, hl: ["ops"] },
        { t: "T+0:30", ev: L("⏳ Gateway credentials can’t be renewed", "⏳ Gateway-Zugangsdaten nicht erneuerbar"), title: L("The second half hour", "Die zweite halbe Stunde"),
          body: L("The gateway tries to refresh its credentials and fails. Instances whose credentials expire start rejecting requests. Zone B has 8 healthy replicas with plenty of room, and the gateway can’t talk to them.",
                  "Das Gateway versucht, seine Zugangsdaten zu erneuern, und scheitert. Instanzen, deren Zugangsdaten ablaufen, beginnen, Anfragen abzulehnen. Zone B hat 8 gesunde Replikate mit viel Platz, und das Gateway kann nicht mit ihnen sprechen."),
          wire: "gateway  zone-b  credential refresh -> 503   retry in 60 s\ngateway  zone-b  upstream auth: token expired -> 401",
          p: { gwst: "bad", zones: { B: { load: 30, gw: "bad" } }, m: { served: 30, rej: 30 } }, hl: ["gw"] },
        { t: "T+1:00", ev: L("❌ Region dark from the inside", "❌ Region von innen dunkel"), title: L("A healthy zone nobody may use", "Eine gesunde Zone, die niemand benutzen darf"),
          body: L("The replicas’ credentials expire too. Telemetry stops, the autoscaler is blind, the remaining gateway instances fail. Zone B is fully powered, fully cooled, fully loaded with models, and serves almost nothing.\n\nThe attacker in this scenario doesn’t need to do anything. The design does the damage on its own.",
                  "Auch die Zugangsdaten der Replikate laufen ab. Die Telemetrie bricht ab, der Autoscaler ist blind, die übrigen Gateway-Instanzen fallen aus. Zone B hat vollen Strom, volle Kühlung, alle Modelle geladen, und bedient fast nichts.\n\nDer Angreifer in diesem Szenario muss nichts tun. Das Design richtet den Schaden allein an."),
          wire: "replica  zone-b  artifact/telemetry auth -> 401 expired\ngateway  zone-b  0 healthy instances",
          p: { zones: { B: { load: 4 } }, m: { served: 4, rej: 56 } }, hl: ["B"] },
        { t: "T+4:00", ev: L("↩ Zone A returns, and with it the IdP", "↩ Zone A kommt zurück, und mit ihr der IdP"), title: L("Back through the front door", "Zurück durch die Haustür"),
          body: L("Four hours later, zone A has power again. The identity database comes back, and with it logins, credentials and the service. The incident review has one finding at the top: the tools to recover must not depend on what failed. Which leads to the question of the next concepts: what should the emergency path look like?",
                  "Vier Stunden später hat Zone A wieder Strom. Die Identitätsdatenbank kommt zurück, und mit ihr Anmeldungen, Zugangsdaten und der Dienst. Der Incident-Review hat ein Ergebnis ganz oben: Die Werkzeuge zur Wiederherstellung dürfen nicht von dem abhängen, was ausgefallen ist. Das führt zur Frage der nächsten Konzepte: Wie soll der Notfallweg aussehen?"),
          wire: "idp  credential.issue OK\nsso  login user=oncall-1 OK",
          p: { gwst: "ok", ops: { st: "in" }, zones: { A: { st: "returning", load: 6, rdown: 0, gw: "ok", chips: { idp: { st: "lead" }, idp2: { st: "ok" }, mg: { st: "ok" } } }, B: { load: 54, gw: "ok", chips: { idp: { st: "ok" } } } }, m: { served: 60, rej: 0, k1: { v: L("SSO + MFA", "SSO + MFA"), st: "ok" } } }, hl: ["A"] },
        { t: "Result", verdict: true }
      ]
    },
    B: {
      name: L("A classic emergency user", "Ein klassischer Notfall-User"),
      desc: L("Local admin account on every system: static password, no MFA, no alerts.", "Lokales Admin-Konto auf jedem System: festes Passwort, kein MFA, keine Alarme."),
      spec: [L("IdP DB as in concept A", "IdP-DB wie in Konzept A"), L("Emergency user: password in envelope and shared vault", "Notfall-User: Passwort im Umschlag und im geteilten Tresor"), L("Excluded from MFA, conditional access and SIEM alerts", "Ausgenommen von MFA, Conditional Access und SIEM-Alarmen")],
      outcome: "unsafe",
      lesson: L("An emergency account that skips the normal controls is the cheapest door into your region, and it is opened exactly when nobody watches. It keeps the service up and fails the security and the audit.", "Ein Notfallkonto, das die normalen Kontrollen umgeht, ist die billigste Tür in Ihre Region, und sie wird genau dann geöffnet, wenn niemand hinschaut. Es hält den Dienst am Laufen und fällt bei Sicherheit und Audit durch."),
      article: L("Article: “Security in a Multi-zone Region”. Regulated environments: DORA (Regulation (EU) 2022/2554) and its RTS on ICT risk management, Delegated Regulation (EU) 2024/1774, Article 21 on access control.", "Artikel: „Security in a Multi-zone Region“. Regulierte Umgebungen: DORA (Verordnung (EU) 2022/2554) und ihre RTS zum IKT-Risikomanagement, Delegierte Verordnung (EU) 2024/1774, Artikel 21 zur Zugangskontrolle."),
      init: {
        users: L("Users · 60 requests/s", "Nutzer · 60 Anfragen/s"), gwt: L("Regional gateway · credentials refreshed every 30 min", "Regionales Gateway · Zugangsdaten alle 30 Min. erneuert"), gwst: "ok",
        zones: {
          A: zone(ZA, B1, 60, 30, Object.assign(IDP_A(), { bg: chip(L("Local user breakglass · no MFA", "Lokaler User breakglass · kein MFA"), "bg", "warn") })),
          B: zone(ZB, B2, 60, 30, Object.assign(IDP_B(), { bg: chip(L("Local user breakglass · no MFA", "Lokaler User breakglass · kein MFA"), "bg", "warn") })),
          W: site(L("Site C", "Standort C"), SITE3, { s: chip(L("Session store witness", "Witness Session-Speicher"), "voter") })
        },
        ops: { st: "idle", t: OPS }, atk: AT_HIDE,
        m: { target: 60, served: 60, rej: 0, k1: { l: ADM, v: L("SSO + MFA", "SSO + MFA"), st: "ok" }, k2: { l: AUD, v: L("SSO only", "nur SSO"), st: "warn" } }
      },
      steps: [
        { t: "T−0:05", title: L("An emergency user, just in case", "Ein Notfall-User, für alle Fälle"),
          body: s3setup("This team has an emergency account: a local admin user called breakglass on every management system and on the database. Its password is in a sealed envelope in the office safe, and in a shared vault. To be sure it always works, it’s excluded from MFA and conditional access, and its logins raise no alerts. Who wants an alarm during an emergency?\n\nIt always works. For everyone who has the password.",
                        "Dieses Team hat ein Notfallkonto: einen lokalen Admin-User namens breakglass auf jedem Management-System und auf der Datenbank. Sein Passwort liegt in einem versiegelten Umschlag im Büro-Safe und in einem geteilten Tresor. Damit es sicher immer funktioniert, ist es von MFA und Conditional Access ausgenommen, und seine Anmeldungen lösen keinen Alarm aus. Wer will schon einen Alarm im Notfall?\n\nEs funktioniert immer. Für jeden, der das Passwort hat."),
          wire: "user breakglass   type=local   role=admin   mfa=exempt\n                  conditional_access=exempt   siem_alerts=suppressed\n                  password_last_changed=2024-03-11",
          p: {}, hl: ["A.bg", "B.bg"] },
        s3loss, s3idp,
        { t: "T+0:10", ev: L("🔓 Envelope opened, emergency user logged in", "🔓 Umschlag geöffnet, Notfall-User angemeldet"), title: L("The envelope", "Der Umschlag"),
          body: L("The on-call engineer opens the envelope and logs in at minute 12. No second factor, no second person. The read replica in zone B is promoted at minute 22, and the IdP issues credentials again.\n\nFrom an availability point of view, this is a success.",
                  "Der Bereitschaftsingenieur öffnet den Umschlag und meldet sich in Minute 12 an. Kein zweiter Faktor, keine zweite Person. Das Lesereplikat in Zone B wird in Minute 22 befördert, und der IdP stellt wieder Zugangsdaten aus.\n\nAus Sicht der Verfügbarkeit ist das ein Erfolg."),
          wire: "T+0:12  mgmt-b  login user=breakglass  mfa=none  alert=suppressed\nT+0:22  idp-db  promote read-replica zone-b -> primary",
          p: { ops: { st: "in" }, zones: { B: { chips: { idp: { st: "lead", t: L("IdP DB · primary (promoted)", "IdP-DB · Primary (befördert)") }, bg: { st: "bad" } } } }, m: { k1: { v: L("breakglass, no MFA", "breakglass, kein MFA"), st: "warn" } } }, hl: ["ops", "B.bg", "B.idp"] },
        s3ok30("The promoted database issues them. The service runs at full capacity from zone B.", "Die beförderte Datenbank stellt sie aus. Der Dienst läuft mit voller Kapazität aus Zone B."),
        { t: "T+0:45", ev: L("🕵 Attacker logs in as breakglass", "🕵 Angreifer meldet sich als breakglass an"), title: L("Someone else is awake", "Jemand anderes ist auch wach"),
          body: L("Remember who else likes emergency accounts. Maybe the management console has an unpatched vulnerability, maybe the password from the shared vault leaked long ago. Either way, an attacker logs in as breakglass during the incident. Nobody notices: logins of this account raise no alerts, and today, everybody expects it to be used.\n\nThe attacker creates a second admin account, svc-backup2, for later.",
                  "Denken Sie daran, wer Notfallkonten noch mag. Vielleicht hat die Management-Konsole eine ungepatchte Schwachstelle, vielleicht ist das Passwort aus dem geteilten Tresor vor langer Zeit abgeflossen. So oder so meldet sich ein Angreifer während des Vorfalls als breakglass an. Niemand merkt es: Anmeldungen dieses Kontos lösen keinen Alarm aus, und heute erwartet jeder, dass es benutzt wird.\n\nDer Angreifer legt ein zweites Admin-Konto an, svc-backup2, für später."),
          wire: "T+0:45  mgmt-b  login user=breakglass  mfa=none  src=203.0.113.47  alert=suppressed\nT+0:47  mgmt-b  useradd svc-backup2 role=admin             alert=suppressed",
          p: { atk: { st: "in" }, zones: { B: { chips: { mg: { st: "bad", t: L("Management plane · intruder", "Management Plane · Eindringling") } } } } }, hl: ["atk", "B.mg"] },
        { t: "T+3 weeks", ev: L("🔎 Audit finds svc-backup2", "🔎 Audit findet svc-backup2"), title: L("The audit", "Das Audit"),
          body: L("Three weeks later, an access review finds svc-backup2. Nobody created it on purpose, and nobody can say what it did, because the emergency account’s sessions weren’t recorded. Were model weights copied? Customer data? The honest answer is: we don’t know.\n\nIn a regulated industry, this is hard to defend. For EU financial entities, DORA’s rules on ICT risk management ask that privileged and emergency access is assigned only on a need-to-use or ad-hoc basis, that privileged access uses strong authentication, and that access is logged. An emergency user with weaker controls than normal operation is exactly the kind of exception attackers look for.",
                  "Drei Wochen später findet eine Berechtigungsprüfung svc-backup2. Niemand hat es absichtlich angelegt, und niemand kann sagen, was es getan hat, weil die Sitzungen des Notfallkontos nicht aufgezeichnet wurden. Wurden Modellgewichte kopiert? Kundendaten? Die ehrliche Antwort lautet: Wir wissen es nicht.\n\nIn einer regulierten Branche ist das schwer zu verteidigen. Für Finanzunternehmen in der EU verlangen die DORA-Regeln zum IKT-Risikomanagement, dass privilegierte und Notfallzugänge nur nach Bedarf oder anlassbezogen vergeben werden, dass privilegierter Zugang starke Authentifizierung nutzt und dass Zugriffe protokolliert werden. Ein Notfall-User mit schwächeren Kontrollen als im Normalbetrieb ist genau die Art Ausnahme, nach der Angreifer suchen."),
          wire: "access-review  account svc-backup2  owner=unknown  created T+0:47 by breakglass\naudit          sessions of breakglass: not recorded\nfinding        severity=critical   scope=unknown",
          p: { ops: { st: "idle" }, zones: { A: { st: "ok", load: 30, rdown: 0, gw: "ok", chips: { idp: { st: "ok", t: L("IdP DB · replica (rebuilt)", "IdP-DB · Replikat (neu aufgebaut)") }, idp2: { st: "ok" }, mg: { st: "ok" } } }, B: { load: 30 } }, m: { k2: { v: L("gap: not recorded", "Lücke: nicht aufgezeichnet"), st: "bad" } } }, hl: ["atk"] },
        { t: "Result", verdict: true }
      ]
    },
    C: {
      name: L("Break-glass with the same controls", "Notfallzugang mit denselben Kontrollen"),
      desc: L("A small, separate emergency path with hardware keys, two persons, recording and alerts.", "Ein kleiner, getrennter Notfallweg mit Hardware-Schlüsseln, zwei Personen, Aufzeichnung und Alarmen."),
      spec: [L("IdP DB as in concept A", "IdP-DB wie in Konzept A"), L("Emergency IdP in A, B and site C, FIDO2 keys, two-person rule", "Notfall-IdP in A, B und Standort C, FIDO2-Schlüssel, Vier-Augen-Prinzip"), L("Just-in-time 4 h, session recording, SOC alert, tested quarterly", "Just-in-time 4 h, Sitzungsaufzeichnung, SOC-Alarm, quartalsweise getestet")],
      outcome: "ok",
      lesson: L("Break-glass is not an exception from security. It is the same security, redundant and smaller: strong authentication, two persons, time limits, recording and alerts, on a path that doesn’t share fate with the normal one.", "Notfallzugang ist keine Ausnahme von der Sicherheit. Er ist dieselbe Sicherheit, redundant und kleiner: starke Authentifizierung, zwei Personen, Zeitlimits, Aufzeichnung und Alarme, auf einem Weg, der nicht das Schicksal des normalen Wegs teilt."),
      article: L("Article: “Security in a Multi-zone Region” and the runbook check “Log in with the break-glass account while the normal identity provider is unreachable”.", "Artikel: „Security in a Multi-zone Region“ und die Runbook-Prüfung „Log in with the break-glass account while the normal identity provider is unreachable“."),
      init: {
        users: L("Users · 60 requests/s", "Nutzer · 60 Anfragen/s"), gwt: L("Regional gateway · credentials refreshed every 30 min", "Regionales Gateway · Zugangsdaten alle 30 Min. erneuert"), gwst: "ok",
        zones: {
          A: zone(ZA, B1, 60, 30, Object.assign(IDP_A(), { bg: chip(L("Emergency IdP · FIDO2 · 2 persons", "Notfall-IdP · FIDO2 · 2 Personen"), "bg") })),
          B: zone(ZB, B2, 60, 30, Object.assign(IDP_B(), { bg: chip(L("Emergency IdP · FIDO2 · 2 persons", "Notfall-IdP · FIDO2 · 2 Personen"), "bg") })),
          W: site(L("Site C", "Standort C"), SITE3, { bg: chip(L("Emergency IdP", "Notfall-IdP"), "bg"), log: chip(L("Audit log · immutable", "Audit-Log · unveränderlich"), "log") })
        },
        ops: { st: "idle", t: OPS }, atk: AT_HIDE,
        m: { target: 60, served: 60, rej: 0, k1: { l: ADM, v: L("SSO + MFA", "SSO + MFA"), st: "ok" }, k2: { l: AUD, v: L("complete", "vollständig"), st: "ok" } }
      },
      steps: [
        { t: "T−0:05", title: L("Break-glass with the same controls", "Notfallzugang mit denselben Kontrollen"),
          body: s3setup("The identity database has the same weakness as in concept A. But the emergency path follows one rule: the same security controls as normal operation, only smaller and independent. A small emergency IdP runs in zone A, zone B and site C, separate from the main IdP. Access needs a FIDO2 hardware key, kept in safes at two sites, plus a second person who approves. Rights are granted just in time, for 4 hours. Every session runs through a privileged access gateway that records it, logs go to an immutable store in site C, and every use alerts the security operations center (SOC). The whole path is tested every quarter.",
                        "Die Identitätsdatenbank hat dieselbe Schwäche wie in Konzept A. Aber der Notfallweg folgt einer Regel: dieselben Sicherheitskontrollen wie im Normalbetrieb, nur kleiner und unabhängig. Ein kleiner Notfall-IdP läuft in Zone A, Zone B und Standort C, getrennt vom Haupt-IdP. Zugang braucht einen FIDO2-Hardware-Schlüssel, aufbewahrt in Safes an zwei Standorten, plus eine zweite Person, die zustimmt. Rechte werden just in time vergeben, für 4 Stunden. Jede Sitzung läuft über ein Privileged-Access-Gateway, das sie aufzeichnet, Logs gehen in einen unveränderlichen Speicher in Standort C, und jede Nutzung alarmiert das Security Operations Center (SOC). Der ganze Weg wird jedes Quartal getestet."),
          wire: "breakglass  idp: emergency (zone-a, zone-b, site-c)   auth: FIDO2 + approver\n            grant: just-in-time 4 h   sessions: recorded (PAM)\n            logs: immutable, site-c   alert: SOC P1 on every use\n            last test: 2026-10-14 OK",
          p: {}, hl: ["A.bg", "B.bg", "W.bg", "W.log"] },
        s3loss, s3idp,
        { t: "T+0:10", ev: L("🔑 Two keys, two people, 4 hours", "🔑 Zwei Schlüssel, zwei Personen, 4 Stunden"), title: L("Two keys, two people", "Zwei Schlüssel, zwei Personen"),
          body: L("The on-call engineer and the incident lead take their hardware keys from the safe. The emergency IdP in zone B checks both and grants admin rights on the identity database, for 4 hours. The SOC gets an alert and calls back to confirm: yes, this is the incident.\n\nLogin at minute 14. Zone A is fenced first, then the replica in B is promoted at minute 24, while the session is recorded.",
                  "Der Bereitschaftsingenieur und der Incident Lead nehmen ihre Hardware-Schlüssel aus dem Safe. Der Notfall-IdP in Zone B prüft beide und vergibt Admin-Rechte auf der Identitätsdatenbank, für 4 Stunden. Das SOC bekommt einen Alarm und ruft zurück, um zu bestätigen: Ja, das ist der Vorfall.\n\nAnmeldung in Minute 14. Zuerst wird Zone A abgeschottet, dann wird in Minute 24 das Replikat in B befördert, während die Sitzung aufgezeichnet wird."),
          wire: "T+0:14  bg-idp  login oncall-1 (FIDO2) + approve lead-2 (FIDO2)  grant=4h\nT+0:14  SOC     P1 break-glass used  -> confirmed by phone\nT+0:24  idp-db  fence zone-a; promote read-replica zone-b   [recorded]",
          p: { ops: { st: "in" }, zones: { B: { chips: { idp: { st: "lead", t: L("IdP DB · primary (promoted)", "IdP-DB · Primary (befördert)") }, bg: { st: "lead" } } } }, m: { k1: { v: L("break-glass, 2 × FIDO2", "Notfall, 2 × FIDO2"), st: "ok" } } }, hl: ["ops", "B.bg", "B.idp"] },
        s3ok30("The promoted database issues them. The service runs at full capacity from zone B.", "Die beförderte Datenbank stellt sie aus. Der Dienst läuft mit voller Kapazität aus Zone B."),
        { t: "T+0:45", ev: L("🛡 Attacker blocked, SOC alerted", "🛡 Angreifer blockiert, SOC alarmiert"), title: L("Someone else is awake", "Jemand anderes ist auch wach"),
          body: L("The same attacker tries the same idea. There is no standing emergency account to guess or steal. The emergency path wants a hardware key that sits in a safe, and a second person’s approval. The attempt fails, and because every attempt on the emergency path raises a high-priority alert, the SOC blocks the source within minutes.",
                  "Derselbe Angreifer probiert dieselbe Idee. Es gibt kein dauerhaftes Notfallkonto, das man erraten oder stehlen könnte. Der Notfallweg verlangt einen Hardware-Schlüssel, der in einem Safe liegt, und die Zustimmung einer zweiten Person. Der Versuch scheitert, und weil jeder Versuch auf dem Notfallweg einen Alarm hoher Priorität auslöst, sperrt das SOC die Quelle innerhalb von Minuten."),
          wire: "T+0:45  bg-idp  login attempt src=203.0.113.47  fido2=missing  -> DENY\nT+0:45  SOC     P1 break-glass path, unexpected source\nT+0:49  edge    block 203.0.113.47",
          p: { atk: { st: "blocked" } }, hl: ["atk", "W.log"] },
        { t: "T+4:30", ev: L("🔒 Grant expired, glass closed", "🔒 Berechtigung abgelaufen, Glas geschlossen"), title: L("Close the glass", "Das Glas wieder schließen"),
          body: L("The 4-hour grant expires on its own. A second team reviews the recorded sessions, the hardware keys go back into the safes, and the credentials that were used are rotated. The audit trail is complete.\n\nThe incident review’s main action: fix the identity database itself, so the glass doesn’t have to be broken next time. That’s concept D.",
                  "Die 4-Stunden-Berechtigung läuft von selbst ab. Ein zweites Team prüft die aufgezeichneten Sitzungen, die Hardware-Schlüssel kommen zurück in die Safes, und die verwendeten Zugangsdaten werden rotiert. Der Audit-Trail ist vollständig.\n\nDie wichtigste Maßnahme aus dem Incident-Review: die Identitätsdatenbank selbst reparieren, damit das Glas beim nächsten Mal nicht eingeschlagen werden muss. Das ist Konzept D."),
          wire: "T+4:14  bg-idp  grant expired (oncall-1, lead-2)\nT+5:10  review  2 sessions, 41 commands, all expected   signed: secops-3\nT+5:30  rotate  db admin credentials",
          p: { ops: { st: "idle" }, zones: { A: { st: "returning", load: 6, rdown: 0, gw: "ok", chips: { mg: { st: "ok" }, idp: { st: "ok", t: L("IdP DB · replica (rebuilt)", "IdP-DB · Replikat (neu aufgebaut)") }, idp2: { st: "ok" } } }, B: { load: 54, chips: { bg: { st: "ok" } } } }, m: { k1: { v: L("SSO + MFA", "SSO + MFA") } } }, hl: ["W.log"] },
        { t: "Result", verdict: true }
      ]
    },
    D: {
      name: L("Fix the dependency, keep the glass", "Abhängigkeit beheben, Glas behalten"),
      desc: L("IdP database voters in A, B and site C, long credentials, sealed break-glass.", "Stimmen der IdP-Datenbank in A, B und Standort C, lange Zugangsdaten, versiegelter Notfallzugang."),
      spec: [L("IdP DB: voters in A, B and site C, automatic failover", "IdP-DB: Stimmen in A, B und Standort C, automatisches Failover"), L("Credentials valid 12 h, refreshed at half-life", "Zugangsdaten 12 h gültig, zur Halbzeit erneuert"), L("Break-glass as in concept C, sealed and monitored", "Notfallzugang wie in Konzept C, versiegelt und überwacht")],
      outcome: "ok",
      lesson: L("The best break-glass is the one you never need: zone-redundant identity, credentials that outlive the worst recovery, and a sealed, monitored emergency path for the day when even that fails.", "Der beste Notfallzugang ist der, den man nie braucht: zonenredundante Identität, Zugangsdaten, die die schlimmste Wiederherstellung überdauern, und ein versiegelter, überwachter Notfallweg für den Tag, an dem selbst das versagt."),
      article: L("Article: the study check, step 7 “Fix it, in order of effect”, and Table 11.", "Artikel: die Lernkontrolle, Schritt 7 „Fix it, in order of effect“, und Tabelle 11."),
      init: {
        users: L("Users · 60 requests/s", "Nutzer · 60 Anfragen/s"), gwt: L("Regional gateway · credentials 12 h, refreshed at 6 h", "Regionales Gateway · Zugangsdaten 12 h, Erneuerung nach 6 h"), gwst: "ok",
        zones: {
          A: zone(ZA, B1, 60, 30, { idp: voter("IdP DB · voter 1", "IdP-DB · Stimme 1", "lead"), mg: chip(L("Management plane", "Management Plane")), bg: chip(L("Emergency IdP · sealed", "Notfall-IdP · versiegelt"), "bg") }),
          B: zone(ZB, B2, 60, 30, { idp: voter("IdP DB · voter 2", "IdP-DB · Stimme 2"), mg: chip(L("Management plane", "Management Plane")), bg: chip(L("Emergency IdP · sealed", "Notfall-IdP · versiegelt"), "bg") }),
          W: site(L("Site C", "Standort C"), SITE3, { idp: voter("IdP DB · voter 3", "IdP-DB · Stimme 3"), log: chip(L("Audit log · immutable", "Audit-Log · unveränderlich"), "log") })
        },
        ops: { st: "idle", t: OPS }, atk: AT_HIDE,
        m: { target: 60, served: 60, rej: 0, k1: { l: ADM, v: L("SSO + MFA", "SSO + MFA"), st: "ok" }, k2: { l: AUD, v: L("complete", "vollständig"), st: "ok" } }
      },
      steps: [
        { t: "T−0:05", title: L("Fix the dependency, keep the glass", "Abhängigkeit beheben, Glas behalten"),
          body: s3setup("Here the identity database got what the study check recommends: voters in zone A, zone B and site C, with automatic failover. Credentials are valid for 12 hours, longer than the worst expected recovery, and refreshed at half their lifetime. The break-glass path from concept C still exists, sealed and monitored.",
                        "Hier hat die Identitätsdatenbank bekommen, was die Lernkontrolle empfiehlt: Stimmen in Zone A, Zone B und Standort C, mit automatischem Failover. Zugangsdaten sind 12 Stunden gültig, länger als die schlimmste erwartete Wiederherstellung, und werden zur Hälfte ihrer Lebensdauer erneuert. Der Notfallweg aus Konzept C existiert weiter, versiegelt und überwacht."),
          wire: "idp-db  voters: zone-a, zone-b, site-c   quorum 2   auto-failover\ncreds   ttl 12 h   refresh at 6 h\nbreak-glass  sealed, monitored (see concept C)",
          p: {}, hl: ["A.idp", "B.idp", "W.idp"] },
        s3loss,
        { t: "T+0:02", ev: L("✅ IdP re-elects in zone B", "✅ IdP wählt neu in Zone B"), title: L("Identity re-elects", "Die Identität wählt neu"),
          body: L("Voter B and the voter in site C are two out of three. A new leader is elected within seconds, and the IdP keeps issuing credentials. Nobody has to break any glass.",
                  "Stimme B und die Stimme in Standort C sind zwei von drei. Innerhalb von Sekunden wird ein neuer Leader gewählt, und der IdP stellt weiter Zugangsdaten aus. Niemand muss irgendein Glas einschlagen."),
          wire: "idp-db  voter-2  election won, votes 2/3 (voter-2, voter-3)\nidp     credential.issue OK",
          p: { zones: { A: { chips: { idp: { st: "down" }, mg: { st: "down" }, bg: { st: "down" } } }, B: { chips: { idp: { st: "lead" } } } } }, hl: ["B.idp", "W.idp"] },
        { t: "T+0:10", title: L("Normal tools, normal controls", "Normale Werkzeuge, normale Kontrollen"),
          body: L("The on-call team logs in with single sign-on and MFA, as on any other day, and works on the failed zone instead of on the region. The break-glass seal stays intact.",
                  "Das Bereitschaftsteam meldet sich mit Single Sign-on und MFA an, wie an jedem anderen Tag, und kümmert sich um die ausgefallene Zone statt um die Region. Das Siegel des Notfallzugangs bleibt unversehrt."),
          wire: "sso  login user=oncall-1  mfa=fido2  OK\nbreak-glass  seal intact",
          p: { ops: { st: "in" } }, hl: ["ops"] },
        s3ok30("With 12-hour credentials, nothing was due anyway. The service runs at full capacity from zone B.", "Mit 12-Stunden-Zugangsdaten war ohnehin nichts fällig. Der Dienst läuft mit voller Kapazität aus Zone B."),
        { t: "T+0:45", ev: L("🛡 Attacker finds no easy door", "🛡 Angreifer findet keine leichte Tür"), title: L("Someone else is awake", "Jemand anderes ist auch wach"),
          body: L("The attacker finds the normal controls running: MFA, conditional access, monitoring. The break-glass path is sealed, and touching it would page the SOC. Incidents are when attackers hope controls are relaxed. Here, nothing was relaxed.",
                  "Der Angreifer findet die normalen Kontrollen in Betrieb: MFA, Conditional Access, Monitoring. Der Notfallweg ist versiegelt, und ihn anzufassen würde das SOC alarmieren. Vorfälle sind der Moment, in dem Angreifer auf gelockerte Kontrollen hoffen. Hier wurde nichts gelockert."),
          wire: "T+0:45  sso     login attempt src=203.0.113.47  mfa=failed  -> DENY\nT+0:45  bg-idp  probe src=203.0.113.47  -> DENY, SOC P1",
          p: { atk: { st: "blocked" } }, hl: ["atk"] },
        { t: "T+4:00", ev: L("↩ Zone A returns in steps", "↩ Zone A kommt schrittweise zurück"), title: L("Come back slowly, test the glass", "Langsam zurückkommen, das Glas testen"),
          body: L("Zone A returns, its IdP voter catches up from the log, and traffic comes back in steps. The break-glass path was never used, so its next quarterly test is the only time anyone touches it, with the same two keys, two people and the same alerts.",
                  "Zone A kommt zurück, ihre IdP-Stimme holt den Stand aus dem Log nach, und der Verkehr kommt in Schritten zurück. Der Notfallweg wurde nie benutzt, also ist sein nächster Quartalstest das einzige Mal, dass ihn jemand anfasst, mit denselben zwei Schlüsseln, zwei Personen und denselben Alarmen."),
          wire: "idp-db  voter-1 rejoined, caught up\nzonal-shift zone-a  10% -> 50% -> 100%\nbreak-glass next test 2027-01-13",
          p: { ops: { st: "idle" }, zones: { A: { st: "returning", load: 6, rdown: 0, gw: "ok", chips: { idp: { st: "ok" }, mg: { st: "ok" }, bg: { st: "ok" } } }, B: { load: 54 } } }, hl: ["A"] },
        { t: "Result", verdict: true }
      ]
    }
  }
};

window.SCENARIOS = [S1, S2, S3];
