# Decyzje projektowe

## Uzgodnione

1. Nazwa: Bobo Spy.
2. Jedno dziecko i brak profili.
3. Dwoje opiekunów korzysta z tej samej osi czasu; nie zapisujemy autora.
4. PWA na Androidzie, sporadyczny dostęp z komputera.
5. D1 w Cloudflare jest źródłem prawdy; nie przechowujemy danych po stronie klienta ani nie zapewniamy trybu offline.
6. Nie ma logowania. Dostęp każdej osoby znającej URL jest akceptowany.
7. Główny widok eksponuje ostatnią porę aktywności i sumy dnia, z nawigacją kartami/swipem.
8. Doba jest liczona od północy.
9. Cele żywieniowe i minimum mleka odłożone do konsultacji z Product Ownerem.
10. Import z obrazów nie jest funkcją aplikacji; dane historyczne właściciele dodadzą SQL-em.
11. Woreczki są konkretnymi pozycjami; rozmrażanie jest całkowite.
12. Unikalnym kluczem woreczka jest data + ilość. Duplikat tej pary jest odrzucany.

## Świadome konsekwencje

- PWA i API są publiczne w granicach znajomości adresu. Brak kont nie ogranicza dostępu do odczytu ani zapisu.
- Synchronizacja jest natychmiastowa przez serwer; przy braku sieci odczyt i zapis nie działają.
- Para data/ilość zakłada brak dwóch takich samych woreczków w ten sam dzień. Schemat można zmienić później na UUID woreczka z unikalną nazwą wyświetlaną.
- Aplikacja nie przechowuje danych osobowych; opiekunowie powinni unikać wpisywania takich informacji w notatkach.
- Baza Cloudflare wymaga ręcznego utworzenia i podłączenia przed wdrożeniem.

## Otwarte rozszerzenia

- Minimalne rekomendowane dzienne mleko / cele po konsultacji z Product Ownerem.
- Ważność woreczków i powiadomienia.
- Widok tygodniowy.
- Ewentualna ochrona dostępu, jeżeli model publicznego URL przestanie być akceptowalny.
- Dodatkowe kategorie.

