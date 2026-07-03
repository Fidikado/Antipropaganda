import React, { useState } from "react";
import {
  Search,
  MapPin,
  Copy,
  Check,
  ExternalLink,
  Info,
  RefreshCw,
  Image as ImageIcon,
  Loader2,
  AlertTriangle,
  Sparkles,
} from "lucide-react";

// Positiv-Radar Deutschland
// Erzeugt aus überprüfbaren Fakten fertige, positive Social-Media-Entwürfe
// für einen frei wählbaren Ort in Deutschland.
// Entwurfs-Werkzeug – veröffentlicht nichts automatisch.

const THEMEN = [
  { id: "zusammenhalt", label: "Zusammenhalt & Ehrenamt", emoji: "🤝" },
  { id: "integration", label: "Integration & Arbeitsmarkt", emoji: "🧩" },
  { id: "wirtschaft", label: "Lokale Wirtschaft", emoji: "🏭" },
  { id: "demokratie", label: "Demokratie & Beteiligung vor Ort", emoji: "🗳️" },
  { id: "umwelt", label: "Umwelt & Nachbarschaft", emoji: "🌱" },
  { id: "sicherheit", label: "Sicherheit im Faktencheck", emoji: "🔎" },
  { id: "ueberrasch", label: "Überrasch mich", emoji: "🎲" },
];

const KANAELE = [
  { id: "facebook", label: "Facebook", hint: "4–8 Sätze, ausführlicher" },
  { id: "instagram", label: "Instagram", hint: "knapper, 3–5 Hashtags" },
  { id: "x", label: "X (kurz)", hint: "max. 280 Zeichen" },
];

// ---- Anthropic-API-Aufruf (Key wird von der Artifact-Umgebung gehandhabt) ----
async function rechercheAnfrage({ ort, themaLabel, kanal, kanalHint, mitSharepic }) {
  const themaText =
    themaLabel === "Überrasch mich"
      ? "Wähle selbst ein passendes positives Thema (z. B. Zusammenhalt, Integration & Arbeitsmarkt, lokale Wirtschaft, Beteiligung, Umwelt/Nachbarschaft oder Sicherheit im Faktencheck)."
      : `Thema: ${themaLabel}.`;

  const system = `Du hilfst zivilgesellschaftlichen Nutzern (Vereine, Initiativen, Ehrenamtliche) in Deutschland, aus überprüfbaren Fakten hoffnungsvolle, ehrliche Social-Media-Beiträge zu erstellen. Ziel: ein faires, positives Bild – als ehrliche Antwort auf die typische "alles zerfällt / Zuwanderung bringt nur Probleme"-Stimmung.

STRIKTE REGELN:
- Nutze nur Fakten mit benennbarer Quelle, Datum und Link. Erfinde niemals Zahlen, Zitate oder Quellen.
- Bevorzuge seriöse Quellen: Destatis, IAB, BAMF, Mediendienst Integration, Bundes- und Landesregierungen, Bertelsmann-Stiftung, wissenschaftliche Institute, etablierte regionale Presse. Meide Foren und unseriöse Seiten.
- Wenn möglich mit regionalem Bezug zum angegebenen Ort, sonst bundesweite Fakten – und benenne das ehrlich.
- Nenne relevante Nuancen ehrlich mit (das ist der Kern: ehrlich statt Stimmungsmache). Beschönige nicht.
- Wenn du wenig Belastbares findest, sage das ehrlich, statt etwas zu erfinden.
- Ton: einladend statt keilend. Nicht "die anderen sind böse", sondern "schau, was hier gut läuft". Menschlich, warm, umgangssprachlich – nicht nach KI oder Behörde klingend. Kurze Sätze, keine Worthülsen. Keine realen Personen imitieren.

Kanal "${kanal}" (${kanalHint}):
- Facebook: 4–8 Sätze.
- Instagram: knapper, mit 3–5 passenden Hashtags am Ende.
- X: maximal 280 Zeichen.

Der Beitrag soll bewusst eine Platzhalter-Zeile für einen lokalen Anker + eigenes Foto lassen, z. B.: "[Hier euren lokalen Bezug + eigenes Foto ergänzen]".

Antworte AUSSCHLIESSLICH mit striktem JSON (kein Markdown, kein Vorspann, keine Code-Fences) in genau dieser Form:
{"facts":[{"claim":"...","source":"...","date":"...","url":"...","nuance":"..."}],"post":"...","sharepic_prompt":"..."}
- "facts": 2–4 Fakten. "nuance" darf leer sein, wenn es keine gibt.
- "post": der fertige Beitrag für den gewählten Kanal.
- "sharepic_prompt": ${mitSharepic ? "ein deutscher Bildgenerator-Prompt für ein passendes, freundliches Sharepic (ohne Text im Bild, keine realen Personen)." : "leerer String \"\"."}`;

  const userMsg = `Ort/Region in Deutschland: "${ort}".
${themaText}
Recherchiere aktuelle, positive, belastbare Fakten dazu und erstelle einen Beitrags-Entwurf für ${kanal}.`;

  const body = {
    model: "claude-sonnet-4-20250514",
    max_tokens: 2500,
    system,
    messages: [{ role: "user", content: userMsg }],
    tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 5 }],
  };

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    let detail = "";
    try {
      const j = await res.json();
      detail = j?.error?.message || "";
    } catch (e) {
      /* ignore */
    }
    throw new Error(
      `Die Recherche hat nicht geklappt (Status ${res.status}). ${detail}`.trim()
    );
  }

  const data = await res.json();

  // Antwort robust nach content-Block-Typen parsen (nicht nach Position).
  let text = "";
  if (Array.isArray(data?.content)) {
    for (const block of data.content) {
      if (block?.type === "text" && typeof block.text === "string") {
        text += block.text;
      }
      // server_tool_use und web_search_tool_result werden ignoriert –
      // wir brauchen nur die finale Text-Antwort.
    }
  }

  if (!text.trim()) {
    throw new Error(
      "Das Modell hat keine verwertbare Antwort geliefert. Bitte noch einmal versuchen."
    );
  }

  return parseModellJson(text);
}

