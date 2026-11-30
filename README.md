# Law & Tax II – Anki Decks

Drei getrennte Anki-Decks aus den ChatGPT-Lernsessions (österreichisches Steuerrecht, CIT/PIT/VAT).

| Deck | Karten | Inhalt |
|---|---|---|
| `Law_Tax_II_01_Original_Mock_Exams.apkg` | 99 | Original-Mock-Klausurfragen mit Lösungen |
| `Law_Tax_II_02_Personal_Weaknesses.apkg` | 63 | Eigene Schwachstellen / Nachlernkarten |
| `Law_Tax_II_03_Extra_Knowledge.apkg` | 125 | Zusatzwissen aus den Vorlesungen (CIT, VAT, Insolvenz, Fristen) |

## Lern-App (Demo)

<https://babacrypto007-ui.github.io/anki-law-tax-ii/app/>

Alle 287 Karten als Quiz: Multiple Choice mit Prüfen-Feedback, Frage/Antwort zum Selbstbewerten,
Runden zu 20 Karten, Filter pro Deck, Filter nach Typ (Multiple Choice / Rechenbeispiele /
Frage-Antwort) und „Falsch üben".

**Anki-Planung:** nach jeder Antwort Nochmal / Schwer / Gut / Leicht mit sichtbarem Intervall.
Falsch beantwortete Karten kommen in 1 Minute (bzw. 10 Minuten beim zweiten Fehler) wieder und
tauchen in derselben Runde noch einmal auf. Rechenkarten verlangen Zahleneingabe (±2 % Toleranz,
`1.000`, `1k`, `1000€` werden akzeptiert).

## Mock Exams getrennt (v2)

Deck 01 ist zusätzlich aufgeteilt – 76 Karten mit Optionen, 23 mit Rechenslösung:

| Datei | Karten |
|---|---|
| `Law_Tax_II_01a_Mock_Exams_MC.apkg` | 76 Multiple Choice |
| `Law_Tax_II_01b_Mock_Exams_Calc.apkg` | 23 Rechenbeispiele |

Die Dateien aus v1 (99 + 63 + 125) bleiben unverändert und sind weiter gültig.

**Fortschritt ohne Login:** liegt im `localStorage` des jeweiligen Browsers. Jede Person hat
automatisch ihren eigenen Stand, nichts wird geteilt oder hochgeladen. Übertragung zwischen
Geräten über den Export-/Import-Code im Fortschritts-Sheet. Zurücksetzen löscht lokal.

Installierbar als Web-App (Manifest + Service Worker, nach dem ersten Laden offlinefähig).
Kartendesigns-Vorschau: <https://babacrypto007-ui.github.io/anki-law-tax-ii/>

## Import am Handy (AnkiDroid)

1. Datei antippen → „Herunterladen" (Download-Ordner).
2. AnkiDroid öffnen → ⋮ → **Importieren** → Datei wählen. Alternativ die `.apkg` im Dateimanager antippen.
3. Deck erscheint auf dem Startbildschirm.

## Sync zwischen Handy und PC

AnkiDroid → Einstellungen → Synchronisation → AnkiWeb-Konto anlegen/anmelden.
Anki Desktop mit demselben Konto verbinden, dann sind beide Geräte identisch.

## Hinweise

- Alle Pakete sind unabhängig; Reihenfolge des Imports egal.
- Erneuter Import hängt keine Duplikate an (Anki erkennt identische Notizen).
- Tags: `mock CIT …`, `mock PIT …` etc. – zum Filtern nach Thema.

## Quelle

`Law_Tax_II_Anki_Import.txt` (Tab-getrennt, Notiztyp „Basic", Deck-Spalte).
