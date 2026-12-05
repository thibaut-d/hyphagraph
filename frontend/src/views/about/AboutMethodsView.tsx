import type { ReactNode } from "react";
import { Box, Link, Paper, Stack, Typography, alpha, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";

import { siteDisplayName } from "../../config/site";
import { AboutTitle, SectionTitle } from "../../components/about/AboutBlocks";
import { RESULT_ROLES } from "../../components/about/roles";

const svgStyle = { width: "100%", height: "auto", display: "block" } as const;

/** Published works cited on this page. */
const REFS = {
  lewis: { label: "Lewis et al., NeurIPS 2020", url: "https://arxiv.org/abs/2005.11401" },
  karpukhin: { label: "Karpukhin et al., EMNLP 2020", url: "https://aclanthology.org/2020.emnlp-main.550/" },
  xiong: { label: "Xiong et al., Findings of ACL 2024", url: "https://aclanthology.org/2024.findings-acl.372/" },
  shao: { label: "Shao et al., NAACL 2024", url: "https://aclanthology.org/2024.naacl-long.347/" },
  edge: { label: "Edge et al., 2024", url: "https://arxiv.org/abs/2404.16130" },
  han: { label: "Han et al., RAG vs. GraphRAG", url: "https://arxiv.org/abs/2502.11371" },
  rdf: { label: "W3C, RDF 1.1", url: "https://www.w3.org/TR/rdf11-concepts/" },
  nary: { label: "W3C, n-ary relations", url: "https://www.w3.org/TR/swbp-n-aryRelations/" },
  neo4j: { label: "Neo4j, data modelling", url: "https://neo4j.com/docs/getting-started/data-modeling/modeling-designs/" },
  semmeddb: { label: "SemMedDB, Kilicoglu et al. 2012", url: "https://pubmed.ncbi.nlm.nih.gov/23044550/" },
  monarch: { label: "Monarch Initiative, 2024", url: "https://pubmed.ncbi.nlm.nih.gov/38000386/" },
  battiston: { label: "Battiston et al., Nature Physics 2021", url: "https://doi.org/10.1038/s41567-021-01371-4" },
  luo: { label: "Luo et al., HyperGraphRAG, NeurIPS 2025", url: "https://proceedings.neurips.cc/paper_files/paper/2025/file/df55ee6e59f8ac4a625219e11fe9ddba-Paper-Conference.pdf" },
  lien: { label: "Lien et al., HyperRAG, 2026", url: "https://arxiv.org/abs/2602.14470" },
};
type RefKey = keyof typeof REFS;

function Cite({ refs }: { refs: RefKey[] }) {
  return (
    <Typography component="p" sx={{ mt: 1.5, fontSize: 13, color: "text.secondary" }}>
      {refs.map((key, i) => (
        <span key={key}>
          {i > 0 && " · "}
          <Link href={REFS[key].url} target="_blank" rel="noopener noreferrer" color="inherit">
            {REFS[key].label}
          </Link>
        </span>
      ))}
    </Typography>
  );
}

function Caveat({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <Box sx={{ mt: 2, p: 1.75, borderRadius: 2, bgcolor: alpha(theme.palette.warning.main, 0.12), fontWeight: 600 }}>{children}</Box>
  );
}

/** A two-column block: a drawing and its short explanation. */
function Method({ id, title, drawing, children, refs }: { id: string; title: string; drawing: ReactNode; children: ReactNode; refs: RefKey[] }) {
  return (
    <Box component="section" aria-labelledby={id}>
      <SectionTitle id={id}>{title}</SectionTitle>
      <Paper sx={{ p: { xs: 2.5, md: 3.5 }, mt: 2, display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,4fr) minmax(0,6fr)" }, gap: { xs: 2, md: 4 }, alignItems: "center" }}>
        <Box sx={{ maxWidth: 380, width: "100%", mx: "auto" }}>{drawing}</Box>
        <Box sx={{ minWidth: 0, fontSize: 17, "& p": { m: 0, mb: 1 } }}>
          {children}
          <Cite refs={refs} />
        </Box>
      </Paper>
    </Box>
  );
}

/** From a model answering alone to a structured result: four stops. */
function SpectrumDrawing() {
  const theme = useTheme();
  const { t } = useTranslation();
  const ink = theme.palette.text.primary;
  const stops = [
    { x: 85, label: t("about.methods.stop_model", "Model alone"), color: theme.palette.text.secondary },
    { x: 228, label: "RAG", color: "#2B7DE0" },
    { x: 372, label: "GraphRAG", color: "#7551FF" },
    { x: 515, label: t("about.methods.stop_hyper", "Hypergraph"), color: theme.palette.success.main },
  ];
  return (
    <svg viewBox="0 0 600 150" style={svgStyle} role="img" aria-label={t("about.methods.spectrum_alt", "Four approaches, from a model answering from memory to structured results")}>
      <path d="M85 60H515" stroke={ink} strokeWidth={3} />
      
      {stops.map((s) => (
        <g key={s.x}>
          <circle cx={s.x} cy={60} r={22} fill={s.color} />
          <text x={s.x} y={112} textAnchor="middle" fontSize={19} fontWeight={800} fill={ink}>
            {s.label}
          </text>
        </g>
      ))}
      <text x={85} y={140} textAnchor="middle" fontSize={15} fill={theme.palette.text.secondary}>
        {t("about.methods.spectrum_memory", "memory")}
      </text>
      <text x={515} y={140} textAnchor="middle" fontSize={15} fill={theme.palette.text.secondary}>
        {t("about.methods.spectrum_structured", "whole results")}
      </text>
    </svg>
  );
}

function RagDrawing() {
  const theme = useTheme();
  const { t } = useTranslation();
  const ink = theme.palette.text.primary;
  const boxes = [
    { x: 10, label: t("about.methods.rag_question", "Question") },
    { x: 140, label: t("about.methods.rag_sources", "Sources") },
    { x: 270, label: t("about.methods.rag_answer", "Answer") },
  ];
  return (
    <svg viewBox="0 0 380 110" style={svgStyle} aria-hidden="true">
      {boxes.map((b, i) => (
        <g key={b.x}>
          <rect x={b.x} y={25} width={100} height={60} rx={10} fill={i === 1 ? alpha("#2B7DE0", 0.15) : theme.palette.background.paper} stroke={i === 1 ? "#2B7DE0" : ink} strokeWidth={2.5} />
          <text x={b.x + 50} y={61} textAnchor="middle" fontSize={16} fontWeight={700} fill={ink}>
            {b.label}
          </text>
          {i < 2 && <path d={`M${b.x + 104} 55h22m-8 -7l8 7-8 7`} fill="none" stroke={ink} strokeWidth={2.5} />}
        </g>
      ))}
    </svg>
  );
}

function SimilarityDrawing() {
  const theme = useTheme();
  const muted = alpha(theme.palette.text.secondary, 0.45);
  const pts = [
    [60, 40], [90, 120], [130, 70], [250, 30], [300, 110], [330, 60], [200, 130], [40, 90],
  ];
  const near = [[175, 62], [205, 88], [190, 45]];
  return (
    <svg viewBox="0 0 380 160" style={svgStyle} aria-hidden="true">
      <circle cx={190} cy={70} r={46} fill={alpha("#2B7DE0", 0.1)} stroke="#2B7DE0" strokeWidth={2} strokeDasharray="5 5" />
      {pts.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x - 8} y={y - 10} width={16} height={20} rx={2} fill={muted} />
      ))}
      {near.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x - 8} y={y - 10} width={16} height={20} rx={2} fill="#F5C518" stroke={theme.palette.text.primary} strokeWidth={1.5} />
      ))}
      <path d="M190 70l-8 -8M190 70l8 8M190 70l8 -8M190 70l-8 8" stroke="#2B7DE0" strokeWidth={3} />
    </svg>
  );
}

