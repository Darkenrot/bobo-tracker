# Model danych i API

## Zasady modelu

Model przechowuje aktywności we wspólnej tabeli `activities` oraz szczegóły w tabelach kategorii. Stały identyfikator aktywności ułatwia edycję i wprowadzenie kolejnych kategorii. Czas wydarzenia jest w UTC; klient ustala strefę Europe/Warsaw do prezentacji i raportu dobowego. Daty woreczków są kalendarzowe i nie mają godziny.

Wszystkie wartości objętości są całkowitymi mililitrami. Czas trwania to całkowite minuty. Aktywności czasu (sen i brzuszek) są osobnymi sesjami.

## Tabele

### `activities`

- `id TEXT PRIMARY KEY`: UUID.
- `kind TEXT`: `feeding`, `sleep`, `diaper`, `pumping`, `freezing`, `thawing`, `tummy_time`.
- `occurred_at TEXT`: początek/czas wpisu w ISO 8601 UTC.
- `ended_at TEXT NULL`: koniec snu; w pozostałych przypadkach NULL.
- `note TEXT NULL`.
- `created_at`, `updated_at TEXT`: znaczniki UTC.

### Szczegóły kategorii

- `feeding_details(activity_id, amount_ml)`.
- `sleep_details(activity_id)`: przedział jest na bazowej aktywności.
- `diaper_details(activity_id, diaper_type)`.
- `pumping_details(activity_id, side, left_ml, right_ml)`: `side` to `left`, `right` lub `both`; ilości stron nieużywanych są NULL.
- `freezer_bags(frozen_on, amount_ml, frozen_activity_id, thawed_on NULL, thaw_activity_id NULL)`: para `(frozen_on, amount_ml)` jest kluczem głównym; woreczek rozmrażany najwyżej raz i połączony z aktywnością zamrożenia.
- `thaw_details(activity_id, frozen_on, amount_ml)`: wskazuje dokładny woreczek.
- `tummy_time_details(activity_id, duration_minutes)`.

Relacje szczegółów do `activities` używają klucza obcego z `ON DELETE CASCADE`. Kasowanie woreczka jest blokowane, gdy ma już wpis rozmrożenia; najpierw trzeba skasować/edytować ten wpis. Usunięcie wpisu zamrożenia można wykonać tylko, gdy woreczek nie został rozmrożony.

### Klucz woreczka

Ustalony klucz biznesowy to `(frozen_on, amount_ml)`. Oznacza to, że dwa woreczki o identycznej ilości zamrożone tego samego dnia nie mogą zostać rozróżnione. Pierwsza wersja jawnie zgłasza taki konflikt i nie zapisuje duplikatu. Jeżeli ten przypadek zacznie występować, schemat należy rozszerzyć o UUID woreczka, zachowując datę i ilość jako widoczne dane.

## API

Wszystkie odpowiedzi dynamiczne są JSON z `Cache-Control: no-store`. API nie wymaga logowania i nie jest chronione przed osobami znającymi URL.

- `GET /api/summary?date=YYYY-MM-DD`: ostatnie aktywności, dzienne sumy oraz zapas.
- `GET /api/activities?from=ISO&to=ISO&kind=...`: lista wpisów i szczegóły.
- `POST /api/activities`: dodanie aktywności; body zawiera `kind`, czasy, `note` oraz właściwy `details`.
- `PUT /api/activities/:id`: walidowana aktualizacja wpisu.
- `DELETE /api/activities/:id`: usunięcie wpisu.
- `GET /api/freezer`: aktywne woreczki i historia rozmrożeń.

Przykłady danych szczegółowych:

```json
{"kind":"feeding","occurredAt":"2026-12-03T13:10:00+01:00","details":{"amountMl":90}}
{"kind":"sleep","occurredAt":"2026-12-03T12:10:00+01:00","endedAt":"2026-12-03T12:55:00+01:00"}
{"kind":"pumping","occurredAt":"2026-12-03T10:00:00+01:00","details":{"side":"both","leftMl":60,"rightMl":45}}
{"kind":"freezing","occurredAt":"2026-12-03T10:00:00+01:00","details":{"frozenOn":"2026-12-03","amountMl":105}}
```

API waliduje pola, zakresy czasu, liczby dodatnie, zgodność kategorii/szczegółów i unikalność woreczka. Błędy mają JSON z kodem i czytelnym komunikatem. Zapis jest transakcyjny: rekord aktywności i szczegół są dodawane/zmieniane razem.

## Migracje

`db/schema.sql` jest czytelnym kompletnym schematem referencyjnym. Numerowane pliki w `migrations/` służą Wranglerowi do nowych baz. Kolejne zmiany schematu należy dopisywać jako nowe migracje, bez resetowania danych.
