# Makiety i przepływy UI

Układy są szkicami hierarchii i zachowania, nie projektem graficznym. Interfejs stawia na karty, duże wartości, pigułki i gest przesunięcia; nie używa klasycznej tabeli jako głównego widoku.

## Dzień

```text
┌─────────────────────────────────────┐
│ Bobo Spy                 Dziś  ‹ ›  │
│ Środa, 3 grudnia                    │
├─────────────────────────────────────┤
│  OSTATNIE                           │
│  ┌───────────────────────────────┐  │
│  │ 🍼 JEDZENIE                   │  │
│  │ 14:10 · 90 ml                 │  │
│  │ Dzisiaj 540 ml          ● ○ ○ ○│  │
│  └───────────────────────────────┘  │
│          ← przesuń karty →          │
├─────────────────────────────────────┤
│  Sen       12:20 · 45 min   5h 20m  │
│  Pielucha  13:35 · siku       6 dziś│
│  Odciąganie 11:00 · 60 ml   180 dziś│
│                                     │
│       [ + Dodaj aktywność ]         │
├─────────────────────────────────────┤
│  Dzień         Historia        Zapas │
└─────────────────────────────────────┘
```

Na małych ekranach aktywności można przejrzeć suwając poziomo po kartach. Podstawowe ostatnie wpisy pozostają też w krótkiej liście, aby najważniejsze godziny były widoczne jednocześnie. Przyciski daty pozwalają przejść między dniami. Brak danych pokazuje stan pusty z krótką zachętą do dodania pierwszego wpisu.

## Szybkie dodanie

```text
┌──────────────────────────────┐
│ Dodaj aktywność          ✕   │
├──────────────────────────────┤
│ [🍼 Jedzenie] [😴 Sen]       │
│ [🧷 Pielucha] [🤱 Odciąganie]│
│ [🧊 Zamroź]   [🫧 Brzuszek]  │
└──────────────────────────────┘
```

Karty kategorii otwierają formularz. Rozmrożenie jest dostępne z widoku zapasu, bo wymaga wskazania konkretnego woreczka.

## Formularze

```text
Jedzenie                 Sen
Godzina [teraz]          Początek [teraz]
Ilość mleka [ 90 ] ml    Koniec [godzina]
Notatka [opcjonalna]     Czas [wyliczony]
[Zapisz]                 Notatka [opcjonalna]
                         [Zapisz]

Odciąganie               Brzuszek
Godzina [teraz]          Początek [teraz]
Strona [Lewa|Prawa|Obie] Długość [ 5 ] min
Lewa [ml] Prawa [ml]*    Notatka [opcjonalna]
Notatka [opcjonalna]     [Zapisz]
[Zapisz]
* pola zależne od wyboru

Pielucha                 Zamrożenie
Godzina [teraz]          Data [dzisiaj]
Typ [Siku|Kupa|Mix]      Ilość woreczka [ml]
Notatka [opcjonalna]     Notatka [opcjonalna]
[Zapisz]                 [Zamroź]
```

Pole ilości ma klawiaturę numeryczną i czytelną jednostkę. Wpis czasu można zmienić przed zapisem. Formularze pokazują błędy przy konkretnym polu, a zapis po sukcesie wraca do dnia.

## Historia

```text
┌──────────────────────────────┐
│ Historia        3 grudnia  ‹ ›│
│ [Wszystko ▾]                 │
├──────────────────────────────┤
│ 14:10  Jedzenie     90 ml  ⋯ │
│ 13:35  Pielucha     Siku   ⋯ │
│ 12:20  Sen          45 min ⋯ │
│ 11:40  Brzuszek      8 min ⋯ │
└──────────────────────────────┘
```

Wpis można otworzyć, edytować albo usunąć z potwierdzeniem. Historia obsługuje filtr kategorii i wybór dnia. W przyszłości można dodać tygodniowy przegląd.

## Zapas

```text
┌──────────────────────────────┐
│ Zapas mleka                  │
│ 680 ml · 6 woreczków         │
│                              │
│ [ Zamroź woreczek ]          │
│                              │
│ 120 ml · 5 listopada         │
│  90 ml · 8 listopada         │
│ 150 ml · 9 listopada         │
│                              │
│ Wybierz woreczek → [Rozmroź] │
└──────────────────────────────┘
```

Po rozmrożeniu woreczek opuszcza listę aktualnego zapasu, ale pozostaje w historii. Informacja o ważności i terminach zostanie dodana później.

## Dostępność i interakcje

- Minimum 44 px dla dotykowych celów; obsługa klawiatury i widoczny fokus.
- Gesty są skrótem; każda istotna akcja ma przycisk/etykietę.
- Użytkownik może używać aplikacji przy powiększeniu i czytniku ekranu.
- Uwzględniamy `prefers-reduced-motion` i odpowiedni kontrast.
- Dane API nie są umieszczane w cache service workera. PWA cache'uje wyłącznie statyczny interfejs; przy braku internetu pokaże komunikat o wymaganym połączeniu.

