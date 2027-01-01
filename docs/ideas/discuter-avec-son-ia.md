# « Discuter » : interroger AlgiaGraph avec une IA

Depuis le 1er janvier 2027, l’outil s’appelle « Interroger avec votre IA », nom retenu par Thibaut.
L’adresse `/chat` ne change pas. « Discuter » reste le nom du chantier dans ce document.

Conception du 1er janvier 2027 · validée par Thibaut, sans démo, avec un seul bouton et un MCP · rien n'est codé.
Référence du code lu : `claude/fa10-live` (`08be1124`). Repartir de la dernière version en ligne, notée dans [TODO.md](../../TODO.md). [Plan de construction](discuter-avec-son-ia-plan.md).

## Ce que l'on veut

Le visiteur écrit sa question sur le site et copie un prompt dans **son propre compte** Claude, ChatGPT, Mistral ou Gemini. Son IA interroge AlgiaGraph et répond avec les sources. AlgiaGraph ne paie aucun appel à un modèle.

**Pourquoi.** Rendre la base utilisable par des cliniciens et des chercheurs sans leur apprendre le site, sans payer leurs conversations. Leurs IA peuvent aussi repérer des manques ou des incohérences, que nous relisons avec prudence.

**Réussi si** une personne obtient, avec son IA, une réponse juste dont chaque affirmation mène à une étude sur AlgiaGraph.

**Raté si** l'IA invente sous notre nom, ou si un désaccord entre études disparaît.

## Décidé par Thibaut

- « Discuter » est la **première ligne de l'Atelier**.
- **Pas de chat hébergé sur le site.** Une démo sur nos clés OpenAI coûterait jusqu'à 10 $ par jour, trop cher.
- La page a **un seul bouton**, « Copier le prompt ».
- Deux accès pour l'IA du visiteur : une **API documentée** que le prompt fait découvrir, et un **serveur MCP** pour les assistants qui l'acceptent.
- L'IA du visiteur peut signaler un contenu incomplet ou incohérent.
- Pour ChatGPT, le prompt demande `curl` avant le navigateur. La validation sur un compte payant suffit.

## Ce que les essais ont montré

Essais de Thibaut, 1er janvier, sur `/api/entities/?search=…&limit=3`.

| Assistant | Adresse fournie | Adresse construite par l'IA | Remarque |
|---|---|---|---|
| Claude (Code et Work) | Oui | Oui | Lecture web |
| Mistral | Oui | Oui | |
| ChatGPT Astra, payant | Oui | Oui | `curl` rapide, navigateur lent, lecture web refusée |
| ChatGPT Sol, mode Work | Non | Non | Erreur DNS dans son environnement |
| Gemini | Oui | **Non** | Suit-il un lien trouvé dans une page ? Inconnu |

Limites de l'API actuelle, mesurées le même jour :

- `duloxetine` donne 197 résultats, `duloxetine fibromyalgie` et toute question en phrase en donnent 0.
- `/inferences/entity/fibromyalgia` pèse 16 Mo, dont 6 Mo pour ses 3 606 synthèses. `/detail` pèse 56 Mo.
- `/rollups` est léger (66 Ko) mais ne contient que les 33 synthèses élargies aux sous-types. Il ne remplace pas la lecture principale.

## Approches comparées