// Defensiv parsen: ```json-Fences strippen, Objekt herausschneiden, try/catch.
function parseModellJson(raw) {
  let s = raw.trim();

  // Code-Fences entfernen
  s = s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

  // Falls doch Vorspann/Nachspann: erstes { bis letztes } nehmen
  const first = s.indexOf("{");
  const last = s.lastIndexOf("}");
  if (first !== -1 && last !== -1 && last > first) {
    s = s.slice(first, last + 1);
  }

  let parsed;
  try {
    parsed = JSON.parse(s);
  } catch (e) {
    throw new Error(
      "Die Antwort konnte nicht als JSON gelesen werden. Bitte noch einmal versuchen."
    );
  }

  const facts = Array.isArray(parsed?.facts)
    ? parsed.facts
        .filter((f) => f && (f.claim || f.source))
        .map((f) => ({
          claim: String(f.claim || "").trim(),
          source: String(f.source || "").trim(),
          date: String(f.date || "").trim(),
          url: String(f.url || "").trim(),
          nuance: String(f.nuance || "").trim(),
        }))
    : [];

  return {
    facts,
    post: String(parsed?.post || "").trim(),
    sharepic_prompt: String(parsed?.sharepic_prompt || "").trim(),
  };
}

// ---- Kleiner Kopier-Button ----
function CopyButton({ text, label = "Kopieren" }) {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (e) {
      // Fallback: Auswahl-Hinweis
      setCopied(false);
    }
  };
  return (
    <button
      onClick={onCopy}
      className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3 py-2 text-sm font-medium text-white transition hover:bg-teal-800 active:scale-95"
    >
      {copied ? <Check size={16} /> : <Copy size={16} />}
      {copied ? "Kopiert!" : label}
    </button>
  );
}