function WebDrawing() {
  const theme = useTheme();
  const ink = theme.palette.text.primary;
  return (
    <svg viewBox="0 0 380 150" style={svgStyle} aria-hidden="true">
      {[20, 60, 100].map((y, i) => (
        <g key={y}>
          <rect x={20 + i * 14} y={y - 10} width={90} height={34} rx={5} fill={theme.palette.background.paper} stroke={ink} strokeWidth={2} />
          <path d={`M${32 + i * 14} ${y + 2}h60M${32 + i * 14} ${y + 12}h40`} stroke={theme.palette.text.secondary} strokeWidth={3} />
          <path d={`M${114 + i * 14} ${y + 7}L250 75`} stroke={ink} strokeWidth={2} strokeDasharray="5 4" />
        </g>
      ))}
      <rect x={254} y={35} width={90} height={80} rx={6} fill={alpha(theme.palette.success.main, 0.12)} stroke={theme.palette.success.main} strokeWidth={3} />
      <path d="M268 58h60M268 74h60M268 90h40" stroke={ink} strokeWidth={3} />
    </svg>
  );
}

function GraphRagDrawing() {
  const theme = useTheme();
  const ink = theme.palette.text.primary;
  const groups = [
    { color: "#7551FF", nodes: [[70, 50], [110, 30], [120, 80], [60, 100]] },
    { color: "#E0682B", nodes: [[250, 40], [300, 60], [270, 100], [320, 110]] },
  ];
  const edges = [
    [70, 50, 110, 30], [110, 30, 120, 80], [120, 80, 60, 100], [70, 50, 120, 80],
    [250, 40, 300, 60], [300, 60, 270, 100], [270, 100, 320, 110], [120, 80, 250, 40],
  ];
  return (
    <svg viewBox="0 0 380 140" style={svgStyle} aria-hidden="true">
      {groups.map((g) => (
        <ellipse key={g.color} cx={g.nodes.reduce((a, n) => a + n[0], 0) / 4} cy={68} rx={62} ry={58} fill={alpha(g.color, 0.1)} />
      ))}
      {edges.map(([x1, y1, x2, y2]) => (
        <path key={`${x1}${y1}${x2}${y2}`} d={`M${x1} ${y1}L${x2} ${y2}`} stroke={ink} strokeWidth={2} />
      ))}
      {groups.flatMap((g) => g.nodes.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={11} fill={g.color} />))}
    </svg>
  );
}

