# SWD-PSP Lublin • Uruchomienie

Pakiet zawiera interfejs GitHub Pages i serwer Node.js. Oba korzystają z tych samych plików symulacji. Zachowaj strukturę rozpakowanego folderu. Plik profiles.js pochodzi z oryginalnego ZIP-a.

## 1. Pierwszy test na komputerze

Do testu potrzebujesz Node.js 22 lub 24, JDK 21, internetu i dwóch oddzielnych sesji przeglądarki. Dane testowe znikną po zakończeniu emulatorów. Publiczny klucz Firebase i konto usługi nie są potrzebne.

1. Wypakuj ZIP. Otwórz terminal w katalogu z plikami index.html i firebase.json. W Windows możesz wpisać cmd w pasku lokalizacji Eksploratora i nacisnąć Enter.
2. Uruchom kolejno poniższe polecenia. Pierwsze pobranie może potrwać kilka minut.

```sh
npm ci --prefix server
node server/check.js
npx --yes firebase-tools@14.27.0 emulators:exec --project demo-swd --only auth,database "node server/demo.js"
```

3. Gdy zobaczysz SWD 8080, wejdź na [lokalną stronę logowania](http://127.0.0.1:8800/login.html). Użyj nicku Admin998 i losowego hasła z wiersza DEMO w terminalu.
4. W oknie prywatnym załóż drugie konto. W pierwszym oknie wybierz **Panel administratora → Zatwierdź**. Wejdź na tę samą zmianę z obu kont. Kliknij **Profil** w pasku z tempem, aby edytować dane lub opuścić zmianę.
5. Otwórz CPR, przyjmij formatkę i zapisz kartę. W drugim oknie sprawdź dysponowanie, radio i e-Remizę. Zatrzymaj test przez Ctrl+C.

Tryb lokalny korzysta z emulatorów Firebase i wbudowanych odpowiedzi oraz tras zastępczych. Zewnętrzne żądania serwera do usług AI i geokodowania są w tym trybie wyłączone. Przeglądarka pobiera biblioteki i mapę z internetu. Przy problemach z portami zamknij poprzedni test. Używaj adresu 127.0.0.1.

## 2. Konfiguracja projektu swd-psp-lublin

1. Wejdź do [konsoli projektu](https://console.firebase.google.com/project/swd-psp-lublin/overview). W Authentication → Sign-in method włącz Email/Password. W Authentication → Settings → Authorized domains dodaj domenę strony, np. vanisheeek.github.io.
2. W ustawieniach projektu, w sekcji aplikacji WWW, sprawdź publiczny apiKey. Konfiguracja WWW jest już wpisana w firebase-config.js. Jeśli aplikacja WWW jeszcze nie istnieje, dodaj ją w tym samym projekcie. Pozostałe wartości porównaj z konsolą.
3. Potwierdź adres Realtime Database w firebase-config.js i server/index.js. Serwer używa gałęzi simulatorV1 z kontami, rezerwacjami nicków i oddzielnymi zapisami trzech zmian. Dotychczasowa gałąź admins nie nadaje uprawnień w tej wersji.
4. Zrób kopię dotychczasowych reguł i danych. W Realtime Database → Rules wklej database.rules.json i opublikuj, jeśli baza służy wyłącznie temu symulatorowi. **Te reguły blokują bezpośredni odczyt i zapis klientów w całej bazie.** Gdy istnieją inne aplikacje, zachowaj ich reguły w odpowiednich gałęziach i upewnij się, że na poziomie głównym brak szerokich zezwoleń obejmujących simulatorV1. Serwer korzysta z Firebase Admin SDK.
5. Uruchamiaj usługę z tożsamością serwerową mającą uprawnienia do obsługi Authentication i Realtime Database w tym projekcie. Na hostingu Google użyj przypisanego konta usługi. Na innym hostingu możesz zamontować prywatny plik JSON konta usługi jako sekret i ustawić GOOGLE_APPLICATION_CREDENTIALS na jego pełną ścieżkę. **Nigdy nie zapisuj prywatnego JSON-a, haseł ani zawartości sekretów w repozytorium lub w plikach strony.**

Użytkownicy podają nick i hasło. Firebase Authentication używa technicznego identyfikatora w formie nick@nick.swd-psp.invalid. Nie wysyła na niego wiadomości. W nicku dozwolone są litery A–Z, cyfry i znak podkreślenia, od 3 do 24 znaków. Wielkość liter nie rozróżnia kont. Hasła nowych kont muszą mieć minimum 10 znaków. Skonfiguruj również politykę haseł w Firebase Authentication. Zatwierdzenie i role sprawdza serwer po weryfikacji tokenu Firebase. Klienci nie mają prawa zapisu ról.

## 3. Pierwszy administrator

W Authentication → Users sprawdź UID właściciela. Domyślna wartość z podanego wpisu to h5ervM40d5cMC4TQVPSBhe6RBB93. Jeśli właściwy UID jest inny, ustaw ADMIN_UID w środowisku serwera i podczas konfiguracji konta. Przed otwarciem rejestracji przygotuj konto administratora.

W zaufanym terminalu z dostępem do tego samego projektu i po zainstalowaniu zależności wykonaj raz poniższe polecenie.

```sh
node server/admin-account.js
```

Narzędzie pokazuje UID. Jeśli konto nie istnieje, po wpisaniu TAK utworzy je i pokaże wygenerowane hasło. Jeśli istnieje konto hasłowe z innym adresem, narzędzie po potwierdzeniu **zmieni jego adres logowania w Firebase Authentication** na admin998@nick.swd-psp.invalid i zachowa hasło. Zmiana dotyczy całego projektu. Jeśli to konto jest potrzebne także w innej aplikacji, zrezygnuj i użyj odrębnego, wolnego UID dla administratora symulatora. Nie potwierdzaj zmiany na cudzym koncie. Loguj się na stronie nickiem Admin998.

Panel pozwala zatwierdzić, odrzucić, zablokować lub odblokować konto, nadać i odebrać administratora, zresetować hasło albo pojedynczą zmianę. Przy resecie hasła serwer generuje nowe hasło, unieważnia tokeny odświeżania i rozłącza gracza. Przekaż hasło prywatnie. Gracz może je od razu zmienić w widoku wyboru zmiany. Admin998 nie podlega edycji z panelu. Lista online obejmuje aktywne połączenia, także w poczekalni.

## 4. Hosting multiplayera i GitHub Pages

1. Na hostingu z obsługą Node.js i WebSocket umieść cały katalog projektu. Ustaw **jedną stale działającą instancję** bez skalowania do zera. Każda zmiana ma własny silnik w pamięci tego procesu. Kilka kopii procesu utworzy niezależne symulacje.
2. W katalogu głównym ustaw polecenie instalacji `npm ci --prefix server` i polecenie startowe `node server/index.js`. Port pochodzi ze zmiennej PORT, domyślnie 8080. Skonfiguruj HTTPS i przekazywanie WebSocket dla ścieżki /socket.io/.
3. Ustaw ORIGIN na dokładny adres źródłowy strony, np. `https://vanisheeek.github.io`, bez końcowego ukośnika i nazwy repozytorium. Ustaw także dane dostępowe z punktu 2. Na produkcji pozostaw zmienne FIREBASE_AUTH_EMULATOR_HOST, FIREBASE_DATABASE_EMULATOR_HOST i SWD_OFFLINE nieustawione.
4. Adres Rendera jest już wpisany w firebase-config.js. Zmień go tylko przy zmianie serwera. Po otwarciu adresu usługi powinien pojawić się napis SWD Lublin.
5. W repozytorium [SWD-PSP-Symulator-Lublin](https://github.com/Vanisheeek/SWD-PSP-Symulator-Lublin) zachowaj index.html w katalogu głównym. Dodaj pliki z paczki, bez katalogu node_modules, logów i sekretów. W Settings → Pages wybierz main i / (root). Na GitHub Pages działa interfejs. Kod z server/ uruchamia się na hostingu z punktu 1.
6. Sprawdź logowanie na opublikowanej stronie. Przy błędzie połączenia porównaj ORIGIN z originem przeglądarki i sprawdź logi usługi, certyfikat HTTPS, WebSocket oraz konfigurację Firebase. Zezwól przeglądarce na dźwięk.

## 5. Zapis i ograniczenia

- Początek służby to 08:15:00. Przy 1× godzina gry trwa 5 minut rzeczywistych, zgodnie z ostatnią decyzją. Obaj dyspozytorzy mają te same funkcje operacyjne.
- Serwer wysyła zmiany stanu co około 400 ms oraz po poleceniach. Automatyczny zapis do bazy odbywa się co 15 sekund i po wyjściu ostatniego gracza. Zegar pustej zmiany jest wstrzymany. Nagłe przerwanie procesu może cofnąć ostatnie niezapisane sekundy. Rozpoczęte odpowiedzi AI i oczekujące wywołania radiowe nie są odtwarzane po restarcie procesu.
- Zapisana karta jest wspólna. Niezapisany formularz pozostaje lokalny. Jeżeli inny gracz zapisał kartę wcześniej, otwórz ją ponownie. Import zapisu i reset całej zmiany są zastrzeżone dla administratora.
- Zachowano bazowe wagi lokalizacji 70/30 i kolejkę opisów 75/25. Scenariusze specjalne, pogoda i dostępność pasujących opisów wpływają na wynik krótkich serii.
- Symulator korzysta z zewnętrznych usług mapowych, tras i AI. Wpisuj wyłącznie fikcyjne dane, również w profilu i korespondencji. Nie używaj symulatora do rzeczywistych zgłoszeń.

## 6. Zakres weryfikacji

Przetestowano lokalnie Firebase Authentication i Realtime Database na emulatorach, dwie odrębne sesje Chromium dyspozytorów i trzecią sesję administratora. Testy objęły rejestrację, zatwierdzenie, zapis profilu, limit miejsc, odrzucenie resetu bez uprawnień, wspólne CPR, edycję i konflikt karty, dysponowanie, radio, tempo, porę roku, e-Remizę, wyjście, ponowne dołączenie, reset, blokadę konta, administracyjne wygenerowanie hasła i odtworzenie sesji. Polecenie node server/check.js dodatkowo sprawdza zegar, adresatów, przedziały czasowe, podwójne dysponowanie, oba alarmowania, edycję bez ponawiania dźwięku i odczyt zapisu.

Nie wykonywano wdrożenia do rzeczywistej bazy, na publiczny serwer ani na GitHub Pages. Testy lokalne nie obejmują odpowiedzi zewnętrznych dostawców AI, map i tras.

Dokumentacja Firebase — [konta użytkowników](https://firebase.google.com/docs/auth/admin/manage-users), [weryfikacja tokenów](https://firebase.google.com/docs/auth/admin/verify-id-tokens), [Admin SDK](https://firebase.google.com/docs/admin/setup).

## EWID i zgłoszenia

Wybierz kartę na liście i otwórz Ewid w górnym menu. Podczas działań możesz zapisać meldunek częściowy. Po zakończeniu uzupełnij opis, odznacz „Meldunek częściowy” i wybierz „Prześlij końcowy”. Puste pole kwoty oznacza brak wyceny. Zero oznacza potwierdzoną zerową wartość.

Pierwsze przypomnienie pojawia się po 10 minutach gry, kolejne co 15 minut gry. Kliknięcie czerwonego komunikatu otwiera meldunek. Po siedmiu dniach rzeczywistych od zakończenia zdarzenia administrator może zdjąć blokadę edycji. Dla wcześniejszych zapisów bez daty zakończenia czas liczy się od pierwszego uruchomienia zmiany w tej wersji. Meldunki pozostają wewnątrz gry.

W radiu zdarzenia możesz zapytać np. „Jakie straty i uratowane mienie?”, „Jaka przypuszczalna przyczyna?” lub „Jakie macie zapotrzebowanie?”. Brakujące dane nie są wyceniane automatycznie.

Generator wymaga potwierdzenia położenia adresu. Jeżeli nie znajdzie dokładnego punktu ani innego potwierdzonego adresu w miejscowości, pominie zgłoszenie. Test lokalny serwera uruchom poleceniem node server/check.js po instalacji zależności.
