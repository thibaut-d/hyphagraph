# ALG-10 | Testing the generality of pain table extraction

## Locked design

Keep the ALG-09 reader and fixtures as the regression baseline. In the shared scorer only, compare the explicit SD column when present. Its absence still implies the mean column. No changes to the earlier score. No study-specific handlers.

Before reading new articles, freeze this protocol, the two readers, scorer and context check. Use all eight articles below in the stated order, including unusable inputs. Europe PMC title searches for acupuncture and either "low back pain" or "neck pain", with randomized or randomised, excluding protocol and meta-analysis in titles, open access, 2015–2025. First four per condition after excluding reviews, correspondence, imagery alone and healthy volunteers. No outcome-based substitutions.

- Lumbar: PMC12432643, PMC12410419, PMC12149192, PMC12271432.
- Cervical: PMC10745119, PMC10945396, PMC9305463, PMC7598807.

Count printed arm-level pain intensity VAS or numerical rating (NRS/NPRS) mean and SD pairs explicitly identified by table, including baseline and repeats. Exclude other symptoms, changes, composites, contrasts, pooled groups, intervals, medians and methods-only dispersion from the strict denominator. Keep ambiguous cases separate. Record the reference before opening reader output. Compare source, table, one-based expanded grid addresses and both numbers exactly. Report unsupported and incorrect candidates even outside the strict reference. Never use candidates in consensus or clinical decisions.

Assess structural recovery separately from interpretation. Each candidate requires verification of arm, visit, instrument, unit and outcome. Test language-model assistance as a small offline feasibility exercise using source spans proposed by the session model, never numbers or treatment conclusions. Match exact spans deterministically against a named location and source fingerprint. No semantic sign-off, automatic acceptance or independent model accuracy claim.

## First run and amendment

The original frozen comparison (`9b79495`) produced eight exact matches against 10 for ALG-09. Both missed all six later measures. The preliminary 25-row reference (SHA-256 bdabc51d25d9341e1f73c88c684f4fffc7bf024a49c43cfd61251a5d43c6c945) omitted two eligible baseline pairs from Hong Table 1. Both readers surfaced them. Verified both addresses and appended the two rows after viewing results. Retain the published reversal of group order for these means between Tables 1 and 3. Report the amended 27-row denominator for both readers. No estimates are transferred between tables.

Post-test repair: preserve time rows below scale headings, read a first statistical header row inside tbody under tight conditions, follow table-footnote scale definitions and support a split parenthesized SD beneath one merged group heading. These changes recover 27/27 in replay. This is development data.

## Second lock

Before reading the next four consecutive lumbar reports from the same search (PMC11060228, PMC10980909, PMC11191944, PMC10671479), freeze the repaired reader. Repeat the same strict protocol. Record raw readings from every table before running both readers. Keep the two runs separate. No further tuning on this set.
