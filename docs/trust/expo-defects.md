# Seeded porting mistakes: what the web-to-Expo check catches

48 realistic source-level mistakes, 24 in each of two ported samples (`packs/react-web-to-expo/proof/<sample>/defects.json`), committed
before any of them was captured (d68caed). Each one is planted alone in the port, its state is captured on the hosted emulator (debug
build, Metro, in-app tree), the source is restored, and the state is compared with the web original and the noise runs
(`scripts/expo-defects.mjs`). "Caught" means a finding of the expected kind on the planted element that the clean pair does not have.

| | Caught | Only another finding | Missed |
|---|---|---|---|
| Before: the checker on main before the declared look (runs 49922301635, 49922313803) | 25 | 3 | 20 |
| After: declared look and harness (runs 49939627514, 49964506264) | 44 | 2 | 2 |

No mistake caught before is missed after. Both clean pairs have 0 findings after (guarita-log 3/3, gymlog 5/5 PASS). The two misses
change nothing that is judged: one draws no different pixel, the other is below the first screen of the original. The two "only another
finding" rows are a line-height and a cut text, reported as a text with another line count. Every mistake was captured (0 errors).

Limits: these lists were written by the lane that wrote the checker, on two samples the checker had already seen. They show what the
check can see, not how often a real port goes wrong. The look values are declared by the port, not measured on the screen.

## guarita-log

Clean pair: 0 findings before, 0 after.

