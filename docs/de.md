# Mijndomein Energie

Dynamische Strom- und Gaspreise Ihres Mijndomein-Energie-Vertrags in Gladys. Für Kunden in den Niederlanden.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Mijndomein Energie** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Es ist kein Konto nötig: Die Stundenpreise stammen vom öffentlichen Preisdienst EnergyZero (Cloud), auf dem die dynamischen Verträge von Mijndomein Energie beruhen. Es sind unverbindliche Marktpreise: Maßgeblich bleibt Ihre Rechnung.

- **Preise inklusive MwSt.**: mit MwSt. (BTW) wie auf Ihrer Rechnung oder reine Marktpreise.
- **Schwelle für günstigen Preis (€/kWh)**: Unter diesem Preis ist Strom günstig (Standard 0,10).
- **Aktualisierungsintervall (s)**: wie oft die Preise gelesen werden (Standard 900, mindestens 300).
- Schaltfläche **Preisdienst testen**: prüft die Verbindung und zeigt den aktuellen Preis.

## Verwendung

Fügen Sie im Tab Erkennung das Gerät **Mijndomein Energie** hinzu. Es hat sechs Sensoren (Euro, mit Verlauf): Strom jetzt, nächste Stunde, Durchschnitt / Minimum / Maximum des Tages (€/kWh) und Gas jetzt (€/m³). Die Preise für morgen erscheinen am Nachmittag.

## Szenen und Dashboards

**Auslöser**

- _Strompreis überschreitet die Schwelle_: feuert, wenn der Preis unter (wird günstig) oder über Ihre Schwelle geht. Filter nach Richtung. Variablen: `direction`, `price`, `threshold`.
- _Die Preise für morgen sind verfügbar_: feuert einmal täglich, sobald die Preise von morgen veröffentlicht sind. Variablen: `average`, `lowest`, `highest`.

**Aktionen**

- _Energiepreise aktualisieren_: liest die Preise sofort. Ausgaben: `electricity_price`, `average_price`, `gas_price`.
- _Günstigste Stunden finden_: findet die günstigste Folge aufeinanderfolgender Stunden (Dauer, Start innerhalb von N Stunden). Ausgaben: `found`, `start`, `starts_in_minutes`, `average_price`, `saving_vs_now`.

**Widget**: _Energiepreise_ zeigt den Stundenverlauf von heute und morgen, die Live-Preise (jetzt, nächste Stunde, Gas), die günstigste und teuerste Stunde und eine Schaltfläche zum Aktualisieren.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-mijndomein-energie/issues).
