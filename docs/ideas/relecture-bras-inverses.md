# Constats dont les deux groupes ont été lus à l’envers

31 décembre 2026 · PAIN-MA-BRAS-INVERSES · **4 corrections répétées sur copie, rien de publié**.

En corrigeant les [constats cannabis](relecture-effets-indesirables-cannabis.md), trois résultats chez la souris se sont révélés inversés :
un médicament empêchait un effet du THC, et la plateforme en concluait que le THC ne produisait pas cet effet.
Cette erreur n’a pas de raison d’être propre au cannabis. Recherche faite dans tout le corpus, par deux chemins.

## Ce qui a été cherché

1. Les 919 constats actifs qui comptent contre un effet, filtrés sur les verbes de blocage (`prevent`, `abolish`, `attenuate`, `reverse`, `block`,
   `knockout`, `deficient`…) : 112 passages relus.
2. Les 97 constats dont le comparateur est le produit **avec** un second produit (`pretreatment`, `co-administration`, `antagonist`, `inhibitor`…),
   toutes directions confondues.

La plupart sont corrects. Deux familles ressortent, à ne pas confondre :

- **Résultat nul chez un animal modifié** (souris sans récepteur, sans transporteur…). « La morphine n’a pas produit de récompense chez la souris
  sans récepteur CB1 » est exact : la population enregistrée porte la condition. Ces constats sont conservés.
- **Groupes lus à l’envers**, quand le comparateur est le produit plus un bloqueur. Le passage décrit l’effet du bloqueur,
  et la direction a été écrite comme si le bloqueur était le produit étudié.

## Les quatre constats à corriger

Une seule étude, chez la souris, sur les récepteurs GABA-B et la nicotine ([PMID 24886886](https://doi.org/10.1016/j.ejphar.2014.05.025)).
Ses quatre constats sont tous mal orientés, chacun à sa manière.

| Constat | Ce que dit le résumé | Actuel | Corrigé |
|---|---|---|---|
| Nicotine → antinociception, face à nicotine + baclofène | le baclofène a **aboli** l’effet | contraire | favorable |
| Nicotine → hypolocomotion, face à nicotine + baclofène | le baclofène **n’a pas modifié** l’effet | favorable | neutre |
| Nicotine → antinociception, face à nicotine + 2-hydroxysaclofène | l’antagoniste a **augmenté** l’effet | favorable | contraire |
| Nicotine → hypolocomotion, face à nicotine + 2-hydroxysaclofène | l’antagoniste a **aboli** l’effet | contraire | favorable |

Répétition du 31 décembre à 23 h 21 sur une copie jetable de la base publique, `demo-20261231-215842`. Un seul résultat change :
la nicotine passe de 0,43 à 0,71 pour l’antinociception, sur quatre constats. Annulation à l’identique, aucune autre ligne modifiée.

## Garde-fou ajouté à l’extraction

`backend/app/services/extraction_comparator_attribution.py` signale désormais cette forme de phrase pendant l’extraction.
Un constat signalé n’est plus validé automatiquement : il passe en relecture humaine. La règle ne rejette rien et ne change aucune direction.

Elle se déclenche quand les trois conditions tiennent :

1. le comparateur est un produit qui peut agir (ni placebo, ni témoin, ni soins habituels) **et** il est nommé dans la phrase ;
2. la phrase rattache l’effet à l’agent : « THC-induced amnesia », « effects produced by acute THC », « effets du THC » ;
3. la phrase dit que quelque chose a été empêché, aboli, augmenté, ou laissé inchangé.

L’agent est reconnu par son identifiant, par la mention relevée sur son rôle et par le passage de sa propre fiche :
une source écrit « THC » là où le graphe garde « tetrahydrocannabinol ».

Mesure sur les 982 constats exportés du site : 6 signalés, dont les 4 de l’étude sur la nicotine. Les 2 autres
(baclofène et morphine, [PMID 39002637](https://doi.org/10.1016/j.neulet.2024.137896)) semblent correctement codés ; les signaler ne coûte qu’une relecture.
Les trois constats du THC ne ressortent pas de cette mesure : l’export enregistré ne conserve pas la mention « THC » relevée à l’extraction,
alors que la règle s’applique au moment où cette mention existe. Un test reprend la phrase exacte de l’article pour le vérifier.

44 tests sur la validation, 217 sur les surfaces voisines (relecture, orchestration, inférence). Code prêt, non déployé.

## Portée

Ces résultats sont des travaux sur l’animal : ils documentent un mécanisme, pas un usage chez l’humain. La correction vaut pour l’exactitude
de la lecture, pas pour une recommandation. L’extraction mériterait un garde-fou : quand le comparateur nomme un second produit, la phrase
décrit souvent l’effet de ce second produit, et non celui de l’agent.
