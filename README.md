# session-survey

A small survey page for lectures and ward rounds. The presenter shows a QR code. Students scan it and answer on their own phones.

This repository holds only the pages. The questions and the answers stay in a private Google Sheet and its script. They are not stored here.

## Pages

- `index.html`: the student page
- `host.html`: the presenter page (QR code, session code, live count)
- Add `?demo=1` to either address to see a sample with made-up questions

## What it does

- Each session has a 4-letter code. The code stops working when the presenter closes the session.
- The phone keeps every answer until the server confirms that it is saved. A page refresh or a lost connection does not lose answers.
- Timed parts have a countdown, and the page moves on when the time ends.

## Setup

1. Put the private script in a Google Sheet (Extensions, Apps Script) and run `setup`.
2. Deploy it as a web app: execute as you, access for anyone.
3. Put the web app address in `config.js`.

QR codes are drawn with [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, MIT licence.
