# Inkling

A small first-person game about how large language models write, for players who have never
studied them. You are the new night scribe at a writing-house whose Press writes one word at a
time, like a language model. Tonight the Press has stopped mid-sentence. Each room fixes one part
of it, and each room is a puzzle you solve by understanding that part.

![The Press Hall: the Page on the wall, the Press below it, plaques either side](docs/media/hall.jpg)

**Status: first build (local prototype).** The Press Hall and two rooms:

- **Room 1, the Cutting Room (tokens).** The stalled text lies on a bench as loose letter blocks:
  46 pieces. Aim at the gap between two blocks and glue them. A glue joins that pair everywhere it
  appears. With 6 glues, get the bench down to 22 pieces, which is what the standard method
  (always glue the commonest pair) reaches. That method is how real tokenizers are built.

  ![Aiming at a gap on the bench: the pair is outlined and the prompt says how often it appears](docs/media/cutting-room.jpg)

- **Room 2, the Wager Room (next-word probabilities).** A board shows a sentence from the Press's
  reading, cut off before a word. Spread ten chips over four words that might come next, then
  reveal. Your score is your *surprise* in bits, the number training pushes down. Grey posts show
  how the model bet.

  ![After a reveal: the real word glows, the board shows your surprise and the model's](docs/media/wager-room.jpg)

- **The Press runs.** With both rooms fixed, the Press writes new sentences onto the Page, one
  token at a time. Every word comes from a real language model inside the game: a word trigram
  counter trained on sixty short sentences written for Inkling.

  ![The Page, being written word by word](docs/media/press-running.jpg)

Phones work: there's a stick to walk, you drag to look, and a Use button.

![Phone: the Cutting Room with the stick and Use button](docs/media/phone-cutting-room.jpg)

**Next rooms (not built):** the Furnace (temperature: how it picks a word), the Stacks (training
data: where its words come from, and why it never says "I don't know"), the Gallery (attention), the
Polishing Room (fine-tuning: from text predictor to assistant).

## Play

```
python3 tools/serve.py . 8790      # then open http://127.0.0.1:8790/
```

On Windows, `tools\play-inkling.bat` copies the game out of WSL and opens it in its own window.

Controls: W A S D to walk, mouse to look, E or click to use. At the wager table, 1–4 put a chip on
a word, 5 takes the chips back, and Enter reveals. On a phone: stick, drag, Use.

## Code

Plain ES modules, no build step. The engine is Tangle's (`engine/`: Strata 0.7.0's web kit plus
Tangle's `host.cpp`), used unchanged; walking, geometry and audio are Tangle's too.

- `src/model.js`: the language model (trigram counts, temperature, top-k, sampling) and its reading.
- `src/glue.js`: the Cutting Room's pair-gluing (byte-pair merging) and its target.
- `src/wager.js`: the Wager Room's rounds and surprise scoring.
- `src/world.js`: the rooms, furniture, collision and lights.
- `src/text.js`: plaques and boards drawn to canvas textures.
- `src/game.js`: the game: aiming, puzzles, the Page, captions, cards, input.

`npm test` runs the model and puzzle tests. `node tools/shots.cjs [url] [outdir] [--phone]` plays
both rooms headless and saves screenshots (needs Playwright).

Code: MIT. The sentences Inkling reads were written for it and are CC0.
