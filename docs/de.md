# Flashforge

Verfolgen Sie Ihren Flashforge-3D-Drucker in Gladys: Status, Druckfortschritt, Düsen- und Betttemperatur sowie die geschätzte Restzeit. Alles bleibt in Ihrem Heimnetz: keine Cloud, kein Konto.

## Einrichtung

1. Geben Sie dem Drucker eine feste IP-Adresse (Router-Einstellungen) und notieren Sie sie.
2. Öffnen Sie die Integrationseinstellungen in Gladys und tragen Sie die **IP-Adresse des Druckers** ein (Standardport 8899).
3. Drücken Sie **Verbindung testen** und fügen Sie den Drucker dann im Suchbildschirm hinzu.

Der Drucker wird im gewählten Intervall gelesen (mindestens eine Minute). Geeignet für Drucker mit dem FlashPrint-Netzwerkprotokoll (Adventurer, Finder, Guider ...).

## Geräte

Ein Gerät pro Drucker: Status (bereit, druckt, pausiert, heizt, fertig, offline), Fortschritt (%), Düsentemperatur, Betttemperatur und Restzeit (Minuten, aus dem Druckfortschritt geschätzt).

## Szenen und Dashboards

- Auslöser: **Druck gestartet**, **Druck beendet** (Variable: Dateiname) und **Drucker nicht erreichbar**.
- Aktion: **Drucker jetzt auslesen**, mit Status, Fortschritt und Temperaturen als Ausgaben.
- Widget: **3D-Drucker**, mit Live-Kacheln und einer Aktualisieren-Schaltfläche.
