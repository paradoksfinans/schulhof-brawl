# Schulhof Brawl

Pixel-Kampfspiel: Vom Pausenhof bis zur Weltliga.

Spielen: https://paradoksfinans.github.io/schulhof-brawl/

## Social Reward

Das Spiel läuft auch in der Social-Reward-App (Spieleplattform mit der virtuellen Währung SRC).

- `social-reward-sdk.js` ist das Game SDK, unverändert aus `paradoksfinans/social-reward`.
- `social-reward.js` hängt sich nach dem Spielcode an `applyFightStats`, `addXP` und `checkAch`.
- Wird das Spiel direkt geöffnet, ist die Plattform aus und alles läuft wie bisher.
- In der Plattform meldet das Spiel Siege (`fight_win`), Level-Aufstiege (`level_up`), Erfolge (`achievement`), Turniersiege (`tournament_win`) und Aufstiege (`promotion`). Wie viele SRC es dafür gibt, legt der Server fest (Admin → Spiele → Belohnungsregeln).
- Die Zahl der Siege geht an die Rangliste der Plattform.

## Quellcode
`index.html` wird aus den Modulen in `quellcode/` zusammengesetzt: `bash quellcode/build.sh`. Die Licht-Engine liegt in `quellcode/03b_gfx.js`.
