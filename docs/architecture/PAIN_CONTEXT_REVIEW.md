# ALG-11 | Reviewing the meaning of extracted measurements

## Prospective protocol

Preserve the previous two readers. Freeze the offline audit, schema and this plan before retrieving the test tables. The holdout is the next four original intervention studies selected from the existing lumbar and cervical search metadata, excluding economic analyses, secondary reports and studies of complex combination interventions. Lumbar trial PMC9154191 and cervical trials PMC5513533, PMC7850897 and PMC4588355. Keep unavailable studies and publications with no eligible table in the report. No change to public interpretation, catalogue, inference or storage.

1. Retrieve JATS. Record table-level expectations separately before opening reader output. Reuse ALG-10 scoring: printed arm-level pain VAS or numerical rating observations with explicit mean and SD, including repeats. Exclude changes, between-group effects, other outcomes and intervals. Preserve ambiguous values separately. XML reading only.
2. Run the fixed ALG-10 baseline and ALG-11 numeric checks on identical inputs. Count exact pairs at both source coordinates, holds, omissions, unsupported candidates and exclusions. Compare on this set only. No fitting on the holdout.
3. Produce an offline evidence packet. A Codex session may extract literal definitions only. No generated numerical observations or clinical conclusions. Record a proposal per table before viewing the context audit. Keep contrary definitions and omit unavailable details. Require a matching SHA-256, PMCID, table and local axis, a named source location and verbatim text. Count complete, incomplete, excluded and conflicting interpretations separately. No interpretation is authorized for comparison, even if all evidence fields are populated.
4. Disclose same-session reference bias and the difference between confirmed text and semantic validation. No external API or paid model call. No independent adjudication is available.

## Development checks

[Jamali Table 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC11060228/#T2) distinguishes first session, last session and one-month follow-up. Preserve each visit definition. [Sotiropoulos](https://pmc.ncbi.nlm.nih.gov/articles/PMC12410419/) gives competing assignments for groups A–C across the methods and baseline table legend. [Pham](https://pmc.ncbi.nlm.nih.gov/articles/PMC12271432/) defines the four groups and the NRS range. [Park](https://pmc.ncbi.nlm.nih.gov/articles/PMC11191944/#T2) specifies parentheses for SD and brackets for quartiles. [Hwangbo](https://www.mdpi.com/2227-9032/11/22/2939) mentions joint range of motion and includes a general health scale. These known examples are regression checks only.

## First blind run and second lock

At commit 71b0001 the audit held every detected pair, including the six eligible pairs the old reader had found. It ignored the proposed pain-to-scale evidence for eligibility, skipped digit-leading groups and missed a caption-only NRS definition. Both also held two test statistics and eight EQ-5D VAS values unrelated to the target measure. Preserve original reports, proposals and references under tests/fixtures/alg11.

The diagnostic replay handles caption-defined single scales, digit-leading arms, test statistic columns, EQ-5D VAS, and explicit cited phrases connecting a scale to pain. These checks are opt-in. The ALG-10 default reader output remains unchanged. This replay retrieves 16/16 printed pairs. Only six have all five context fields from the original proposals. No assignments were authorized.

Second holdout: all three results of the same search strategy with the condition changed to shoulder pain (PMC11020276, PMC6165767, PMC6954538). Require an acupuncture randomized trial in the title, English randomized/randomised spellings, Europe PMC open access, 2015–2025, no explicit protocol or meta-analysis. No selection by table content, no post-test tuning. Evaluate ALG-10, context rules without proposals and the same rules with source-anchored proposals on identical inputs. Count ties and misses.