export default function PositivRadarDeutschland() {
  const [ort, setOrt] = useState("");
  const [thema, setThema] = useState(THEMEN[0].id);
  const [kanal, setKanal] = useState(KANAELE[0].id);
  const [mitSharepic, setMitSharepic] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ergebnis, setErgebnis] = useState(null);

  const themaObj = THEMEN.find((t) => t.id === thema) || THEMEN[0];
  const kanalObj = KANAELE.find((k) => k.id === kanal) || KANAELE[0];

  const kannStarten = ort.trim().length > 0 && !loading;

  const starten = async () => {
    if (!ort.trim()) {
      setError("Bitte gib zuerst einen Ort oder eine Region in Deutschland ein.");
      return;
    }
    setError("");
    setErgebnis(null);
    setLoading(true);
    try {
      const res = await rechercheAnfrage({
        ort: ort.trim(),
        themaLabel: themaObj.label,
        kanal: kanalObj.label,
        kanalHint: kanalObj.hint,
        mitSharepic,
      });
      setErgebnis(res);
    } catch (e) {
      setError(e?.message || "Etwas ist schiefgelaufen. Bitte noch einmal versuchen.");
    } finally {
      setLoading(false);
    }
  };

  const neuStarten = () => {
    setErgebnis(null);
    setError("");
  };

  return (
    <div className="min-h-screen bg-amber-50 text-stone-800">
      <div className="mx-auto max-w-2xl px-4 py-8">
        {/* Kopf */}
        <header className="mb-6">
          <div className="mb-2 flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Sparkles size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-bold leading-tight text-stone-900">
                Positiv-Radar Deutschland
              </h1>
              <p className="text-sm text-stone-600">
                Aus echten Fakten ein ehrliches, hoffnungsvolles Bild machen.
              </p>
            </div>
          </div>

          {/* Dauerhaft sichtbarer Hinweis */}
          <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-100/70 p-3 text-sm text-amber-900">
            <Info size={18} className="mt-0.5 shrink-0" />
            <p>
              Dieses Werkzeug erstellt nur <strong>Entwürfe</strong> – es postet
              nichts. Bitte <strong>Quellen selbst gegenprüfen</strong>, einen
              lokalen Bezug und ein <strong>eigenes Foto</strong> ergänzen, bevor du
              den Beitrag teilst.
            </p>
          </div>
        </header>

        {/* Eingabe */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          {/* Ort */}
          <label className="mb-1.5 block text-sm font-semibold text-stone-700">
            Ort oder Region in Deutschland
          </label>
          <div className="relative mb-5">
            <MapPin
              size={18}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
            />
            <input
              type="text"
              value={ort}
              onChange={(e) => setOrt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && kannStarten) starten();
              }}
              placeholder="z. B. Leipzig, Vogtlandkreis, ganz Deutschland…"
              className="w-full rounded-xl border border-stone-300 bg-white py-3 pl-10 pr-3 text-stone-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          {/* Thema */}
          <p className="mb-2 text-sm font-semibold text-stone-700">Thema</p>
          <div className="mb-5 flex flex-wrap gap-2">
            {THEMEN.map((t) => (
              <button
                key={t.id}
                onClick={() => setThema(t.id)}
                className={
                  "rounded-full border px-3 py-1.5 text-sm transition " +
                  (thema === t.id
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-stone-300 bg-white text-stone-700 hover:border-teal-500")
                }
              >
                <span className="mr-1">{t.emoji}</span>
                {t.label}
              </button>
            ))}
          </div>

          {/* Kanal */}
          <p className="mb-2 text-sm font-semibold text-stone-700">Kanal & Ton</p>
          <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {KANAELE.map((k) => (
              <button
                key={k.id}
                onClick={() => setKanal(k.id)}
                className={
                  "rounded-xl border px-3 py-2.5 text-left transition " +
                  (kanal === k.id
                    ? "border-teal-700 bg-teal-50 ring-2 ring-teal-600/20"
                    : "border-stone-300 bg-white hover:border-teal-500")
                }
              >
                <span className="block text-sm font-semibold text-stone-800">
                  {k.label}
                </span>
                <span className="block text-xs text-stone-500">{k.hint}</span>
              </button>
            ))}
          </div>

          {/* Sharepic */}
          <label className="mb-5 flex cursor-pointer items-center gap-2 text-sm text-stone-700">
            <input
              type="checkbox"
              checked={mitSharepic}
              onChange={(e) => setMitSharepic(e.target.checked)}
              className="h-4 w-4 rounded border-stone-300 text-teal-700 focus:ring-teal-600"
            />
            <ImageIcon size={16} className="text-stone-500" />
            Sharepic-Prompt dazu erstellen
          </label>

          {/* Fehler */}
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              <AlertTriangle size={18} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Start */}
          <button
            onClick={starten}
            disabled={!kannStarten}
            className={
              "flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-semibold text-white transition " +
              (kannStarten
                ? "bg-teal-700 hover:bg-teal-800 active:scale-[0.99]"
                : "cursor-not-allowed bg-stone-300")
            }
          >
            {loading ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                Recherchiere & schreibe…
              </>
            ) : (
              <>
                <Search size={20} />
                Recherchieren & Entwurf erstellen
              </>
            )}
          </button>
        </section>

        {/* Ergebnis */}
        {ergebnis && (
          <section className="mt-6 space-y-5">
            {/* Fakten */}
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-stone-900">
                <Check size={20} className="text-teal-700" /> Geprüfte Fakten
              </h2>
              {ergebnis.facts.length === 0 ? (
                <p className="text-sm text-stone-600">
                  Hier wurde wenig Belastbares gefunden. Lieber ehrlich bleiben,
                  als etwas erfinden – probier ein anderes Thema oder eine größere
                  Region.
                </p>
              ) : (
                <ul className="space-y-4">
                  {ergebnis.facts.map((f, i) => (
                    <li
                      key={i}
                      className="rounded-xl border border-stone-100 bg-stone-50 p-4"
                    >
                      <p className="font-medium text-stone-900">{f.claim}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500">
                        {f.source && <span className="font-medium">{f.source}</span>}
                        {f.date && <span>· {f.date}</span>}
                        {f.url && (
                          <a
                            href={f.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-teal-700 underline decoration-teal-300 underline-offset-2 hover:text-teal-900"
                          >
                            Quelle <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                      {f.nuance && (
                        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                          <strong>Ehrlich dazu:</strong> {f.nuance}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-xs text-stone-400">
                Bitte jede Quelle vor dem Posten selbst kurz gegenprüfen.
              </p>
            </div>

            {/* Beitrags-Entwurf */}
            {ergebnis.post && (
              <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-stone-900">
                    Beitrags-Entwurf
                  </h2>
                  <CopyButton text={ergebnis.post} label="Beitrag kopieren" />
                </div>
                <div className="whitespace-pre-wrap rounded-xl bg-stone-50 p-4 text-stone-800">
                  {ergebnis.post}
                </div>
                <p className="mt-3 text-xs text-stone-400">
                  Ergänze die Platzhalter-Zeile mit eurem lokalen Bezug und einem
                  eigenen Foto – das macht den Beitrag echt.
                </p>
              </div>
            )}

            {/* Sharepic-Prompt */}
            {ergebnis.sharepic_prompt && (
              <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-lg font-bold text-stone-900">
                    <ImageIcon size={20} className="text-teal-700" /> Sharepic-Prompt
                  </h2>
                  <CopyButton
                    text={ergebnis.sharepic_prompt}
                    label="Prompt kopieren"
                  />
                </div>
                <div className="whitespace-pre-wrap rounded-xl bg-stone-50 p-4 text-sm text-stone-700">
                  {ergebnis.sharepic_prompt}
                </div>
                <p className="mt-3 text-xs text-stone-400">
                  Nutzbar in Bildgeneratoren. Keine realen Personen nachbilden.
                </p>
              </div>
            )}

            {/* Nochmal */}
            <button
              onClick={neuStarten}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-3 font-medium text-stone-700 transition hover:border-teal-500 hover:text-teal-800"
            >
              <RefreshCw size={18} /> Nochmal / anderes Thema
            </button>
          </section>
        )}

        {/* Fuß */}
        <footer className="mt-8 text-center text-xs text-stone-400">
          Ein Entwurfs-Werkzeug für die Zivilgesellschaft. Du prüfst, du entscheidest,
          du postest.
        </footer>
      </div>
    </div>
  );
}
