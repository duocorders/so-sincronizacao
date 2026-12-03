# Roteiro de teste no Windows

Faça no notebook Windows antes de mandar para o professor (~10 min).

## Instalação
- [ ] Copie `SyncLab-Windows.zip` e extraia (botão direito → Extrair tudo).
- [ ] De preferência, extraia numa pasta com espaço e acento (ex.: `Área de Trabalho\Teste SO`).
- [ ] Abra `SyncLab\SyncLab.exe`. Se aparecer o SmartScreen: **Mais informações → Executar assim mesmo**.
- [ ] A janela abre com a barra lateral, a barra superior e o card de explicação.

## Execução real (C)
- [ ] Antes de rodar, os botões Início/Voltar/Reproduzir/Avançar/Fim ficam desligados.
- [ ] Rode **cada uma das 8 versões** com **Rodar programa C** (ou Ctrl+Enter):
  - [ ] o console "Saída do programa C" vai mostrando o printf durante a execução;
  - [ ] ao terminar, a tela reproduz o que as threads reais fizeram;
  - [ ] ← e → mudam o evento; espaço reproduz/pausa.
- [ ] **Deadlock** e **Grafo**: terminam com "O programa C detectou DEADLOCK e encerrou." e o ciclo na mesa.
- [ ] **Parar**: rode **Deadlock** e aperte **Parar** antes dos 4 s. Aparece "Execução interrompida pelo usuário." e o botão volta a ser **Rodar de novo**. **Não** pode aparecer a faixa verde "Concluído".
- [ ] Rode o **Deadlock** e, enquanto roda, troque para outra versão. Não pode aparecer saída do programa antigo.

## Fechamento
- [ ] Rode o **Deadlock**, feche a janela no meio da execução.
- [ ] Abra o Gerenciador de Tarefas (Ctrl+Shift+Esc) e confirme que **não** ficou nenhum `jf_*.exe`, `pc_*.exe` ou `le_*.exe` rodando.
- [ ] Modo escuro do Windows (Configurações → Personalização → Cores → Escuro): o app acompanha o tema.

Se algo falhar, anote a versão, o modo e o que apareceu no console.
