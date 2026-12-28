# Orquestra de Agentes

[![Doze robôs em forma de carretel de linha, ligados por fios à agulha de uma pessoa](docs/capa.jpg)](https://mandelli05.github.io/orquestra-de-agentes/)

**[Abrir a peça](https://mandelli05.github.io/orquestra-de-agentes/)** · funciona no celular e no computador, sem instalar nada · [ver o vídeo de 20 segundos](https://mandelli05.github.io/orquestra-de-agentes/docs/orquestra-de-agentes-20s.mp4)

Cuido de 12 agentes de IA que trabalham para uma empresa de aviamentos: linha, botão, agulha.

Esta cena em 3D mostra como eu organizo esse trabalho: quem faz o quê, quem passa para quem, quantos andam ao mesmo tempo e, principalmente, a hora em que um agente para e chama uma pessoa.

O cliente vê o bordado. Aqui você vê o avesso.

## Como ler a cena

| Na cena | No trabalho |
| --- | --- |
| Carretel de linha | Um agente, com uma função só |
| Fio | O trabalho desse agente andando |
| Conta que corre no fio | Uma tarefa passando de um agente para outro |
| Aro de bordar | O sistema em uso, o horário ou o resultado de uma conferência |
| Nó vermelho | Algo saiu do combinado: o agente parou e chamou uma pessoa |
| Botão dourado | Um passo sem volta, esperando um sim |
| Tapeçaria no fundo | O registro ao vivo: quem trabalhou, quando e onde parou |
| Pessoa com a agulha | Quem rege: dá a entrada, decide e responde pelo resultado |

![Um agente deu nó: só ele para, e a decisão aparece para uma pessoa](docs/no.jpg)

## A regra da casa

O que dá para desfazer, o agente faz sozinho. O que não dá só anda depois de uma conferência ou do sim de uma pessoa. Na dúvida, ele para e chama.

Um exemplo: o Fiscal de notas faz cinco conferências antes de cancelar uma nota fiscal (empresa, status, cliente, valor e prazo). Se uma não bate, ele para, o fio dá um nó e a decisão sobe para uma pessoa. Os outros onze continuam.

## Os 12 agentes

| Agente | O que faz | Quando roda | Onde ele para |
| --- | --- | --- | --- |
| Vigia de prazos | Acompanha a previsão de cada entrega e avisa antes de atrasar | Dias úteis, 8h37 | Ele avisa. Quem resolve é a equipe |
| Lembrete de carrinhos | Lembra a equipe de recuperar os carrinhos abandonados | Todo dia, 13h09 | Só lembra. Não manda mensagem para cliente |
| E-mail de ofertas | Monta e envia o e-mail de ofertas para a base de clientes | Segunda, quarta e sexta, 11h52 | Usa uma lista fixa, sempre em cópia oculta |
| Cadastrador de anúncios | Do link do produto ao anúncio em cinco marketplaces | Sob demanda | Fica em rascunho. Só publica com autorização |
| Designer de produto | Monta as dez imagens do anúncio a partir das fotos reais | Quando o Cadastrador chama | Não inventa foto nem promessa que o produto não tem |
| Montador de vídeo | Monta o fluxo de edição a partir das referências de estilo | Sob demanda | Nunca mexe no arquivo original |
| Editor de vídeo | Corta silêncio, passa para a vertical e põe a legenda | Sob demanda | Nunca sobrescreve o original |
| Atendente do WhatsApp | Lê as mensagens novas e responde dúvidas de produto com o link certo | Em rodadas, no horário da loja | Reclamação e caso duvidoso vão para a equipe |
| Agente de SAC | Responde perguntas e pós-venda dentro dos marketplaces | A cada 30 minutos | O que depende de decisão da loja fica com a loja |
| Fiscal de notas | Cancela a nota fiscal da venda que foi cancelada | Todo dia, 8h47 e fim da tarde | Cinco conferências. Uma diferente e ele para |
| Reemissor de notas | Compara a nota com o pedido, corrige e emite de novo | Sob demanda | Não cancela nota sem um sim explícito |
| Transferência de estoque | Leva de volta para a loja certa os itens das notas canceladas | Logo depois do Fiscal de notas | Só move item de nota realmente cancelada |

![Um agente de perto, com as etapas, o horário e o limite dele](docs/agente.jpg)

## Os fluxos

Cada fluxo usa um jeito diferente de orquestrar. Na cena, vários correm ao mesmo tempo.

| Fluxo | Padrão | O que acontece |
| --- | --- | --- |
| Produto novo | Em paralelo, com aprovação | O Cadastrador pesquisa enquanto o Designer monta as imagens. Com o sim de uma pessoa, o anúncio vai para cinco canais |
| Deu nó | Trava de segurança | O valor da nota não bate. O Fiscal para e chama uma pessoa. Os outros continuam |
| Venda cancelada | Em cadeia, com conferência | O Fiscal confere cinco pontos, cancela a nota e passa os itens para o agente de estoque |
| Cliente chamou | Atendimento em paralelo | WhatsApp e marketplaces ao mesmo tempo. O caso duvidoso vai para a equipe |
| Rotina do dia | Tarefas agendadas | Cada um entra na sua hora |
| Vídeo para Reels | Passagem de bastão | O Montador define as etapas e o Editor executa |
| Bastidores | Abrir e juntar (fan-out, fan-in) | A história de como esta cena foi feita |

## O que dá para fazer

- **Passar o dedo ou o mouse nos fios.** Cada fio é uma corda e toca a nota do agente.
- **Tocar num agente.** Ele vem para perto e mostra as etapas, o horário e o limite dele.
- **Dar um nó.** Escolha um agente, veja ele parar e decida o que fazer. Os outros seguem.
- **Todos juntos.** Os doze tocam ao mesmo tempo e o bordado escreve uma frase.
- **Reger.** Você pega a agulha: passe perto de um agente e ele toca. Gesto mais vivo, som mais forte.
- **Virar o bordado.** De um lado, o que o cliente vê. Do outro, os fios.
- **No teclado:** Espaço pausa, M liga o som, T chama todos juntos, Esc volta, setas trocam de agente.
- **Movimento calmo:** segue a preferência do aparelho e também liga por um botão.

![Os doze agentes trabalhando ao mesmo tempo](docs/todos.jpg)

## Como funciona por dentro

- **Sem build.** HTML, CSS e JavaScript simples, com [three.js](https://threejs.org).
- **Um motor de eventos.** O arquivo `js/regente.js` lê as partituras dos fluxos e avisa o que aconteceu, na batida. Imagem, som, tapeçaria e textos só reagem a esses avisos: nada se mexe sem um evento por trás.
- **Tudo é feito por código.** Não há modelo 3D pronto nem arquivo de áudio. Os robôs, os fios e o bordado são geometria e shader. A música é calculada no navegador, a partir do trabalho dos agentes.
- **A parada é só do ramo afetado.** Quando um agente dá nó, os outros fluxos continuam.
- **Adapta ao aparelho.** A qualidade sobe e desce sozinha. Sem 3D, a página vira uma versão em texto.

| Arquivo | Papel |
| --- | --- |
| `js/dados.js` | Os 12 agentes: nome, cor, etapas, horário e limite. Para mudar um texto, comece aqui |
| `js/regente.js` | As partituras dos fluxos e o motor de eventos |
| `js/robos.js` | Os carretéis vivos e o gesto de cada um |
| `js/linhas.js` | Os fios, os nós e as contas |
| `js/tapecaria.js` | O registro bordado, frente e avesso |
| `js/maestro.js` | A pessoa que rege |
| `js/palco.js`, `js/luz.js`, `js/render.js` | O palco, a luz e o acabamento da imagem |
| `js/botao.js`, `js/aros.js` | O botão de aprovação e os aros de bordar |
| `js/som.js` | A música |
| `js/cinema.js` | A câmera, a abertura e o roteiro do vídeo |
| `js/interface.js`, `js/principal.js` | Os controles, os gestos e o relógio |

### Rodar no seu computador

```bash
git clone https://github.com/mandelli05/orquestra-de-agentes.git
cd orquestra-de-agentes
python -m http.server 8000
```

Depois abra `http://localhost:8000`. A primeira carga precisa de internet, para baixar o three.js e as fontes.

## Como foi feita

A cena também saiu de agentes. Doze pesquisaram referências, cada um com um assunto: arquitetura multiagente, visualização de agentes, WebGL, luz, linha e bordado, interação, personagens, câmera, som, painéis de controle, LinkedIn e desempenho. Oito desenharam e construíram as partes. Eu fui regendo.

## O que é real e o que é encenação

Os agentes, as etapas e os limites são os reais. O ritmo é acelerado, os casos são encenados e a cena não está ligada aos sistemas da empresa. Não há dado de cliente, número de nota nem valor.

## Referências

Sobre orquestração:

- [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents), Anthropic
- [How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system), Anthropic
- [AI agent orchestration patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns), Microsoft
- [Towards a science of scaling agent systems](https://research.google/blog/towards-a-science-of-scaling-agent-systems-when-and-why-agent-systems-work/), Google Research
- [Why do multi-agent LLM systems fail?](https://arxiv.org/html/2503.13657v3), artigo
- [OrchVis: hierarchical multi-agent orchestration for human oversight](https://arxiv.org/html/2510.24937v1), artigo

Sobre a cena:

- [Conductor](https://experiments.withgoogle.com/conductor) e [Semi-Conductor](https://experiments.withgoogle.com/semi-conductor), Google Experiments
- [Shaping light: volumetric lighting](https://blog.maximeheckel.com/posts/shaping-light-volumetric-lighting-with-post-processing-and-raymarching/), Maxime Heckel
- [Audio scheduling](https://web.dev/articles/audio-scheduling), web.dev

## Créditos

[three.js](https://threejs.org) (MIT). Fontes Instrument Serif, Plus Jakarta Sans e JetBrains Mono (SIL Open Font License), pelo Google Fonts.

Feito por **Matheus Mandelli**, engenheiro de IA · [LinkedIn](https://www.linkedin.com/in/matheusmandelli) · [Portfólio](https://mandelli05.github.io)
