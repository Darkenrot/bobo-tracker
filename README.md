# Bobo Spy

Instalowalna aplikacja PWA do śledzenia aktywności dziecka. Interfejs i API działają w Cloudflare Worker, a wspólne dane są przechowywane w Cloudflare D1.

## Dokumentacja

- [Specyfikacja produktu](docs/specyfikacja-produktu.md)
- [Model danych i API](docs/model-danych.md)
- [Makiety i przepływy UI](docs/ui.md)
- [Decyzje i zakres](docs/decyzje.md)

## Uruchomienie lokalne

Wymagany Node.js oraz npm. Po sklonowaniu repozytorium:

```bash
npm install
npm run db:migrate:local
npm run dev
```

Wrangler uruchomi aplikację pod lokalnym adresem i utworzy lokalną bazę D1. Wpisy demonstracyjne nie są dodawane automatycznie.

## Baza lokalna

Schemat znajduje się w `db/schema.sql`, a migracje w `migrations/`. Lokalne migracje można zastosować poleceniem:

```bash
npm run db:migrate:local
```

## Podłączenie Cloudflare D1

1. Utwórz bazę D1 w swoim koncie Cloudflare.
2. Zastąp przykładowy `database_id` z `wrangler.jsonc` identyfikatorem swojej bazy.
3. Zastosuj migracje do bazy zdalnej:

```bash
npm run db:migrate:remote
```

4. Wdróż aplikację dopiero wtedy, gdy będziesz gotowy:

```bash
npm run deploy
```

Wdrożenie i utworzenie zasobów w Cloudflare nie są częścią tej zmiany.

## Dostęp i prywatność

API nie wymaga logowania. Każda osoba znająca adres aplikacji może odczytywać, dodawać, edytować i usuwać dane. Nie zapisujemy ich w przeglądarce ani w pamięci offline; aplikacja wymaga połączenia z internetem. Nie umieszczaj w niej danych osobowych.

## Windows: błąd certyfikatu Wrangler

Jeśli Wrangler zgłasza `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, użyj zaufanych certyfikatów systemowych w bieżącym oknie PowerShell, a następnie ponów polecenie:

```powershell
$env:NODE_OPTIONS = "--use-system-ca"
npm run db:migrate:remote
npm run deploy
```

Nie wyłączaj weryfikacji TLS. Ta opcja wymaga wersji Node.js obsługującej `--use-system-ca`.
