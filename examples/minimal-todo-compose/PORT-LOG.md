# Port log: Minimal-Todo, Android Views to Jetpack Compose

Every place where the pack was wrong or silent, in order, with the run that showed it. Rules that came out of it are in
`packs/android-views-to-compose/mappings/`.

## First complete run (kept as it is, before any fix)

Hosted run 49980845983, light, pixel_2 emulator, API 34. The port was written from the original's XML, Java and the captures of the
original only (frames and sampled colours of the references, runs 49977138077 and 49977176382).

| Screen | Verdict | Ink | Largest cluster | Frames matched / total | Worst frame |
|---|---|---|---|---|---|
| list | close | 98.37 % | 111 px² | 11 / 11 | 0 dp |
| menu | close | 98.15 % | 111 px² | 2 / 2 | 0 dp |
| add | fail | 88.06 % | 2777 px² | 5 / 5 | 0 dp |
| edit | fail | 80.83 % | 2777 px² | 11 / 11 | 0 dp |
| date | fail | 60.99 % | 65758 px² | 38 / 39 | 9.9 dp |
| settings | close | 97.85 % | 224 px² | 4 / 4 | 0 dp |
| about | close | 98.05 % | 111 px² | 7 / 7 | 0 dp |
| reminder | fail | 86.50 % | 156 px² | 5 / 5 | 2.3 dp |

0 of 8 pass (the line is 98.5 % ink, clusters up to 150 px², frames within 2 dp).

## Iterations
