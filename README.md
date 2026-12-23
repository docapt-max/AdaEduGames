# AdaEduGames

A unified collection of tactile, distraction-free educational games optimized for **10.2-inch iPads in horizontal (landscape) mode** and modern browsers.

## Included Games

1. **Greater or Lesser** (`games/greater-lesser/`)
   - Multi-level comparison game covering Big & Small shapes, text-to-symbol handwriting (`>`, `<`, `=`), unit cube counting, place-value numbers (1, 2, and 3 digits), and comparative language.
2. **Swap n Add** (`games/swap-n-add/`)
   - Commutative addition practice (`x + y = y + x`) with a divided 2-digit handwriting canvas powered by TensorFlow.js MNIST CNN + geometric fallback.
3. **PicTalk** (`games/pictalk/`)
   - Picture observation and comprehension with a 30-second Look-First countdown, 1.75× double-tap zoom & pan, and one-at-a-time questions.
4. **Count Up** (`games/count-up/`)
   - Guided counting practice from 0 to 1000 with configurable digit ranges (1/2/3 digits), custom series length, upward fading number trail, and Easy/Medium/Hard checkpoint frequency.
5. **Number Names** (`games/number-names/`)
   - 10 alternating rounds of writing number names from numbers (5 rounds) and writing numbers from number names (5 rounds), with configurable 1-digit (`0–9`), 2-digit (`10–99`), and 3-digit (`100–1000`, 1000 included) ranges.
6. **Addition** (`games/addition/`)
   - Columnar `H | T | O` addition with handwriting recognition, faint place-value guide lines, writable carry-over area directly over pale gray `H`, `T`, and `O` watermarks, top-right eraser toggle, and 4 levels: 1-digit including `0` (Level 1), 2-digit (Level 2), three 2-digit numbers (Level 3), and 3-digit (Level 4), all with sums under 1000.
7. **Subtraction** (`games/subtraction/`)
   - Columnar `T | O` subtraction (no hundreds place) matching Addition's borderless layout, faint guide lines, writable borrow area over pale gray `T` and `O` watermarks, top-right eraser toggle, and 2 levels: 2-digit minus 1-digit (Level 1) and 2-digit minus 2-digit (Level 2).
8. **Multiplication** (`games/multiplication/`)
   - Columnar `H | T | O` multiplication replicating Addition's borderless layout, faint guide lines, writable carry area over pale gray `H`, `T`, and `O` watermarks, and top-right eraser toggle. Defaults to random `0–10 × 0–10`, with Settings toggles to choose specific multiplicands (`0–10`) and multipliers (`0–10`).

## Publishing to GitHub Pages

1. Push this repository to GitHub (`main` branch).
2. In your GitHub repository, go to **Settings → Pages**.
3. Under **Build and deployment**, select **GitHub Actions** (uses `.github/workflows/static.yml`) or **Deploy from a branch** (`main` / `/(root)`).
