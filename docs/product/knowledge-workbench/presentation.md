# Present the Evidence Workbench

The portable site starts at the French knowledge home. It uses the same React
views and local fixtures as the development preview. No account, server,
database or model key is needed. It demonstrates a workflow. It does not
establish clinical validity, reviewer independence or time savings.

## Prepare the file

With the existing frontend dependencies installed, run from the repository root:

```sh
npm --prefix frontend run build:demo
```

Open `frontend/dist-demo/HyphaGraph.html` in a browser with JavaScript enabled.
Only that file is needed. Use a full browser because attachment viewers can
disable scripts. The page embeds the fonts and excerpts. Opening a linked
paper on its publisher's site requires connectivity. There is no background
API connection. The app's normal build and deployment are separate.

## A short presentation

1. Pick **Peut-on recommander l’acupuncture ?**. Show that the same question
   leads to four tasks without requiring a profile or account.
2. **Lire la position de la HAS** opens the practitioner view. Point out the
   issuer, country, date, linked source and separate unvalidated draft.
3. Return via **Accueil**, then choose **Explorer les preuves**. Open the
   excerpt for Zhang (AC2), show the quoted passage and close it. In
   **Hypergraphe**, switch from **Relations** to **Sources**. AC2 stays
   selected. The shared reports show why three reviews are not three
   independent collections of trials.
4. Return to the question and choose **Contribuer**. Open **Documenter cette
   question** to show where a source can be attached. Use sample material
   only. Never enter patient data.
5. Open **Relire** in the workshop. Show the difference between checking the
   wording of a card and comparing two readings. All decisions are local
   simulations, including any apparent publication.
6. If time permits, return to **Accueil** and search for **ImageNet**. The
   same workspace also supports measurements and protocol comparisons.

The circular arrow asks for confirmation before reloading. Reloading returns
to the French home and discards session drafts and decisions. Browser-saved
graphs and theme preferences are separate and can persist where local storage
is available. A browser without storage cannot save graphs.

## Verify the artifact

With the existing E2E dependencies and Chromium installed, run
`node e2e/check-demo.mjs`, or add `--chrome` for installed Chrome. This
standalone check bypasses the normal database-backed E2E setup. It opens the
built file offline at phone and desktop widths, checks all four entries,
the AC2 excerpt link and selection, browser Back, language, theme, cancellation
and restart. It fails on page errors or HTTP requests. It does not validate
external publications or replace an independent evaluation.
