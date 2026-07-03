# Positiv-Radar Deutschland

Eine in sich geschlossene React-Webapp (Claude-Artifact), die aus überprüfbaren
Fakten fertige, **positive und ehrliche** Social-Media-Beiträge für einen frei
wählbaren Ort in Deutschland erzeugt.

Gedacht für Vereine, Initiativen und Ehrenamtliche, die den typischen
„alles zerfällt / Zuwanderung bringt nur Probleme"-Erzählungen ein faires,
faktenbasiertes Bild entgegensetzen wollen.

## Was sie tut

1. Ort/Region eingeben (Freitext, z. B. „Leipzig", „Vogtlandkreis", „ganz Deutschland").
2. Thema wählen (Zusammenhalt & Ehrenamt, Integration & Arbeitsmarkt, lokale
   Wirtschaft, Demokratie & Beteiligung, Umwelt & Nachbarschaft, Sicherheit im
   Faktencheck – oder „Überrasch mich").
3. Kanal/Ton wählen (Facebook / Instagram / X) und optional einen Sharepic-Prompt.
4. „Recherchieren & Entwurf erstellen" – die App recherchiert per Web-Suche und
   liefert:
   - **Geprüfte Fakten** mit Quelle, Datum, Link und (falls vorhanden) einer
     ehrlichen Nuance,
   - einen **kopierbaren Beitrags-Entwurf** mit Platzhalter für lokalen Anker + Foto,
   - optional einen **Sharepic-Prompt**.

## Leitplanken (fest eingebaut)

- Nur Fakten mit benennbarer Quelle + Datum + Link. Keine erfundenen Zahlen,
  Zitate oder Quellen.
- Nuancen werden ehrlich mitgenannt – ehrlich statt Stimmungsmache.
- Einladender Ton statt keilen.
- **Veröffentlicht nichts automatisch** – es sind Entwürfe, die der Mensch prüft,
  bearbeitet und selbst postet.
- Dauerhaft sichtbarer Hinweis: Quellen selbst gegenprüfen, lokalen Bezug + eigenes
  Foto ergänzen.

## Nutzung

`PositivRadar.jsx` ist eine einzige React-Datei mit Default-Export und ohne
erforderliche Props. Sie ist für die Claude-Artifact-Umgebung gebaut und nutzt die
dort verfügbare Anthropic-Messages-API (`fetch` auf
`https://api.anthropic.com/v1/messages`, ohne API-Key, mit aktiviertem
`web_search`-Tool). Den Inhalt in ein Claude-Artifact einfügen und ausführen.

Technik: nur React-Hooks (kein localStorage/sessionStorage), kein `<form>`-Tag,
Tailwind-Core-Klassen, `lucide-react` für Icons, saubere Lade- und Fehlerzustände.
