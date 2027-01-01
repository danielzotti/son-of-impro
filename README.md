# Son of Impro

Un'esperienza interattiva ispirata a Magritte: clicca sul quadro per scoprire un improvvisatore nascosto dietro la mela. Dopo ogni rivelazione puoi riprovare.

## Avvio

Il sito è statico e non richiede dipendenze o una fase di compilazione. Apri `index.html` nel browser oppure avvia un server locale dalla cartella del progetto:

```sh
python3 -m http.server 8000
```

Visita `http://localhost:8000/`.

## Pagina QR da stampare

Apri `qr.html` (oppure `http://localhost:8000/qr.html` con il server locale) e stampala in formato A4 verticale, al 100% e senza intestazioni o piè di pagina del browser. Il QR code rimanda a <https://qr.zotti.dev/s/XYwZffncXrGRXnFXlKdspJEI5Zv>. Immagine della mela e QR sono salvati localmente nella cartella `img/`.

Per ottenere sei copie più piccole sullo stesso foglio A4, apri `qr2.html` e usa le stesse impostazioni di stampa. Le linee tratteggiate indicano dove tagliare.
