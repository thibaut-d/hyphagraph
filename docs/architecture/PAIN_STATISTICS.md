# ALG-14 | Local statistical evidence and masked table selection

## Prospective lock

Evaluate the same JATS tables twice. Both selectors use the ALG-13 masked packet and the same strict Layout schema and ALG-14 scoped validator. One selector uses fixed rules (`scripts.select_pain_maps`), the other is the current Codex session choosing regions and literal quotes. They can differ in selected cells, visit and group axes, instrument and cited text. Neither can supply a result, unit, effect, sample size or score. Do not interpret this comparison as a general model evaluation. No paid API request, patient data, graph update or deployment.

### Roster

Europe PMC title search for acupuncture, pain and randomized/randomised, abstract VAS, NRS or visual analog/analogue scale, open access. Exclude protocols, reviews, meta-analyses and retraction titles. Searches returned 16 (2023–25) and 23 (2018–22). Remove prior ALG articles, explicit nonrandomized, economic or secondary reports, healthy volunteer and electronic shoe studies by metadata. Keep all 16 below in order regardless of availability, outcome, statistical format or table layout. No replacement.

- 2023–25: PMC10449141, PMC12227939, PMC12121775, PMC12303989, PMC12453036, PMC12682433.
- 2018–22: PMC6084088, PMC6304674, PMC6886190, PMC6935824, PMC7131997, PMC7731605, PMC7994087, PMC8232932, PMC8488730, PMC9364130.

### Procedure

1. Test the statistical rules against synthetic counterexamples and the previous 12 development articles only. Freeze code and roster before downloading the new JATS sources from PMC OAI.
2. Generate both maps from the same masked data before inspecting unmasked tables. Freeze maps, then separately transcribe printed reference cells before opening reader results. Keep rejected cases. No post-test adjustments on this set. This session provides both assisted layouts and a provisional reference. Independent adjudication remains unavailable.
3. Reuse ALG-13 eligibility. Count table coordinates, not independent samples. Include arm-specific point-in-time pain intensity VAS or numerical pain ratings (NRS/NPRS) with an explicit table mean and SD definition, including repeated occurrences. Exclude changes, between-group contrasts, per-protocol subsets, pooled or whole samples, other outcomes and ambiguous dispersion. Preserve source group label minus n. Use baseline for an explicit baseline, pre-treatment or zero week, otherwise preserve visit number or unit and time. Keep screening separate.
4. Score correct numeric candidates, group plus visit plus numbers, post-baseline, missed, held and unsupported cells. Report literal label agreement separately from accepted population classification. Report the count of mixed interval cells in this new set independently of the earlier development replay. No automated comparisons or independent counting are authorized.
