# Roteiro de teste no Windows

Faça no notebook Windows antes de mandar para o professor (~10 min).

## Instalação
- [ ] Copie `SyncLab-Windows.zip` e extraia (botão direito → Extrair tudo).
- [ ] De preferência, extraia numa pasta com espaço e acento (ex.: `Área de Trabalho\Teste SO`).
- [ ] Abra `SyncLab\SyncLab.exe`. Se aparecer o SmartScreen: **Mais informações → Executar assim mesmo**.
- [ ] A janela abre com a barra lateral, a barra superior e o card de explicação.

## Simulação passo a passo
- [ ] Escolha **Simulação passo a passo** no topo.
- [ ] **Deadlock**: aperte **Fim**. Faixa vermelha "DEADLOCK: espera circular F0 → … → F0" e setas vermelhas na mesa.
- [ ] **Garçom**: aperte **Executar** (ou espaço). Anima até "Concluído".
- [ ] **Quebrada** (produtor-consumidor): troque a semente e aperte Enter. A execução muda; o `count` fica vermelho quando diverge.
- [ ] **Prioridade leitor**: ⏳ dos escritores cresce.
- [ ] Atalhos: ← e → mudam o passo; espaço executa/pausa; digitar no campo Semente **não** dispara esses atalhos.

## Execução real (C)
- [ ] Volte para **Execução real (C)**.
- [ ] Rode **cada uma das 8 versões** com **Rodar programa C** (ou Ctrl+Enter):
  - [ ] o console "Saída do programa C" vai mostrando o printf durante a execução;
  - [ ] ao terminar, a tela anima o que as threads reais fizeram.
- [ ] **Deadlock**: termina com "O programa C detectou DEADLOCK e encerrou." e o ciclo na mesa.
- [ ] **Parar**: rode **Grafo (detecção)** e aperte **Parar** logo em seguida. Aparece "Execução interrompida pelo usuário." e o botão volta a ser **Rodar de novo**.
- [ ] Rode o **Deadlock** e, enquanto roda, troque para outra versão. Não pode aparecer saída do programa antigo.

## Fechamento
- [ ] Rode o **Deadlock**, feche a janela no meio da execução.
- [ ] Abra o Gerenciador de Tarefas (Ctrl+Shift+Esc) e confirme que **não** ficou nenhum `jf_*.exe`, `pc_*.exe` ou `le_*.exe` rodando.
- [ ] Modo escuro do Windows (Configurações → Personalização → Cores → Escuro): o app acompanha o tema.

Se algo falhar, anote a versão, o modo e o que apareceu no console.
