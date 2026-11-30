# Negresco Tools — estratégia de entregas integradas (D1)
Aprovada pelo proprietário nesta conversa, 30/11/2026. Mantém integralmente os gates e fases do plano mestre #167. Baseline 06805e386d4e7319c4caf0e87f8f26cf314e213d; Core 236/236 Linux e 235/236 Windows, combined 430/430 e 429/430; AppContainer é a única falha nessas matrizes. Visual 46344116729: guardas de cinco testes da biblioteca passaram nos dois OS; reconciliação Reader passou. F4.09A encerra a sequência de micro-otimizações sintéticas, não a F4 real.
## Frentes e prioridade indicativa
- Produto 45%: entregas verticais, fluxo de uso e integração.
- Inteligência 25%: reaproveitar snapshots, diagnóstico e projeções por setor.
- Segurança 20%: gates nativos e revisão independente, sem afrouxar políticas.
- Desempenho 10%: otimizar somente gargalos medidos.
Percentuais são orientação, não progresso nem garantia de trabalho simultâneo. Frentes independentes podem avançar em commits testáveis; não alegar agentes paralelos sem execução.
## D1: Biblioteca → Diagnóstico compartilhado
Selecionar uma revisão da biblioteca e abrir seu diagnóstico no Histórico, com a identidade exata e observações do mesmo snapshot persistido no laboratório, sem escolher automaticamente revisão definitiva ou reclassificar. A interface recebe apenas dados estáticos projetados na geração da demonstração. O estado de seleção é local à sessão; ao voltar, a biblioteca reinicia seus filtros. Preservação de filtros pode ser avaliada em entrega futura. Critérios: paridade de ID/estado/evidência, navegação real em browser, recusa operacional inalterada, guarda visual atualizada, CI e revisão de usabilidade. Implementação publicada, homologação pendente.
## Próximas entregas maiores
D2: metadados/categoria/proveniência e diagnóstico de dependências verificáveis em corpus controlado. D3: fluxo integrado para preparação de workspace e plano sem escrita, somente no domínio autorizado. Ordem condicionada à auditoria de componentes existentes e critérios de segurança. Segurança: Linux identidade/sandbox estrita, Windows negação nativa explícita, evidência independente, root handle, transporte autenticado e autorização de release permanecem bloqueados. Desktop real, Ubuntu24 e assinatura também pendentes. Não autoriza merge, release, IPC operacional, leitura real de mods ou escrita.