/** Triple, property graph, intermediate node: three ways to store knowledge. */
function ModelDrawing({ kind }: { kind: "triple" | "property" | "nary" }) {
  const theme = useTheme();
  const ink = theme.palette.text.primary;
  const node = (x: number, y: number, color: string, r = 16) => <circle cx={x} cy={y} r={r} fill={color} />;
  return (
    <svg viewBox="0 0 220 120" style={svgStyle} aria-hidden="true">
      {kind === "triple" && (
        <>
          <path d="M50 60H170" stroke={ink} strokeWidth={3} />
          <path d="M160 52l10 8-10 8" fill="none" stroke={ink} strokeWidth={3} />
          {node(36, 60, "#2B7DE0", 20)}
          {node(186, 60, "#7551FF", 20)}
          <rect x={86} y={44} width={48} height={14} rx={3} fill={theme.palette.text.secondary} opacity={0.5} />
        </>
      )}
      {kind === "property" && (
        <>
          <path d="M60 40L160 40M60 40L110 95M160 40L110 95" stroke={ink} strokeWidth={3} />
          {node(60, 40, "#2B7DE0")}
          {node(160, 40, "#7551FF")}
          {node(110, 95, "#E0682B")}
          <rect x={70} y={6} width={28} height={12} rx={3} fill="#F5C518" />
          <rect x={150} y={64} width={28} height={12} rx={3} fill="#F5C518" />
        </>
      )}
      {kind === "nary" && (
        <>
          {RESULT_ROLES.map((role, i) => {
            const a = (i / RESULT_ROLES.length) * Math.PI * 2 - Math.PI / 2;
            const x = 110 + Math.cos(a) * 46;
            const y = 62 + Math.sin(a) * 46;
            return (
              <g key={role.id}>
                <path d={`M110 62L${x} ${y}`} stroke={ink} strokeWidth={2.5} />
                {node(x, y, role.color, 12)}
              </g>
            );
          })}
          <rect x={98} y={50} width={24} height={24} rx={4} fill={theme.palette.background.paper} stroke={ink} strokeWidth={3} />
        </>
      )}
    </svg>
  );
}

/** F1 in the medicine domain (Luo et al. 2025, table 2, "Overall" rows). */
const F1_MEDICINE = [
  { method: "GraphRAG", value: 17.6 },
  { method: "StandardRAG", value: 27.9 },
  { method: "HyperGraphRAG", value: 35.35 },
];

