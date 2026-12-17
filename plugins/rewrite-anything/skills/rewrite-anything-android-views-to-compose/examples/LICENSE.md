# Licence of the sample

The sample port in [`examples/minimal-todo-compose`](../../../examples/minimal-todo-compose) is based on Minimal-Todo by Avjinder,
MIT licence ([LICENSE-original](../../../examples/minimal-todo-compose/LICENSE-original)), pinned at
`83bf4c6f56b808149481b0c4b5a88e8a2215e16b`. The Kotlin sources and notes added in this repository are MIT as well (see the repository
LICENSE). Third-party files copied into the port, each under its own licence:

| File(s) in the port | From | Licence |
|---|---|---|
| `res/drawable-xxhdpi/ic_*.png`, `res/drawable/ic_content_copy_black_24dp.xml`, `res/mipmap-xxhdpi/ic_launcher.png` | the Minimal-Todo original | MIT |
| `res/drawable-xxhdpi/abc_*.png`, `abc_*.9.png` | Android Support Library 23.1.0 (`appcompat-v7`) | Apache-2.0 |
| `assets/fonts/Roboto-Medium.ttf` | wdullaer/MaterialDateTimePicker 1.5.1 | Apache-2.0 |
| `DatePicker.kt` (drawing code ported from `MonthView`, `SimpleMonthView`) | wdullaer/MaterialDateTimePicker 1.5.1 | Apache-2.0 |
| `Kit.kt` `LetterCircle` (ported from `TextDrawable.draw`) | amulyakhare/TextDrawable @ 558677ea31 | MIT |

No brand assets. The original's launcher icon is shown on its About screen and is part of the MIT-licensed original.
