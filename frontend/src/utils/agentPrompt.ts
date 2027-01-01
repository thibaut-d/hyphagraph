/** The prompt a visitor gives to their own assistant: see docs/ideas/discuter-avec-son-ia.md. */
export type AgentLanguage = "fr" | "en";

const agentUrl = (path: string, params: Record<string, string>) =>
  `${window.location.origin}/api/agent${path}?${new URLSearchParams(params).toString().replace(/\+/g, "%20")}`;

/** Absolute: an assistant has no other way to know the site. */
export const dossierUrl = (question: string, lang: AgentLanguage) => agentUrl("/dossier", { q: question, lang });

const PROMPTS: Record<AgentLanguage, (question: string, file: string, guide: string) => string> = {
  fr: (question, file, guide) => `Aide-moi à répondre à cette question avec les données publiques d'AlgiaGraph, une base d'études sur la douleur : « ${question} »

Commence par ce dossier : ${file}
Mode d'emploi : ${guide}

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
- Si une fiche te semble incomplète ou incohérente, explique-moi pourquoi. Prépare un signalement avec la fiche, le problème et le passage ou la référence à l'appui, puis donne-moi son lien « Signaler un problème ». Je relirai et j'enverrai moi-même.
`,
  en: (question, file, guide) => `Help me answer this question with the public data of AlgiaGraph, a base of studies on pain: "${question}"

Start with this file: ${file}
Guide: ${guide}

To read these addresses, use in this order:
1. curl or Python, if you have a terminal;
2. otherwise, or if that fails, your web page reader;
3. a browser as a last resort, because it is slow.
Move to the next one without asking me. If everything fails, say so and make nothing up.

To answer:
- Cite the AlgiaGraph link of every statement taken from the base.
- Mark separately what comes from your own knowledge or elsewhere.
- Show the disagreements between studies, the population and the comparator.
- A result missing from the base does not prove that no study exists.
- Give no personal medical advice.
- If a record seems incomplete or inconsistent, explain why to me. Prepare a report with the record, the problem and the passage or reference supporting it, then give me its "Report a problem" link. I will check it and send it myself.
`,
};

export function agentPrompt(question: string, lang: AgentLanguage): string {
  return PROMPTS[lang](question, dossierUrl(question, lang), agentUrl("", { lang }));
}
