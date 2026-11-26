# Quran font slot

Drop `UthmanicHafs.woff2` (KFGQPC Uthmanic Hafs) in this folder and follow the
four steps in the **SWAP SLOT** comment in `../fonts.css`.

The file is deliberately absent: the KFGQPC font is not redistributable through
this repository. Until it is added, Arabic renders in **Amiri Quran**, which also
carries full harakat — so layout and diacritic positioning can be checked now and
the only change later is the font file itself.

Nothing in the apps references a font family by name; every Arabic surface uses
the Tailwind `font-quran` utility, which maps to `--font-quran-stack` defined in
`fonts.css`. Swapping the font touches this folder and `fonts.css` only.
