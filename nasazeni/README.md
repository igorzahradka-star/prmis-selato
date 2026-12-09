# Nasazovaný balíček

`prmis-selato.sppkg` je poslední **nasazená** verze PRMIS SELATO (nahrává se do katalogu aplikací).

Pravidla (aby repozitář zbytečně nenarůstal, každá verze balíčku má asi 2,6 MB — před balením smazat `spfx/dist`, viz NAVAZANI kap. 6):
- V repozitáři je **jediný soubor** se stejným názvem; nová verze ho přepíše.
- Commitují se jen verze, které se opravdu nasazují. Testovací buildy se sem nedávají.
- Verze v balíčku: `spfx/config/package-solution.json` (`version`).

Aktuální soubor: verze 0.72.0.0 (9. 12. 2026; projekty se samy odesílají do CF SELATO — po nasazení Instalace a diagnostika → **Znovu odeslat do CF – všechny projekty**; **schéma 38 — po nasazení spustit Instalaci a diagnostiku**: seznamy SEL_CfProjects a SEL_CfLines pro CF SELATO; nový zákazník / odběratel / objednatel přímo z výběrového pole; přehled po 20 projektech, počet v Nastavení a volba uživatele 10/20/50/vše; zakázky typu Servis zase vidět v přehledu; schéma 37 — po nasazení spustit Instalaci a diagnostiku; texty SELATO, typy Výrobní/Procesní automatizace; přehled projektů po 9; import partnerů z Excelu; Abra a Servis vypnuté přepínačem `ENTITY.modules`; průběh importu s ukazatelem; Doplnit chybějící složky podle šablony; editor šablony složek s libovolnou hloubkou; obsahuje i 0.68.0.0: číslování `26ZA…`, šablona složek SELATO, import ze seznamu).

Stažení do lokálního klonu: `git remote add origin https://github.com/igorzahradka-star/prmis-selato`, potom `git pull origin selato`.