| Mistake | State | Before | After | What is reported now, or why not | Changed pixels |
|---|---|---|---|---|---|
| font-bold of the primary button forgotten (`button-label-not-bold`) | new-shift | missed | caught | style: "Confirmar" on button "Confirmar": weight 400 in the port, 700 in the original | 2291 |
| h2 bold forgotten: React Native headings have no default weight (`heading-not-bold`) | home | caught | caught | span: "Últimovigilanteregistrado:" inside "Último vigilante registrado:" is regular in the port, bold in the original | 33396 |
| text-2xl read as text-xl (`heading-one-size-down`) | home | caught | caught | type-scale: "Último vigilante registrado:" font size 20 vs 24 in the original (-17%) | 104906 |
| blue-500 used for blue-600 (`button-wrong-blue`) | new-shift | caught | caught | background: the box behind "Confirmar" is #2b7fff in the port, #155dfc in the original (dE 25) | 81095 |
| bg-gray-800 of the card forgotten (`card-background-missing`) | home | missed | caught | background: the box behind "Último vigilante registrado:" (324x88 dp, #1e2939) is not painted in the port | 206578 |
| text-blue-500 forgotten: the subtitle stays white (`subtitle-colour-forgotten`) | home | caught | caught | color: "Passagem de Plantão": text colour #ffffff in the port, #2b7fff in the original (dE 86) | 5186 |
| uppercase class forgotten (`uppercase-dropped`) | home | missed | caught | style: "Passagem de Plantão": textTransform none in the port, uppercase in the original | 6859 |
| tracking-widest forgotten (`letter-spacing-dropped`) | home | missed | caught | style: "Passagem de Plantão": letter spacing 0 in the port, 1.2 in the original | 6673 |
| p-4 read as 8 (`card-padding-halved`) | home | other finding only | caught | size: the box behind "Último vigilante registrado:" is 311x72 dp in the port, 324x88 dp in the original | 189417 |
| mb-8 read as 16 (`header-margin-halved`) | home | caught | caught | position: "Último vigilante registrado:" is higher by 15.6 dp than in the original | 231500 |
| gap-3 between the two buttons forgotten (`buttons-gap-missing`) | home | caught | caught | position: "Histórico" is higher by 10.8 dp than in the original | 35034 |
| a width limit with one line cuts the longer names (`list-item-cut`) | new-shift | caught | caught | size: the box behind "Revólveres cal.38 (3)" is 203x313 dp in the port, 241x312 dp in the original | 150796 |
| two rows in the wrong order (`list-items-swapped`) | new-shift | caught | caught | position: "Tonfas (3)" is higher by 38.7 dp than in the original | 15404 |
| the empty state line of the card is not ported (`empty-text-missing`) | home | caught | caught | missing: text "Nenhum registro encontrado" is in the original but not in the port | 201498 |
| typo: accents lost (`accent-lost`) | new-shift | caught | caught | text: text differs: original "Munições (32)", port "Municoes (32)" | 137 |
| text-center of the field forgotten (`field-text-left`) | new-shift | missed | caught | style: field "Seu nome": text aligned left in the port, center in the original | 4684 |
| placeholder of the name field forgotten (`placeholder-missing`) | new-shift | missed | caught | text: field "Seu nome" shows nothing in the port, "Seu nome" in the original | 2342 |
| placeholder colour not set: the platform grey is drawn (`placeholder-colour-default`) | new-shift | missed | caught | color: field "Ocorrências/Observações": the port declares no placeholder colour, so the platform's grey is drawn; #99a1af in the original | 6542 |
| accessible name of the checkbox forgotten (`checkbox-label-missing`) | new-shift | caught | caught | missing: checkbox "on" is in the original but not in the port | 0 |
| the boxes say they are checked (`checkbox-pre-ticked`) | new-shift | missed | caught | state: checkbox "on" is not checked in the original, checked in the port | 0 |
| items-center of the page forgotten (`page-not-centred`) | history | caught | caught | position: "Histórico" is left by 101.8 dp than in the original | 106295 |
| safe area forgotten: everything 24 dp too high (`no-top-inset`) | history | caught | caught | position: "Histórico" is higher by 23.9 dp than in the original | 94953 |
| rounded-md of the buttons forgotten (`button-corners-square`) | history | missed | caught | style: the box behind "Voltar ao início" has corners of 0 dp in the port, 6 dp in the original | 292 |
| flex-row forgotten: React Native stacks by default (`buttons-stacked`) | new-shift | caught | caught | size: "Voltar" is 352x24 dp, original 125x48 dp (+181% wide, -50% tall) | 104560 |

Before: 14 of 24 caught, 1 only by another finding, 9 missed. After: 24 caught, 0 only by another finding, 0 missed.

## gymlog

Clean pair: 0 findings before, 0 after.

| Mistake | State | Before | After | What is reported now, or why not | Changed pixels |
|---|---|---|---|---|---|
| the muted colour of the tile text forgotten (`tile-text-not-muted`) | home | missed | caught | color: "Lists, forms, fetching data, routing" on link "📋 Workouts Lists forms fetching data...": text colour #1c1f23 in the port, #6b7280 in the original (dE 37) | 28140 |
| h3 weight forgotten (`tile-title-regular`) | home | caught | caught | span: "🧪Lessons" inside "🧪 Lessons" is regular in the port, bold in the original | 7274 |
| border of the card forgotten (`card-border-missing`) | home | missed | caught | style: the box behind "🧪 Lessons": border is none in the port, 1 dp #e3e6ea in the original | 129863 |
| background of the active link forgotten (`active-nav-not-marked`) | workouts | missed | caught | background: the box behind "Workouts" is #ffffff in the port, #e3e6ea in the original (dE 9) | 18792 |
| white label of the solid button forgotten (`button-text-dark`) | workouts | missed | caught | color: "Add workout" on button "Add workout": text colour #1c1f23 in the port, #ffffff in the original (dE 88) | 6456 |
| the danger variant of the button missed (`danger-as-ghost`) | workout-detail | missed | caught | style: the box behind "Delete workout": border is 1 dp #e3e6ea in the port, 1 dp #c92a2a in the original | 6578 |
| another date format (`date-without-weekday`) | workout-detail | caught | caught | text: text differs: original "Tue, Feb 24 · 2/2 done · total volume...", port "Feb 24 · 2/2 done · total volume 2,96..." | 14199 |
| the green left border of a finished exercise forgotten (`done-stripe-missing`) | workout-detail | caught | caught | style: the box behind "Bench Press CHEST": left border is 1 dp #e3e6ea in the port, 4 dp #2f9e44 in the original | 469358 |
| another orange for the level pill (`pill-wrong-colour`) | lessons | missed | missed | not visible: the change draws 0 different pixels (the pill is below the first screen) | 0 |
| disabled look of the pager button forgotten (`pager-not-dimmed`) | workouts | missed | missed | below the fold: the pager is at y 802 of the original's 762 dp screen, outside what both sides show and judge | 19416 |
| <strong> inside the paragraph flattened (`inline-bold-lost`) | home | caught | caught | span: "learnReact" inside "A small workout log built to learn Re..." is regular in the port, bold in the original | 4499 |
| the muted part of the row keeps the body colour (`inline-muted-lost`) | records | caught | caught | span: "·logged1×" inside "🥇 Deadlift · logged 1×" is colour #1c1f23 in the port, #6b7280 in the original | 12065 |
| visible labels of the form fields not ported (`field-label-missing`) | workouts | caught | caught | missing: text "Name" is in the original but not in the port | 917268 |
| gap between the rows forgotten (`rows-gap-missing`) | records | caught | caught | position: "Bench Press · logged 1×" is higher by 14.6 dp than in the original | 311637 |
| line-height 1.5 of the body forgotten (`line-height-lost`) | home | other finding only | other finding only | extra: text "Interactive demos: state, lifecycle, ..." is in the port but not in the original | 717966 |
| no thousands separator (`number-not-grouped`) | workouts | caught | caught | text: text differs: original "Leg day · Sat Feb 28 2 exercises · 4,...", port "Leg day · Sat Feb 28 2 exercises · 44..." | 13618 |
| two-line description cut to one line (`tile-text-cut`) | home | other finding only | other finding only | extra: text "Interactive demos: state, lifecycle, ..." is in the port but not in the original | 75609 |
| the tag drawn before the name (`name-tag-swapped`) | workout-detail | caught | caught | missing: text "Bench Press CHEST" is in the original but not in the port | 54748 |
| grey background of the inline tag forgotten (`tag-background-missing`) | workout-detail | missed | caught | background: "CHEST" in "Bench Press CHEST": on no background of its own in the port, #e3e6ea in the original | 22681 |
| the sort field shows another option (`select-wrong-value`) | records | missed | caught | text: field "" shows "Name A to Z" in the port, "Heaviest first" in the original | 3829 |
| centred banner text drawn from the left (`banner-left`) | lessons | missed | caught | style: "Mock mode: data is fake and resets on...": lines aligned left in the port, center in the original | 18163 |
| the medal of the first row not ported (`medal-missing`) | records | caught | caught | text: text differs: original "🥇 Deadlift · logged 1×", port "Deadlift · logged 1×" | 9324 |
| the ✕ of the delete button is not drawn (`delete-icon-missing`) | workout-detail | missed | caught | missing: text "✕" on button "Delete Bench Press" is in the original but not in the port | 808 |
| h1 one step too small (`h1-too-small`) | lessons | caught | caught | type-scale: "Lessons" font size 28 vs 32 in the original (-12%) | 9330 |

Before: 11 of 24 caught, 2 only by another finding, 11 missed. After: 20 caught, 2 only by another finding, 2 missed.