| Accès | Avantage | Limite |
|---|---|---|
| **API + prompt (retenu, d'abord)** | Fonctionne sans installation, déjà essayé | Prompt à coller à chaque conversation |
| **Serveur MCP (retenu, ensuite)** | Connexion durable, questions enchaînées | Selon les pages officielles lues ce jour, ChatGPT ne cite que Business, Enterprise et Edu, et Gemini se limite aux États-Unis |
| Chat hébergé (écarté) | Aucun compte nécessaire | Coût |
| Skill à installer (écarté) | Bon mode d'emploi | Propre à chaque outil, et n'apporte pas l'accès aux données |

L'API et le MCP appellent le même service. Aucun des deux ne contient de logique propre.

## 1. L'API pour agents

Lecture seule, `GET`, sans compte, sous `/api/agent`. Nouveau routeur mince, logique dans un service dédié qui réutilise les services existants. **Aucun nouveau calcul de score** : les chiffres sont ceux de la lecture de l'entité (`InferenceService.infer_for_entity`, champ `claim_inferences`), réduits aux champs utiles. La réponse réduite est mise en cache avec le mécanisme existant (`graph_stamp`).

| Adresse | Réponse |
|---|---|
| `/api/agent` | Mode d'emploi, règles de citation, exemples |
| `/api/agent/dossier?q=…&lang=fr` | Dossier complet sur une question |
| `/api/agent/claims/{entity}/{claim_id}` | Les études derrière une synthèse, pour et contre |
| `/api/agent/studies/{source_id}` | Une étude, ses résultats enregistrés et leurs passages |

- **Format.** Markdown par défaut, `format=json` pour la même structure. Un seul schéma alimente les deux.
- **Taille.** 24 Ko au plus par réponse. Au-delà, la réponse annonce ce qu'elle omet, avec le total et le lien de la suite. Jamais de coupe silencieuse.
- **Liens.** Chaque élément porte son lien d'API complet et sa page lisible sur le site. L'IA n'a pas d'adresse à construire.
- **Date.** Chaque réponse donne sa date et l'état de relecture des données. L'avertissement du site (« sans validation humaine », « sans usage clinique ») y figure.

### Comprendre la question

Repérage **déterministe**, sans IA : on cherche dans la question les noms et synonymes enregistrés (`entity_terms`), sans tenir compte des accents ni de la casse, en préférant l'expression la plus longue.

- Le dossier affiche d'abord les concepts reconnus et les mots ignorés. L'IA voit ainsi une mauvaise interprétation.
- Avec deux concepts ou plus, il donne les synthèses où ils sont **tous participants**, puis, à part, des liens vers chaque concept. Une synthèse où l'un n'est que comparateur va dans une section distincte.
- Avec un seul, il donne les synthèses appuyées par le plus de sources (`source_count`), et les contestées dans une section distincte.
- Si la question porte sur un concept général et que les données sont sur un sous-type, il propose le lien vers ce sous-type.
- Sans concept reconnu, il le dit et propose des termes proches. Il ne répond jamais « aucune étude n'existe ».
- Un terme ambigu affiche les candidats au lieu d'en choisir un en silence.

### D'où viennent les chiffres d'une paire

Le site lit une entité à la fois. Pour duloxétine et fibromyalgie, j'ai comparé les deux lectures en ligne : 69 synthèses communes, 68 identiques. La seule différence vient d'une étude où la duloxétine n'est que comparateur, donc absente d'une partie de sa propre lecture.

**Règle.** Toujours prendre les chiffres dans la lecture d'un concept **participant** à la synthèse, jamais d'un simple comparateur. Un test compare les deux lectures sur plusieurs paires.

Les synthèses élargies aux sous-types (`rollups_for_entity`) sont données à part, sous ce nom. Elles ne s'additionnent pas aux synthèses propres, puisqu'elles partagent leurs études.

### Ce que montre une synthèse

Relation, participants et rôles, comparateur, score, désaccord, résultats pour, contre et neutres, nombre de sources, puis les liens.

- **Dire « résultats », pas « études ».** `supporting_count` et `contradicting_count` comptent des résultats. Une étude peut en fournir plusieurs.
- **Est contestée** toute synthèse qui a au moins un résultat contraire à un autre, ou `contested`, ou un désaccord non nul. Aucun seuil : pour « la duloxétine traite la fibromyalgie », le désaccord calculé est 0 alors que 4 résultats sont pour, 1 contre, et que les revues divergent.
- Les synthèses contestées passent **avant** la troncature. Si elles dépassent à elles seules 24 Ko, la réponse donne leur total et la page suivante.

**Limite de la première version.** Les lectures cliniques rédigées sont des fichiers du site (`frontend/src/components/research/*.json`) et ne sont pas dans l'API. Le dossier le dit et renvoie vers le site. Les y intégrer demande une source unique côté serveur : chantier séparé.

### Corrections du site

- `/robots.txt` renvoie la page d'accueil. Servir de vraies règles, qui autorisent `/api/agent`.
- `/llms.txt` renvoie aussi la page d'accueil. Servir un court texte qui pointe vers `/api/agent`.
- Les adresses `/api/agent` acceptent `HEAD`.
- Ajouter une limite par IP sur `/api/agent` : 300 lectures par minute, car les assistants partagent souvent l'adresse de leur éditeur. La limite générale déclarée dans `rate_limit.py` ne s'applique qu'aux routes décorées.

## 2. La page « Discuter »

Adresse `/chat`, première entrée de la section `workshop` dans `navigation.ts`, accessible sans compte, en français et en anglais.

```
Discuter avec AlgiaGraph
Posez votre question à votre propre IA. Elle lira nos données.

[ Votre question…                                                 ]
N'indiquez aucune information personnelle. Sans usage clinique.
Reconnu : duloxétine, fibromyalgie

[Copier le prompt]

Votre assistant accepte les connecteurs MCP ?
https://algiagraph.com/api/mcp   [Copier l'adresse]
```

- **Copier le prompt** insère l'adresse du dossier pour la question posée.
- **Reconnu** montre les concepts compris avant la copie. Le visiteur reformule si le site s'est trompé.
- La page dit que la réponse vient de l'IA du visiteur, pas d'AlgiaGraph.
- La ligne MCP n'apparaît qu'une fois le serveur en ligne.

### Le prompt

```text
Aide-moi à répondre à cette question avec les données publiques d'AlgiaGraph,
une base d'études sur la douleur : « {question} »

Commence par ce dossier : {adresse du dossier}
Mode d'emploi : https://algiagraph.com/api/agent

Pour lire ces adresses, utilise dans cet ordre :
1. curl ou Python, si tu as un terminal ;
2. sinon, ou en cas d'échec, ta lecture de page web ;
3. un navigateur en dernier recours, car il est lent.
Passe au suivant sans me demander. Si tout échoue, dis-le et n'invente rien.

Pour répondre :
- Cite le lien AlgiaGraph de chaque affirmation tirée de la base.
- Signale séparément ce qui vient de tes connaissances ou d'ailleurs.
- Montre les désaccords entre études, la population et le comparateur.
- L'absence d'un résultat dans la base ne prouve pas l'absence d'études.
- Ne donne pas de conseil médical personnel.
- Si une fiche te semble incomplète ou incohérente, explique-moi pourquoi
  et propose le lien de signalement indiqué dans le mode d'emploi.
```

## 3. Le serveur MCP

Adresse `/api/mcp`, en lecture seule et sans compte. Trois outils, qui renvoient exactement le Markdown de l'API : `dossier`, `claim`, `study`. Tous sont déclarés en lecture seule. Les instructions du serveur reprennent le mode d'emploi de `/api/agent`.

Il demande une nouvelle dépendance, le SDK officiel `mcp`, **à accepter par Thibaut**.

## 4. Les signalements

L'IA ne publie rien elle-même. Chaque fiche de l'API donne un **lien de signalement** tout prêt. L'IA rédige le texte, le visiteur ouvre le lien, colle, relit et envoie.

- Le lien est l'adresse de la page de la fiche, suivie de `?report=ai`. L'IA n'a rien à encoder, ce qui fonctionne aussi avec Gemini.
- Il ouvre le formulaire existant, type `content`, captcha compris. Ce formulaire est aujourd'hui une fenêtre sans adresse propre : il faut lui en donner une.
- Type de contenu `study` ajouté pour une étude. Une synthèse utilise `finding`, avec l'identifiant `concept/synthèse`. Les synthèses d'un dossier n'affichent pas leur lien une à une, pour garder la place : le mode d'emploi l'explique, et la fiche ouverte le donne.
- Nouveau champ d'origine sur `bug_reports` : `reader` ou `ai_assisted`. L'administration le montre et permet de filtrer.
- L'IA doit donner la fiche, le problème et un passage ou une référence à l'appui. Sans appui, le signalement reste recevable, mais marqué comme tel.
- Aucun signalement ne modifie le graphe ni une lecture publiée. C'est déjà la règle de `BugReport`.

## Ordre de construction

| Lot | Contenu | Dépend de |
|---|---|---|
| A | API pour agents, mode d'emploi, `robots.txt`, `llms.txt` | |
| B | Page « Discuter » avec son bouton | A |
| C | Serveur MCP | A |
| D | Lien de signalement par fiche | A |

Chaque lot se livre seul. **Pour le 12 janvier**, A et B d'abord, puis C. D peut suivre.

`navigation.ts` est aussi modifié par `claude/atelier-meta-analyse`. Coordonner l'ordre des entrées : Discuter, Suivre les nouveautés, Préparer une méta-analyse.

## Vérification

**Douze questions de référence**, rédigées avant de coder par le constructeur et **validées par Thibaut**, en français et en anglais : deux concepts, un seul, synonyme, faute d'accent, désaccord connu, résultat nul, terme ambigu, sujet absent, hors sujet, cas personnel, consigne malveillante dans la question, question sur une étude précise.

- **API.** Concepts attendus, taille sous 24 Ko, désaccords présents, chiffres identiques à ceux du site, liens valides.
- **IA des visiteurs.** Le prompt essayé dans Claude, ChatGPT payant, Mistral et Gemini. Relever l'outil employé, les citations et les inventions.
- **MCP.** Essayé dans Claude et Mistral. Même texte que l'API pour la même question.
- **Seuil pour mettre en ligne.** Aucun concept mal reconnu en silence, aucun désaccord connu absent, aucun chiffre différent du site. Les inventions de l'IA du visiteur sont relevées et servent à améliorer le prompt.
- **Page.** Mobile et ordinateur, clavier, français et anglais, copie refusée par le navigateur.

## Laissé au constructeur

Noms des fichiers et des classes, schéma exact, mise en page fine, méthode de repérage des termes tant qu'elle reste déterministe et testée.

## Hors périmètre

Tout appel payant à un modèle, chat hébergé. Comptes pour les agents, clés d'API, écriture dans le graphe, historique des conversations, recherche vectorielle, avis médical personnel.
