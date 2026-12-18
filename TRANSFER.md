# Wersja ograniczająca transfer
- Aktualizacje okresowe co 1 sekundę zamiast 400 ms. Polecenia nadal wysyłają aktualizację natychmiast.
- Kompresja WebSocket od 256 bajtów zamiast 1024 (jeśli klient negocjuje rozszerzenie).
- Zapis okresowy Firebase co 30 sekund zamiast 15. Zapis EWID i wyjścia pozostaje bez zmian. Awaria może utracić do około 30 sekund niezapisanych zmian.
- Render pozostaje w konfiguracji; wyczerpany limit nie jest resetowany przez wdrożenie.
- Przy migracji ustaw nowy adres HTTPS w firebase-config.js i przenieś ustawienia środowiska oraz sekret Firebase bez publikowania go w GitHub. Instrukcja START.md, sekcja 4.
- Sprawdzono składnię JavaScript, nie wykonano testu połączenia ani pomiaru transferu.
