# Aplikacja mapy nieba

Pierwsza wersja aplikacji internetowej uruchamianej lokalnie przez Flask.

## Uruchomienie w Spyderze

1. Otworz folder projektu w Spyderze.
2. Zainstaluj biblioteki:

```bash
pip install -r requirements.txt
```

3. Uruchom plik `app.py`.
4. Otworz w przegladarce adres:

```text
http://127.0.0.1:5000
```

## Co jest w tej wersji

- formularz szerokosci i dlugosci geograficznej,
- wybor daty i godziny,
- mapa Polski z klikaniem punktu obserwacji,
- okragla mapa nieba rysowana na canvas,
- lista przykladowych gwiazdozbiorow z podswietlaniem,
- eksport mapy nieba do PDF,
- obszar 3D z obracana kamera i oznaczeniami N, E, S, W.

Kolejny etap to podlaczenie rzeczywistych danych astronomicznych i dokladnych obliczen widocznosci.
