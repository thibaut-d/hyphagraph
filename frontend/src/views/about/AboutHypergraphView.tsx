import type { ReactNode } from "react";
import { Box, Chip, Link, Paper, Stack, Typography, alpha, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";

import { siteDisplayName } from "../../config/site";
import { AboutTitle, SectionTitle } from "../../components/about/AboutBlocks";
import { RESULT_ROLES } from "../../components/about/roles";
import { computeReading, type Direction } from "../../components/about/scoreMath";

const CODE = "https://github.com/thibaut-d/hyphagraph/blob/main/backend";
const CODE_FILES = {
  schemas: { label: "llm/schemas.py", path: "app/llm/schemas.py" },
  claims: { label: "inference/claims.py", path: "app/services/inference/claims.py" },
  math: { label: "inference/math.py", path: "app/services/inference/math.py" },
  reviews: { label: "inference/review_overlap.py", path: "app/services/inference/review_overlap.py" },
  design: { label: "utils/study_design.py", path: "app/utils/study_design.py" },
  quality: { label: "utils/source_quality.py", path: "app/utils/source_quality.py" },
  rollup: { label: "inference/rollup.py", path: "app/services/inference/rollup.py" },
  domains: { label: "inference/domains.py", path: "app/services/inference/domains.py" },
  grid: { label: "data/outcome_domains.json", path: "data/outcome_domains.json" },
};
type CodeKey = keyof typeof CODE_FILES;

const mono = { fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" } as const;

function CodeLinks({ files }: { files: CodeKey[] }) {
  const { t } = useTranslation();
  return (
    <Typography component="p" sx={{ mt: 2, fontSize: 13, color: "text.secondary" }}>
      {t("about.hyper.code", "Code:")}{" "}
      {files.map((key, i) => (
        <span key={key}>
          {i > 0 && " · "}
          <Link href={`${CODE}/${CODE_FILES[key].path}`} target="_blank" rel="noopener noreferrer" color="inherit" sx={mono}>
            {CODE_FILES[key].label}
          </Link>
        </span>
      ))}
    </Typography>
  );
}

function Formula({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <Box sx={{ ...mono, fontSize: { xs: 15, md: 17 }, p: 1.5, borderRadius: 1.5, bgcolor: alpha(theme.palette.text.primary, 0.05), overflowWrap: "anywhere" }}>
      {children}
    </Box>
  );
}

function Caveat({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Box sx={{ mt: 2, p: 1.75, borderRadius: 2, bgcolor: alpha(theme.palette.warning.main, 0.12), fontWeight: 600 }}>{children}</Box>;
}

/** Two hyperedges sharing two vertices: results connect through shared entities. */
function HypergraphDrawing() {
  const theme = useTheme();
  const { t } = useTranslation();
  const ink = theme.palette.text.primary;
  const paper = theme.palette.background.paper;
  const green = theme.palette.success.main;
  const orange = "#E0682B";
  const v = (x: number, y: number, color: string, label: string, dy: number) => (
    <g>
      <circle cx={x} cy={y} r={12} fill={color} stroke={paper} strokeWidth={2} />
      <text x={x} y={y + dy} textAnchor="middle" fontSize={16} fontWeight={700} fill={ink} stroke={paper} strokeWidth={5} paintOrder="stroke" strokeLinejoin="round">
        {label}
      </text>
    </g>
  );
  return (
    <svg
      viewBox="0 0 600 330"
      style={{ width: "100%", height: "auto", display: "block" }}
      role="img"
      aria-label={t("about.hyper.drawing_alt", "Two results drawn as two hyperedges that share the vertices pain and fibromyalgia")}
    >
      <ellipse cx={205} cy={180} rx={180} ry={120} fill={alpha(green, 0.12)} stroke={green} strokeWidth={2.5} />
      <ellipse cx={395} cy={180} rx={180} ry={120} fill={alpha(orange, 0.1)} stroke={orange} strokeWidth={2.5} strokeDasharray="7 5" />
      {v(120, 100, RESULT_ROLES[1].color, t("about.hyper.v_water", "deep-water running"), 34)}
      {v(175, 248, RESULT_ROLES[2].color, t("about.hyper.v_land", "exercise on land"), 34)}
      {v(115, 170, RESULT_ROLES[0].color, t("about.hyper.v_women", "sedentary women"), 34)}
      {v(300, 130, RESULT_ROLES[3].color, t("about.hyper.v_pain", "pain"), -22)}
      {v(300, 230, "#5B6B8C", t("about.hyper.v_fibro", "fibromyalgia"), 34)}
      {v(480, 130, RESULT_ROLES[1].color, "Baduanjin", -22)}
      {v(470, 240, RESULT_ROLES[2].color, t("about.hyper.v_usual", "usual care"), 34)}
      <text x={30} y={34} fontSize={17} fontWeight={800} fill={green}>
        e₁ · Assis 2006
      </text>
      <text x={570} y={34} textAnchor="end" fontSize={17} fontWeight={800} fill={orange}>
        e₂ · {t("about.hyper.other_trial", "another trial, fictional")}
      </text>
    </svg>
  );
}

const REQUIRED: Array<{ kind: string; roles: string }> = [
  { kind: "treats", roles: "agent + target" },
  { kind: "causes, prevents", roles: "agent + (target | outcome)" },
  { kind: "increases_risk, decreases_risk", roles: "(agent | condition) + (target | outcome)" },
  { kind: "associated_with", roles: "target + (condition | population | outcome | …)" },
  { kind: "measures", roles: "measured_by + (target | outcome | condition)" },
  { kind: "diagnoses", roles: "measured_by + (target | condition)" },
  { kind: "biomarker_for", roles: "biomarker + (target | condition)" },
  { kind: "predicts", roles: "(agent | biomarker) + (target | outcome)" },
];

const QUALIFIERS = ["population", "control_group", "study_group", "dosage", "duration", "frequency", "severity", "location", "effect_size"];

const DOMAINS = ["pain", "tenderness", "fatigue", "sleep", "physical_function", "emotional_function", "cognition", "global_impression", "stiffness", "adverse_events", "disposition"];

/** Worked example of the vote: four findings on one claim. */
const EXAMPLE: Array<{ id: string; trust: number; confidence: number; direction: Direction }> = [
  { id: "A", trust: 0.8, confidence: 0.9, direction: 1 },
  { id: "B", trust: 0.75, confidence: 0.8, direction: 1 },
  { id: "C", trust: 0.65, confidence: 0.7, direction: -1 },
  { id: "D", trust: 0.5, confidence: 0.6, direction: 0 },
];

/** "About", advanced chapter, page 2: the data model and the computation rules of HyphaGraph. */
export function AboutHypergraphView() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const site = siteDisplayName;
  const fr = i18n?.language === "fr";
  const num = (v: number, digits = 2) => v.toFixed(digits).replace(".", fr ? "," : ".");
  const pct = (v: number) => `${Math.round(v * 100)}${fr ? " %" : "%"}`;

  const rows = EXAMPLE.map((s) => ({ ...s, weight: s.trust * s.confidence }));
  const reading = computeReading(rows);
  const total = rows.reduce((a, r) => a + r.weight, 0);
  const signed = rows.reduce((a, r) => a + r.weight * r.direction, 0);
  const absolute = rows.reduce((a, r) => a + r.weight * Math.abs(r.direction), 0);
  const sign = (d: Direction) => (d > 0 ? "+1" : d < 0 ? "−1" : "0");

  const vocabulary = [
    { term: t("about.hyper.v_entity", "Vertex = entity"), text: t("about.hyper.v_entity_text", "A concept: treatment, symptom, disease, population, instrument. Synonyms share one entity.") },
    { term: t("about.hyper.v_relation", "Hyperedge = relation"), text: t("about.hyper.v_relation_text", "One result of one source, with a type (treats, causes, measures… 17 types), a direction and a confidence.") },
    { term: t("about.hyper.v_role", "Role"), text: t("about.hyper.v_role_text", "What each entity does in the result: agent, target, condition, control_group, population, measured_by, duration…") },
    { term: t("about.hyper.v_source", "Source"), text: t("about.hyper.v_source_text", "The publication. Its trust comes from its design, venue, size and date (OCEBM and GRADE levels), unless a curator sets it.") },
    { term: t("about.hyper.v_statement", "Statement kind"), text: t("about.hyper.v_statement_text", "finding, background, hypothesis or methodology. Only findings vote.") },
  ];

  const levels = [
    { title: t("about.hyper.level_subtype_title", "Subtypes"), text: t("about.hyper.level_subtype_text", "Entities are linked by “is a kind of”. Reading a family adds up its members, with one line per member so their contradictions stay visible.") },
    { title: t("about.hyper.level_subgroup_title", "Subgroups"), text: t("about.hyper.level_subgroup_text", "A compound term is split into a head and a qualifier: “abdominal pain” = pain + location abdominal. Its findings are never pooled silently with plain pain.") },
    { title: t("about.hyper.level_domain_title", "Outcome domains"), text: t("about.hyper.level_domain_text", "Each outcome is linked to one domain of the OMERACT / IMMPACT grid. One study is one vote per domain. Questionnaires covering several domains are never counted; side effects are read as harms.") },
  ];

  const limits = [
    t("about.hyper.limit_effect", "The score is a weighted direction, not an effect size: it ignores how much the pain went down."),
    t("about.hyper.limit_groups", "A change inside one group is recognised from the wording of the finding (“the X group improved”): an unusual wording escapes the rule."),
    t("about.hyper.limit_comparator", "The comparator category is read from the names of the comparators (placebo, sham, waiting list…), or from the comparator written in the article when no entity was linked. A comparator missing from the abstract gives “not stated”."),
    t("about.hyper.limit_qualifiers", "Population, dose and duration are not part of the claim key: different populations can share one claim. They stay listed in its detail."),
    t("about.hyper.limit_trials", "Several publications of one trial count as several sources until they are linked to the trial."),
    t("about.hyper.limit_trust", "Source trust comes from the study design, not from a risk-of-bias assessment of each trial."),
  ];

  return (
    <Stack spacing={{ xs: 5, md: 7 }} data-testid="about-hypergraph">
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,5fr) minmax(0,6fr)" }, gap: { xs: 3, md: 5 }, alignItems: "center" }}>
        <AboutTitle
          lead={t("about.hyper.lead", { defaultValue: "The data model and computation rules of HyphaGraph, the engine behind {{site}}. Each rule links to the code that applies it.", site })}
        >
          {t("about.hyper.title", "One result, one hyperedge. One computation, written rules.")}
        </AboutTitle>
        <Paper sx={{ p: { xs: 1.5, md: 2.5 } }}>
          <HypergraphDrawing />
        </Paper>
      </Box>

      {/* 1. Model */}
      <Box component="section" aria-labelledby="about-hyper-model">
        <SectionTitle id="about-hyper-model">{t("about.hyper.model_title", "1. Vertices and hyperedges")}</SectionTitle>
        <Typography sx={{ fontSize: 17, mb: 2, maxWidth: "46em" }}>
          {t("about.hyper.model_lead", "A hypergraph H = (V, E) has vertices V and hyperedges E. A hyperedge can join any number of vertices. Here, each vertex in a hyperedge also carries a role.")}
        </Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1fr) minmax(0,1fr)" }, gap: 3 }}>
          <Paper sx={{ p: { xs: 2.5, md: 3 } }}>
            <Box component="dl" sx={{ m: 0, display: "grid", gap: 1.75 }}>
              {vocabulary.map((v) => (
                <Box key={v.term}>
                  <Typography component="dt" sx={{ fontWeight: 800 }}>
                    {v.term}
                  </Typography>
                  <Typography component="dd" sx={{ m: 0, color: "text.secondary" }}>
                    {v.text}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Paper>
          <Paper sx={{ p: { xs: 2.5, md: 3 } }}>
            <Typography sx={{ fontWeight: 700, color: "text.secondary", fontSize: 15, mb: 1 }}>
              {t("about.hyper.record_title", "The hyperedge e₁, as recorded (example)")}
            </Typography>
            <Box component="pre" data-testid="about-hyper-record" sx={{ ...mono, m: 0, fontSize: { xs: 13, md: 14.5 }, lineHeight: 1.7, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              {[
                "type        treats",
                `agent       ${t("about.hyper.v_water", "deep-water running")}`,
                `target      ${t("about.hyper.v_pain", "pain")}`,
                `control     ${t("about.hyper.v_land", "exercise on land")}`,
                `population  ${t("about.hyper.v_women", "sedentary women")}`,
                `condition   ${t("about.hyper.v_fibro", "fibromyalgia")}`,
                `duration    ${t("about.hyper.r_weeks", "15 weeks")}`,
                "──────────",
                `source      Assis 2006 · ${t("about.hyper.r_rct", "randomised trial")}`,
                `direction   neutral (${t("about.hyper.r_no_diff", "no difference between groups")})`,
                `statement   finding · ${t("about.hyper.r_passage", "+ the source passage")}`,
              ].join("\n")}
            </Box>
          </Paper>
        </Box>
        <CodeLinks files={["schemas", "quality"]} />
      </Box>

      {/* 2. Required roles */}
      <Box component="section" aria-labelledby="about-hyper-roles">
        <SectionTitle id="about-hyper-roles">{t("about.hyper.roles_title", "2. Each type requires its roles")}</SectionTitle>
        <Typography sx={{ fontSize: 17, mb: 2, maxWidth: "46em" }}>
          {t("about.hyper.roles_lead", "A relation missing a required role is rejected at extraction (observational types are filed as “other”). Other roles only qualify the result.")}
        </Typography>
        <Paper sx={{ p: { xs: 1.5, md: 2.5 }, overflowX: "auto" }}>
          <Box component="table" sx={{ borderCollapse: "collapse", width: "100%", minWidth: 480, "& th, & td": { textAlign: "left", py: 1, px: 1.5, borderBottom: 1, borderColor: "divider" }, "& td": mono }}>
            <thead>
              <tr>
                <Typography component="th" sx={{ fontWeight: 800 }}>{t("about.hyper.col_type", "Type")}</Typography>
                <Typography component="th" sx={{ fontWeight: 800 }}>{t("about.hyper.col_required", "Required roles")}</Typography>
              </tr>
            </thead>
            <tbody>
              {REQUIRED.map((r) => (
                <tr key={r.kind}>
                  <td>{r.kind}</td>
                  <td>{r.roles}</td>
                </tr>
              ))}
            </tbody>
          </Box>
        </Paper>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center", mt: 2 }}>
          <Typography sx={{ fontWeight: 700, mr: 0.5 }}>{t("about.hyper.qualifiers", "Qualifying roles:")}</Typography>
          {QUALIFIERS.map((q) => (
            <Chip key={q} label={q} size="small" variant="outlined" sx={mono} />
          ))}
        </Box>
        <CodeLinks files={["schemas", "claims"]} />
      </Box>

      {/* 3. Claim key */}
      <Box component="section" aria-labelledby="about-hyper-claim">
        <SectionTitle id="about-hyper-claim">{t("about.hyper.claim_title", "3. From relations to a claim")}</SectionTitle>
        <Typography sx={{ fontSize: 17, mb: 2, maxWidth: "46em" }}>
          {t("about.hyper.claim_lead", "Relations from every source that assert the same thing form one claim. Two relations assert the same thing when they share this key:")}
        </Typography>
        <Paper sx={{ p: { xs: 2.5, md: 3 } }}>
          <Formula>{t("about.hyper.f_key", "key = type + entities in the required roles + condition + comparator category")}</Formula>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(3, minmax(0,1fr))" }, gap: 2, mt: 2.5 }} data-testid="about-hyper-comparators">
            {[
              { id: "placebo", title: t("about.hyper.cmp_placebo", "Placebo"), text: t("about.hyper.cmp_placebo_text", "Every comparator is inactive: placebo, sham, vehicle, waiting list, no treatment.") },
              { id: "active", title: t("about.hyper.cmp_active", "Active"), text: t("about.hyper.cmp_active_text", "Another treatment, usual care included.") },
              { id: "unspecified", title: t("about.hyper.cmp_unspecified", "Not stated"), text: t("about.hyper.cmp_unspecified_text", "No comparator recorded in the relation.") },
            ].map((c) => (
              <Box key={c.id} sx={{ p: 2, borderRadius: 2, border: 2, borderColor: alpha(RESULT_ROLES[2].color, 0.6) }}>
                <Typography sx={{ ...mono, fontSize: 13, color: "text.secondary" }}>treats(Baduanjin → {t("about.hyper.v_pain", "pain")}) vs</Typography>
                <Typography sx={{ fontWeight: 800, fontSize: 18 }}>{c.title}</Typography>
                <Typography sx={{ color: "text.secondary", mt: 0.5 }}>{c.text}</Typography>
              </Box>
            ))}
          </Box>
          <Typography sx={{ mt: 2 }}>
            {t("about.hyper.claim_three", "Three comparator categories, three claims: “better than placebo” and “no better than exercise” are never averaged together.")}
          </Typography>
        </Paper>
        <CodeLinks files={["claims"]} />
      </Box>

      {/* 4. The vote */}
      <Box component="section" aria-labelledby="about-hyper-vote">
        <SectionTitle id="about-hyper-vote">{t("about.hyper.vote_title", "4. The vote")}</SectionTitle>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1fr) minmax(0,1fr)" }, gap: 3 }}>
          <Paper sx={{ p: { xs: 2.5, md: 3 }, display: "grid", gap: 1.25, alignContent: "start" }}>
            <Formula>{t("about.hyper.f_c", "c = +1 supports · 0 neutral · −1 contradicts")}</Formula>
            <Formula>{t("about.hyper.f_w", "w = source trust × relation confidence")}</Formula>
            <Formula>{t("about.hyper.f_score", "score = Σ w·c / Σ w ∈ [−1, 1]")}</Formula>
            <Formula>{t("about.hyper.f_conf", "confidence = 1 − e^(−Σ w)")}</Formula>
            <Formula>{t("about.hyper.f_dis", "disagreement = 1 − |Σ w·c| / Σ w·|c|")}</Formula>
            <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5, display: "grid", gap: 0.75, color: "text.secondary" }}>
              <li>{t("about.hyper.vote_once", "One source, one vote per direction: a finding repeated in an article counts once, with its strongest weight.")}</li>
              <li>{t("about.hyper.vote_context", "Background, hypothesis and methodology statements stay attached, with w = 0.")}</li>
              <li>{t("about.hyper.vote_within", "A change measured inside one group (before/after) is not a comparison with the control: w × 0.5.")}</li>
              <li>{t("about.hyper.vote_default", "Unknown trust or confidence: 0.5.")}</li>
              <li>{t("about.hyper.vote_neutral", "A neutral finding pulls the score towards 0 but adds no disagreement.")}</li>
              <li>{t("about.hyper.vote_saturation", "Confidence saturates: Σw = 1 gives 63%, 2 gives 86%, 3 gives 95%.")}</li>
            </Box>
          </Paper>
          <Paper sx={{ p: { xs: 2.5, md: 3 } }}>
            <Typography sx={{ fontWeight: 700, color: "text.secondary", fontSize: 15, mb: 1 }}>{t("about.hyper.example_title", "Worked example: four findings on one claim")}</Typography>
            <Box sx={{ overflowX: "auto" }}>
              <Box component="table" data-testid="about-hyper-example" sx={{ borderCollapse: "collapse", width: "100%", minWidth: 340, fontVariantNumeric: "tabular-nums", "& th, & td": { textAlign: "right", py: 0.75, px: 1, borderBottom: 1, borderColor: "divider" }, "& th:first-of-type, & td:first-of-type": { textAlign: "left" } }}>
                <thead>
                  <tr>
                    <th>{t("about.hyper.col_source", "Source")}</th>
                    <th>{t("about.hyper.col_trust", "trust")}</th>
                    <th>{t("about.hyper.col_conf", "conf.")}</th>
                    <th>w</th>
                    <th>c</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>{r.id}</td>
                      <td>{num(r.trust)}</td>
                      <td>{num(r.confidence)}</td>
                      <td>{num(r.weight, 3)}</td>
                      <td>{sign(r.direction)}</td>
                    </tr>
                  ))}
                </tbody>
              </Box>
            </Box>
            <Box sx={{ ...mono, mt: 2, fontSize: 14.5, lineHeight: 1.9 }}>
              <div>Σw = {num(total, 3)} · Σw·c = {num(signed, 3)} · Σw·|c| = {num(absolute, 3)}</div>
              <div>
                score = {num(signed, 3)} / {num(total, 3)} = <b>{num(reading.score ?? 0)}</b>
              </div>
              <div>
                confidence = 1 − e^(−{num(total, 3)}) = <b>{pct(reading.confidence)}</b>
              </div>
              <div>
                disagreement = 1 − {num(signed, 3)} / {num(absolute, 3)} = <b>{pct(reading.disagreement)}</b>
              </div>
            </Box>
          </Paper>
        </Box>
        <CodeLinks files={["claims", "math"]} />
      </Box>

      {/* 5. Reviews */}
      <Box component="section" aria-labelledby="about-hyper-reviews">
        <SectionTitle id="about-hyper-reviews">{t("about.hyper.reviews_title", "5. Reviews do not count their trials twice")}</SectionTitle>
        <Typography sx={{ fontSize: 17, mb: 2, maxWidth: "46em" }}>
          {t("about.hyper.reviews_lead", "Successive reviews on one question pool largely the same trials. When a claim has a systematic review or a meta-analysis:")}
        </Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(3, minmax(0,1fr))" }, gap: 3 }}>
          {[
            { n: 1, text: t("about.hyper.reviews_pool", "All its reviews make one vote, as heavy as its heaviest review. Its position is the mean of the reviews' positions, weighted by method and size.") },
            { n: 2, text: t("about.hyper.reviews_after", "Primary studies published after the latest review vote on their own: no review can include them.") },
            { n: 3, text: t("about.hyper.reviews_before", "Earlier primary studies are set aside, assumed covered, and shown as agreeing or disagreeing with the reviews.") },
          ].map((s) => (
            <Paper key={s.n} sx={{ p: 3, borderTop: 6, borderColor: "success.main" }}>
              <Typography sx={{ fontSize: 34, fontWeight: 800, lineHeight: 1, color: "success.main" }}>{s.n}</Typography>
              <Typography sx={{ mt: 1 }}>{s.text}</Typography>
            </Paper>
          ))}
        </Box>
        <Paper sx={{ p: { xs: 2.5, md: 3 }, mt: 3, display: "grid", gap: 1.25 }}>
          <Typography sx={{ fontWeight: 700 }}>{t("about.hyper.review_weight", "Weight of a review among the reviews of a claim")}</Typography>
          <Formula>{t("about.hyper.f_method", "method = 1 + 0.5·risk of bias assessed + 0.5·GRADE + 0.25·meta-analysis")}</Formula>
          <Formula>{t("about.hyper.f_size", "size = 0.5 + log₁₀(1 + included studies) / 2, bounded to [0.5, 1.5]")}</Formula>
          <Formula>{t("about.hyper.f_weight", "weight = method × size · narrative review: 0.25 · withdrawn: 0")}</Formula>
          <Typography sx={{ color: "text.secondary" }}>
            {t("about.hyper.review_contested", "Contested: at least two reviews, and both the weight in favour and the weight against reach 25% of the reviews' weight. The pooled vote then counts as mixed.")}
          </Typography>
        </Paper>
        <CodeLinks files={["reviews", "design"]} />
      </Box>

      {/* 6. Levels */}
      <Box component="section" aria-labelledby="about-hyper-levels">
        <SectionTitle id="about-hyper-levels">{t("about.hyper.levels_title", "6. Reading at several levels")}</SectionTitle>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(3, minmax(0,1fr))" }, gap: 3 }}>
          {levels.map((l) => (
            <Paper key={l.title} sx={{ p: 3 }}>
              <Typography variant="h6" component="h3" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
                {l.title}
              </Typography>
              <Typography sx={{ mt: 1, color: "text.secondary" }}>{l.text}</Typography>
            </Paper>
          ))}
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 2 }} aria-label={t("about.hyper.domains_label", "Outcome domains")}>
          {DOMAINS.map((d) => (
            <Chip key={d} label={t(`domain.name.${d}`, d.replace("_", " "))} size="small" sx={{ bgcolor: alpha(theme.palette.primary.main, 0.1) }} />
          ))}
        </Box>
        <CodeLinks files={["rollup", "domains", "grid"]} />
      </Box>

      {/* 7. Traceable */}
      <Paper component="section" aria-labelledby="about-hyper-trace" sx={{ p: { xs: 3, md: 4 }, bgcolor: "primary.main", color: "primary.contrastText" }}>
        <Typography id="about-hyper-trace" variant="h4" component="h2" sx={{ fontWeight: 800, letterSpacing: "-0.02em" }}>
          {t("about.hyper.trace_title", "7. Traceable and reversible")}
        </Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(3, minmax(0,1fr))" }, gap: 3, mt: 2.5 }}>
          {[
            t("about.hyper.trace_revisions", "Every change creates a new revision; earlier ones are kept."),
            t("about.hyper.trace_merges", "Every merge of synonyms is recorded and can be undone."),
            t("about.hyper.trace_deterministic", "The computation uses no AI: the same data always give the same figures."),
          ].map((text) => (
            <Typography key={text} sx={{ borderTop: 3, borderColor: "currentColor", pt: 1.5, fontSize: 17 }}>
              {text}
            </Typography>
          ))}
        </Box>
      </Paper>

      {/* Limits */}
      <Paper component="section" aria-labelledby="about-hyper-limits" sx={{ p: { xs: 3, md: 4 }, bgcolor: alpha(theme.palette.error.main, 0.1), boxShadow: "none" }}>
        <Typography id="about-hyper-limits" variant="h4" component="h2" sx={{ fontWeight: 800, letterSpacing: "-0.02em", color: "error.main" }}>
          {t("about.hyper.limits_title", "Limits of the model")}
        </Typography>
        <Box component="ul" sx={{ mt: 2, mb: 0, pl: 2.5, display: "grid", gap: 1, fontSize: 17 }}>
          {limits.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </Box>
        <Caveat>{t("about.hyper.limits_pilot", "These limits are the first workstreams of the proposed pilot.")}</Caveat>
      </Paper>
    </Stack>
  );
}
