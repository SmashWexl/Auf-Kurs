# Auf Kurs

Eine Lern-App über Aktien und die Börse für Menschen ohne Vorwissen: 31 kurze Lektionen, Quizfragen, Prüfungen und ein erfundener Übungsmarkt.

## Aufs Handy holen

1. Die Adresse der App im Handy öffnen (iPhone: Safari, Android: Chrome).
2. iPhone: „Teilen“, dann „Zum Home-Bildschirm“. Android: Menü mit den drei Punkten, dann „App installieren“ oder „Zum Startbildschirm hinzufügen“.

Der Lernstand bleibt auf dem Gerät. Unter Einstellungen lässt er sich per Code auf ein anderes Gerät übertragen.

## Hinweise

Alle Firmen und Kurse im Übungsmarkt sind erfunden. Die App ist keine Anlageberatung.

Die Schriften Nunito Sans und Sansita stehen unter der SIL Open Font License, siehe `schriften/`.

## Etwas ändern

Die App im Hauptordner wird aus `quelle/` gebaut. Dort ändern, dann neu bauen und kopieren:

```bash
python3 quelle/handy/bauen.py /tmp/auf-kurs && cp -r /tmp/auf-kurs/. .
```

So bekommt auch der Offline-Speicher eine neue Versionsnummer, und die Handys laden den neuen Stand.
