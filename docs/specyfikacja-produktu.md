# Specyfikacja produktu — Bobo Spy

## Cel

Bobo Spy pomaga dwojgu opiekunom szybko sprawdzić, kiedy ostatnio wystąpiła ważna aktywność dziecka oraz jakie są sumy z bieżącego dnia. Produkt jest przeznaczony przede wszystkim na telefon z Androidem jako instalowalna PWA; od czasu do czasu będzie używany także na komputerze.

## Użytkownicy i dostęp

- Jedno dziecko, bez profili i bez przechowywania danych osobowych.
- Dwóch opiekunów korzysta z tych samych danych z różnych urządzeń.
- Dane są przechowywane w Cloudflare D1 i pobierane online. Brak trybu offline, lokalnej kopii danych, eksportu z interfejsu i kont użytkowników.
- Każdy, kto zna adres aplikacji, może używać API i zarządzać danymi. Samo zainstalowanie PWA nie jest mechanizmem kontroli dostępu.
- Autor wpisu nie jest zapisywany.

## Główne zasady UX

1. Na pierwszym planie są ostatnie wpisy i ich godziny, a obok nich sumy dzienne.
2. Główna nawigacja między kategoriami wykorzystuje przesuwane karty.
3. Widoczne przyciski i pola formularza pozostają dostępne jako alternatywa dla gestów.
4. Szybkie dodanie aktywności ma domyślnie bieżący czas; opiekun może go zmienić.
5. Dzień raportowy trwa od północy do północy w strefie Europe/Warsaw.
6. Edycja wpisu nie tworzy nowej aktywności. Usunięcie powinno wymagać potwierdzenia.
7. Interfejs jest responsywny, czytelny, dotykowy i nie opiera się na klasycznych tabelach.

## Kategorie i pola

| Kategoria | Wymagane dane | Podsumowanie dnia |
|---|---|---|
| Jedzenie | czas podania, ilość mleka w ml | łączna ilość ml; ostatnia godzina i ostatnia porcja |
| Sen | początek i koniec sesji | łączny czas snu; ostatnia sesja |
| Pielucha | czas, siku/kupa/mix | liczba zmian; ostatni typ i godzina |
| Odciąganie | czas; lewa/prawa/obie; osobna ilość ml dla wybranej strony | suma ml osobno dla stron i łącznie; ostatnia godzina |
| Zamrożenie | ręcznie wybrana data, ilość ml woreczka | ilość dodana dziś; aktualny zapas |
| Rozmrożenie | data; wskazany woreczek | liczba/ilość rozmrożona dziś |
| Brzuszek | początek sesji, długość | suma czasu; ostatnia sesja |

Każda kategoria ma opcjonalną notatkę. Karmienie oznacza butelkę o znanej ilości. Każde odciąganie jest jednym wpisem. Przy opcji „obie” wpis zawiera dwie osobne wartości. Brzuszek można zapisywać jako wiele krótkich sesji; wystarczy początek i długość. Sen jest zapisywany osobnymi sesjami, również dla krótkich drzemek i przerw nocnych.

## Zapas mleka

- Każde zamrożenie tworzy konkretny woreczek z datą i ilością.
- Każdy woreczek można rozmrozić tylko w całości.
- Rozmrożenie zapisuje datę; dokładna godzina nie jest wymagana.
- Woreczek z rozmrożeniem nie wchodzi do aktualnego zapasu.
- Identyfikator biznesowy woreczka to para data zamrożenia + ilość w ml. Baza wymusza unikalność tej pary; przy powtórzeniu tej samej ilości w tym samym dniu trzeba wybrać inną ilość albo zmienić przyszły model identyfikacji.
- Daty ważności i przypomnienia są poza zakresem pierwszej wersji.

## Podsumowania

Ekran dnia pokazuje przede wszystkim:

- ostatnie karmienie i sumę ml dziś;
- ostatni sen i łączny czas snu dziś;
- ostatnią pieluchę i liczbę zmian dziś;
- ostatnie odciąganie i sumy ml dziś;
- skróty do pozostałych aktywności;
- datę z możliwością przejścia do historii.

Podsumowanie tygodniowe może być dodane po podstawowym dziennym widoku. Dzień zaczyna się o północy, a przy wyświetlaniu używana jest strefa Europe/Warsaw.

## Poza zakresem pierwszej wersji

- zalecana minimalna ilość mleka, cele żywieniowe i powiadomienia z nimi związane;
- daty ważności woreczków i alerty o zbliżającym się terminie;
- import zrzutów ekranu jako funkcja aplikacji;
- konta, role opiekunów i zapis autora aktywności;
- praca offline, synchronizacja kolejki lokalnej i eksport przez UI;
- wiele dzieci;
- dodatkowe kategorie.

Historyczne dane zostaną przygotowane przez właścicieli projektu i dodane bezpośrednio do D1 przez SQL.

## Kryteria gotowości pierwszej wersji

- Opiekun może dodać, poprawić i usunąć każdą obsługiwaną aktywność.
- Ekran dnia pokazuje ostatnią porę oraz sumy dzienne dla głównych kategorii.
- Woreczek można dodać i rozmrozić jako całość, a zapas jest wyliczany z aktywnych woreczków.
- Wpisy są wspólne dla urządzeń dzięki odczytowi/zapisowi w D1.
- Interfejs można zainstalować jako PWA i używać responsywnie na telefonie oraz komputerze.
- Brak danych aplikacji w localStorage, IndexedDB i cache API.