function F1Bars() {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const fr = i18n?.language === "fr";
  return (
    <Box role="img" aria-label={t("about.methods.f1_alt", "F1 out of 100: GraphRAG 17.6, StandardRAG 27.9, HyperGraphRAG 35.35")} sx={{ display: "grid", gap: 1.25 }}>
      {F1_MEDICINE.map((row) => (
        <Box key={row.method} sx={{ display: "grid", gridTemplateColumns: "8.5em minmax(0,1fr) 3.5em", gap: 1, alignItems: "center" }}>
          <Typography sx={{ fontSize: 14, fontWeight: 700 }}>{row.method}</Typography>
          <Box sx={{ height: 18, bgcolor: "action.hover", borderRadius: 1 }}>
            <Box
              sx={{
                height: "100%",
                width: `${row.value}%`,
                borderRadius: 1,
                bgcolor: row.method === "HyperGraphRAG" ? theme.palette.success.main : alpha(theme.palette.text.secondary, 0.45),
              }}
            />
          </Box>
          <Typography sx={{ fontSize: 14, fontVariantNumeric: "tabular-nums", textAlign: "right" }}>
            {String(row.value).replace(".", fr ? "," : ".")}
          </Typography>
        </Box>
      ))}
      <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{t("about.methods.f1_scale", "F1, scale 0 to 100")}</Typography>
    </Box>
  );
}

