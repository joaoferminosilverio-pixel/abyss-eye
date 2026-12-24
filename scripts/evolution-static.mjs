import { readFileSync, writeFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
const findings = [];
const checks = [];
const add = (area, status, detail, action = "") => {
  checks.push({ area, status, detail, action });
  if (status !== "PASS") findings.push({ area, status, detail, action });
};
const has = (pattern) => pattern.test(html);

add("Estrutura HTML", has(/<!doctype html>/i) ? "PASS" : "FAIL",
  has(/<!doctype html>/i) ? "Doctype encontrado." : "Doctype ausente.");
add("Renderização Three.js", has(/WebGLRenderer/) && has(/requestAnimationFrame/)
  ? "PASS" : "FAIL", "Verifica renderer WebGL e loop de animação.");
add("Textura da íris", has(/makeIrisTexture/) ? "PASS" : "WARN",
  has(/makeIrisTexture/) ? "Função de textura procedural localizada." : "Não foi encontrada makeIrisTexture.",
  "Revisar fibras radiais, anel limbal, collarette e estabilidade entre reconstruções.");
add("Íris e limites de olhar", has(/irisGroup\.position/) && has(/clamp\(/)
  ? "PASS" : "WARN", "Procura posicionamento e limites explícitos da íris.",
  "Validar extremos esquerdo/direito e superior/inferior; a íris não deve invadir esclera nem atravessar pálpebras.");
add("Geometria das pálpebras", has(/updateLid/) && has(/updateLidEdge/)
  ? "PASS" : "WARN", "Procura atualização separada da superfície e borda das pálpebras.",
  "Verificar oclusão durante piscadas e movimentos extremos; observar qualquer visão do interior do globo.");
add("Câmera", has(/getUserMedia/) && has(/playsinline/)
  ? "PASS" : "WARN", "Procura captura de câmera e configuração mobile.",
  "Testar permissão negada, câmera ocupada, troca de câmera e encerramento do stream.");
add("Desempenho mobile", has(/MOBILE_GPU/) && has(/devicePixelRatio/)
  ? "PASS" : "WARN", "Procura caminho de otimização mobile e controle de pixel ratio.",
  "Medir FPS, memória e temperatura em sessões longas no Android; evitar aumentar resolução sem medição.");
add("Acessibilidade e estado da página", has(/aria-live/) ? "PASS" : "WARN",
  "Verifica anúncio acessível do estado da câmera.",
  "Garantir que controles tenham rótulos claros e status legível sem depender apenas de cor.");
add("Retomada/pausa da aba", has(/visibilitychange/)
  ? "PASS" : "WARN", "Verifica tratamento de aba em segundo plano.",
  "Pausar renderização quando a página ficar oculta e retomar sem duplicar loops.");
add("Tratamento de erros", /catch\s*\([^)]*\)\s*\{\s*\}/.test(html)
  ? "WARN" : "PASS", "Procura blocos catch vazios.",
  "Registrar erros relevantes na interface sem expor dados privados.");

const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(m => m[1]);
const duplicates = ids.filter((id, i) => ids.indexOf(id) !== i);
add("IDs HTML", duplicates.length ? "WARN" : "PASS",
  duplicates.length ? "IDs duplicados: " + [...new Set(duplicates)].join(", ") : "Nenhum ID duplicado detectado.");

const moduleScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(m => /type=["']module["']/.test(m[1]));
if (moduleScripts.length) {
  writeFileSync("/tmp/abyss-evolution-check.mjs", moduleScripts.map(m => m[2]).join("\n"));
  const { spawnSync } = await import("node:child_process");
  const result = spawnSync(process.execPath, ["--check", "/tmp/abyss-evolution-check.mjs"], { encoding: "utf8" });
  add("Sintaxe JavaScript", result.status === 0 ? "PASS" : "FAIL",
    result.status === 0 ? "O parser do Node aceitou o módulo inline." : (result.stderr || result.stdout).trim());
} else {
  add("Sintaxe JavaScript", "FAIL", "Nenhum script type=module encontrado.");
}

const priority = { FAIL: 0, WARN: 1, PASS: 2 };
findings.sort((a, b) => priority[a.status] - priority[b.status]);
const lines = [
  "# Evolution — relatório de inspeção estática",
  "",
  "> Gerado sem API externa e sem custo de modelo. É uma análise heurística do código-fonte; não executa o app, não testa a câmera e não substitui validação visual em dispositivos.",
  "",
  "## Resumo",
  "",
  `- Verificações: ${checks.length}`,
  `- Falhas: ${checks.filter(x => x.status === "FAIL").length}`,
  `- Pontos para revisão: ${checks.filter(x => x.status === "WARN").length}`,
  `- Aprovadas: ${checks.filter(x => x.status === "PASS").length}`,
  "",
  "## Pontos de atenção priorizados",
  ""
];
if (!findings.length) lines.push("Nenhum alerta heurístico encontrado nesta execução. Isso não comprova funcionamento visual ou em dispositivos.");
else findings.forEach((f, i) => {
  lines.push(`${i + 1}. **[${f.status}] ${f.area}** — ${f.detail}`);
  if (f.action) lines.push("   - Próxima revisão: " + f.action);
});
lines.push("", "## Verificações completas", "", "| Área | Estado | Resultado |", "|---|---|---|");
for (const c of checks) lines.push(`| ${c.area} | ${c.status} | ${c.detail.replace(/\|/g, "/")} |`);
lines.push("", "## Limitações", "", "- Não há inferência visual nem medição real de FPS nesta automação.");
lines.push("- Não altera arquivos, não cria commits de código do app e não publica deploys.");
lines.push("- Recomendações sobre pálpebras, tracking e materiais precisam ser confirmadas no preview, em celular e desktop.");
writeFileSync("evolution-report.md", lines.join("\n") + "\n");
console.log(lines.join("\n"));