/** "About", advanced chapter, page 1: retrieval and knowledge representation methods compared. */
export function AboutMethodsView() {
  const { t } = useTranslation();
  const site = siteDisplayName;

  const models = [
    { kind: "triple" as const, title: t("about.methods.triple_title", "Triples (RDF)"), text: t("about.methods.triple_text", "Subject → predicate → object, with a shared vocabulary. Precise, but one fact links two things.") },
    { kind: "property" as const, title: t("about.methods.property_title", "Property graph"), text: t("about.methods.property_text", "Nodes, typed links and properties (Neo4j). A link still joins two nodes.") },
    { kind: "nary" as const, title: t("about.methods.nary_title", "Intermediate node"), text: t("about.methods.nary_text", "An “observation” node gathers the participants. Valid, but each role is one more link to follow.") },
  ];

  return (
    <Stack spacing={{ xs: 5, md: 7 }} data-testid="about-methods">
      <Box>
        <AboutTitle
          lead={t("about.methods.lead", "Before answering, an AI can search passages, follow links in a graph, or read results that are already structured. That choice decides what the reader can check afterwards.")}
        >
          {t("about.methods.title", "Three ways to retrieve what a study says.")}
        </AboutTitle>
        <Paper sx={{ p: { xs: 2, md: 3 }, mt: 3 }}>
          <SpectrumDrawing />
        </Paper>
      </Box>

      <Method id="about-methods-rag" title={t("about.methods.rag_title", "RAG: look things up before answering")} drawing={<RagDrawing />} refs={["lewis"]}>
        <p>{t("about.methods.rag_p1", "A language model alone answers from what it learnt in training. It can give a plausible, confident and wrong answer.")}</p>
        <p>{t("about.methods.rag_p2", "Retrieval-augmented generation (RAG) fetches documents at question time and hands them to the model, without retraining it.")}</p>
        <Caveat>{t("about.methods.rag_caveat", "The gain depends on which sources are found, and on whether the answer stays faithful to them.")}</Caveat>
      </Method>

      <Method id="about-methods-similarity" title={t("about.methods.sim_title", "Searching by resemblance")} drawing={<SimilarityDrawing />} refs={["karpukhin", "xiong"]}>
        <p>{t("about.methods.sim_p1", "Passages and question become series of numbers (vectors). The closest passages are given to the AI.")}</p>
        <p>{t("about.methods.sim_p2", "MedRAG tested 41 combinations of corpus, search method and model on 7,663 medical questions: accuracy varies with every component.")}</p>
        <Caveat>{t("about.methods.sim_caveat", "A passage can talk about aquatic exercise and leave the comparison group out of view.")}</Caveat>
      </Method>

      <Method id="about-methods-web" title={t("about.methods.web_title", "On the Web: three pages, one trial")} drawing={<WebDrawing />} refs={["shao"]}>
        <p>{t("about.methods.web_p1", "Three pages repeating a conclusion can all go back to the same press release. They are not three studies.")}</p>
        <p>{t("about.methods.web_p2", "A thorough search varies its queries, goes back to the original works and looks for contrary results too.")}</p>
      </Method>

      <Method id="about-methods-graphrag" title={t("about.methods.graphrag_title", "GraphRAG: follow links, summarise themes")} drawing={<GraphRagDrawing />} refs={["edge", "han"]}>
        <p>{t("about.methods.graphrag_p1", "An AI builds a graph of the entities named in the texts, groups those often linked together, and summarises each group. It can answer questions on a whole corpus: “which themes come back?”.")}</p>
        <p>{t("about.methods.graphrag_p2", "Compared under one protocol, passage search and GraphRAG each win on different tasks; combining them does better.")}</p>
        <Caveat>{t("about.methods.graphrag_caveat", "An extracted link can be wrong, and a theme summary can drop a reservation: the passages must stay one click away.")}</Caveat>
      </Method>

      <Box component="section" aria-labelledby="about-methods-models">
        <SectionTitle id="about-methods-models">{t("about.methods.models_title", "Storing knowledge: three shapes")}</SectionTitle>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(3, minmax(0,1fr))" }, gap: 3, mt: 2 }}>
          {models.map((m) => (
            <Paper key={m.kind} sx={{ p: 3 }}>
              <Box sx={{ maxWidth: 220, mx: "auto" }}>
                <ModelDrawing kind={m.kind} />
              </Box>
              <Typography variant="h6" component="h3" sx={{ fontWeight: 800, mt: 1.5, lineHeight: 1.2 }}>
                {m.title}
              </Typography>
              <Typography sx={{ mt: 1, color: "text.secondary" }}>{m.text}</Typography>
            </Paper>
          ))}
        </Box>
        <Typography sx={{ mt: 2, color: "text.secondary" }}>
          {t("about.methods.models_note", "Biomedical graphs already use these shapes: SemMedDB extracts relations from PubMed, Monarch links phenotypes across species. Most work without generative AI.")}
        </Typography>
        <Cite refs={["rdf", "neo4j", "nary", "semmeddb", "monarch"]} />
      </Box>

      <Box component="section" aria-labelledby="about-methods-hyper">
        <SectionTitle id="about-methods-hyper">{t("about.methods.hyper_title", "The hyperedge: one link, every participant")}</SectionTitle>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(2, minmax(0,1fr))" }, gap: 3, mt: 2 }}>
          <Paper sx={{ p: { xs: 2.5, md: 3.5 }, fontSize: 17 }}>
            <Typography sx={{ fontSize: 17 }}>
              {t("about.methods.hyper_p1", "In a hypergraph, one edge can join any number of nodes. A result with five participants is one edge, not five links to reassemble.")}
            </Typography>
            <Typography sx={{ fontSize: 17, mt: 1 }}>
              {t("about.methods.hyper_p2", { defaultValue: "{{site}} adds a role to each participant, to tell the treatment from its comparator.", site })}
            </Typography>
            <Cite refs={["battiston", "lien"]} />
          </Paper>
          <Paper sx={{ p: { xs: 2.5, md: 3.5 } }}>
            <Typography sx={{ fontWeight: 800, mb: 0.5 }}>
              {t("about.methods.f1_title", "Questions on hypertension guidelines")}
            </Typography>
            <Typography sx={{ color: "text.secondary", fontSize: 14, mb: 2 }}>
              {t("about.methods.f1_lead", "HyperGraphRAG against passage RAG and GraphRAG, same questions.")}
            </Typography>
            <F1Bars />
            <Typography sx={{ mt: 1.5, fontSize: 14, color: "text.secondary" }}>
              {t("about.methods.f1_note", "F1 measures the words shared with a reference answer. Here, a classic GraphRAG does worse than plain RAG: a graph alone is not enough.")}
            </Typography>
            <Cite refs={["luo"]} />
          </Paper>
        </Box>
        <Caveat>{t("about.methods.hyper_caveat", { defaultValue: "These tests do not use clinical trials. What the hyperedge brings to {{site}} remains to be measured.", site })}</Caveat>
      </Box>

      <Paper sx={{ p: { xs: 3, md: 4 }, bgcolor: "primary.main", color: "primary.contrastText" }}>
        <Typography variant="h5" component="h2" sx={{ fontWeight: 800 }}>
          {t("about.methods.test_title", "How to check it")}
        </Typography>
        <Typography sx={{ mt: 1, fontSize: 17, maxWidth: "46em" }}>
          {t("about.methods.test_text", "Same question, same articles, same model: give the AI passages, then whole results, then whole results with the computation. Count the trials missed, the wrong comparators and the claims without a source.")}
        </Typography>
        <Link component={RouterLink} to="/about/project" sx={{ display: "inline-block", mt: 1.5, color: "inherit", fontWeight: 700 }}>
          {t("about.methods.test_link", "The proposed pilot →")}
        </Link>
      </Paper>
    </Stack>
  );
}
