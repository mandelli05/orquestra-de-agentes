/* Orquestra de Agentes · dados
   Quem toca, onde fica, o que faz e qual é o limite de cada um.
   Para mudar um texto, edite aqui. As etapas e os limites são os reais; o ritmo da cena é ilustrativo. */
(function () {
  'use strict';
  var ORQ = window.ORQ = window.ORQ || {};

  ORQ.BPM = 90;               /* batidas por minuto: tudo anda na batida (20 quadros de vídeo por batida) */
  ORQ.batida = 60 / ORQ.BPM;  /* segundos por batida */

  /* Ouro é só do que é humano: maestro, agulha, linha-mestra e botão de aprovação. Cada agente tem a própria cor. */
  ORQ.cor = {
    tinta: '#07080b', noite: '#12050a', vinho: '#3d0b19', vinhoVivo: '#7a1730', veludo: '#5a1023',
    ouro: '#dcab5e', ouroClaro: '#f6d596', ouroFundo: '#b9853a', brasa: '#ff6a3d', creme: '#f4f1ea',
    marfim: '#efe6d6', madeira: '#c89a63', madeiraEscura: '#6b4326', grafite: '#1b1a20', no: '#ff3b3b', frio: '#3fb0c6'
  };

  /* naipes = os grupos da orquestra, da esquerda para a direita */
  ORQ.naipes = [
    { id: 'rotina', nome: 'Rotina' },
    { id: 'criacao', nome: 'Criação' },
    { id: 'atendimento', nome: 'Atendimento' },
    { id: 'fiscal', nome: 'Fiscal' }
  ];

  /* fila 0 = frente, 1 = meio, 2 = fundo. angulo em graus: negativo = esquerda de quem assiste.
     faz, quando, etapas e limite aparecem no solo; no = o que ele diz quando para e chama uma pessoa */
  ORQ.agentes = [
    { id: 'cadastro', nome: 'Cadastrador de anúncios', curto: 'Cadastro', naipe: 'criacao', cor: '#ffc23c', fila: 0, angulo: -33, objeto: 'etiqueta',
      faz: 'Do link do produto ao anúncio em cinco marketplaces.',
      quando: 'sob demanda',
      etapas: ['Recebe o link do produto', 'Lê até 20 concorrentes', 'Escolhe as palavras-chave', 'Escreve um título por canal', 'Cadastra nos cinco canais'],
      limite: 'Fica em rascunho. Só publica com autorização.', no: 'Publicar? Só com autorização.' },
    { id: 'notas', nome: 'Fiscal de notas', curto: 'Notas', naipe: 'fiscal', cor: '#ff5c62', fila: 0, angulo: 33, objeto: 'nota',
      faz: 'Cancela a nota fiscal da venda que foi cancelada.',
      quando: 'todo dia, 8h47 e fim da tarde',
      etapas: ['Lista as vendas canceladas', 'Acha a nota no ERP', 'Confere cinco pontos', 'Cancela a nota'],
      limite: 'Empresa, status, cliente, valor e prazo. Um diferente e ele para.', no: 'O valor não bate.' },
    { id: 'prazos', nome: 'Vigia de prazos', curto: 'Prazos', naipe: 'rotina', cor: '#5da9ff', fila: 1, angulo: -52, objeto: 'relogio',
      faz: 'Acompanha a previsão de cada entrega e avisa antes de atrasar.',
      quando: 'dias úteis, 8h37',
      etapas: ['Abre os pedidos da loja', 'Lê status e previsão', 'Separa os atrasados', 'Alerta a equipe'],
      limite: 'Ele avisa. Quem resolve é a equipe.', no: 'Pedido atrasado. Quem resolve é a equipe.' },
    { id: 'imagens', nome: 'Designer de produto', curto: 'Imagens', naipe: 'criacao', cor: '#ff8a4c', fila: 1, angulo: -18, objeto: 'quadros',
      faz: 'Monta as dez imagens do anúncio a partir das fotos reais.',
      quando: 'quando o Cadastrador chama',
      etapas: ['Extrai as fotos reais', 'Limpa o fundo', 'Monta 10 artes', 'Confere e entrega'],
      limite: 'Não inventa foto nem promessa que o produto não tem.', no: 'Falta foto real do produto. Não invento.' },
    { id: 'whats', nome: 'Atendente do WhatsApp', curto: 'WhatsApp', naipe: 'atendimento', cor: '#2fc493', fila: 1, angulo: 18, objeto: 'balao',
      faz: 'Lê as mensagens novas e responde dúvidas de produto com o link certo.',
      quando: 'em rodadas, no horário da loja',
      etapas: ['Abre as conversas novas', 'Confere a última mensagem', 'Busca o produto no site', 'Responde com o link'],
      limite: 'Reclamação e caso duvidoso vão para a equipe.', no: 'Cliente insatisfeito. Isso é com gente.' },
    { id: 'reemissor', nome: 'Reemissor de notas', curto: 'Reemissão', naipe: 'fiscal', cor: '#f3ead6', fila: 1, angulo: 52, objeto: 'impressora',
      faz: 'Compara a nota com o pedido, corrige e emite de novo.',
      quando: 'sob demanda',
      etapas: ['Compara nota e pedido', 'Confere o cadastro', 'Monta o pedido de novo', 'Emite e espera a autorização'],
      limite: 'Não cancela nota sem um sim explícito.', no: 'Cancelar a nota antiga? Só com um sim.' },
    { id: 'carrinho', nome: 'Lembrete de carrinhos', curto: 'Carrinhos', naipe: 'rotina', cor: '#ff8fb8', fila: 2, angulo: -52, objeto: 'carrinho',
      faz: 'Lembra a equipe de recuperar os carrinhos abandonados.',
      quando: 'todo dia, 13h09',
      etapas: ['Chega o horário', 'Separa os carrinhos parados', 'Escreve o lembrete', 'Chama a equipe'],
      limite: 'Só lembra. Não manda mensagem para cliente.', no: 'Escrever para o cliente? Não sem gente.' },
    { id: 'reengaja', nome: 'E-mail de ofertas', curto: 'E-mail', naipe: 'rotina', cor: '#ab98ff', fila: 2, angulo: -31, objeto: 'carta',
      faz: 'Monta e envia o e-mail de ofertas para a base de clientes.',
      quando: 'segunda, quarta e sexta, 11h52',
      etapas: ['Monta o e-mail de ofertas', 'Revisa o texto', 'Envia em cópia oculta', 'Confirma a quantidade'],
      limite: 'Usa uma lista fixa, sempre em cópia oculta.', no: 'A lista mudou. Preciso de um sim.' },
    { id: 'fluxo', nome: 'Montador de vídeo', curto: 'Roteiro', naipe: 'criacao', cor: '#e07bff', fila: 2, angulo: -10.5, objeto: 'claquete',
      faz: 'Monta o fluxo de edição a partir das referências de estilo.',
      quando: 'sob demanda',
      etapas: ['Estuda as referências', 'Planeja as etapas', 'Escreve a skill de cada etapa', 'Testa num clipe curto'],
      limite: 'Nunca mexe no arquivo original.', no: 'Mexer no original? Não sem perguntar.' },
    { id: 'editor', nome: 'Editor de vídeo', curto: 'Edição', naipe: 'criacao', cor: '#8b93ff', fila: 2, angulo: 10.5, objeto: 'tesoura',
      faz: 'Corta silêncio, passa para a vertical e põe a legenda.',
      quando: 'sob demanda',
      etapas: ['Inspeciona o vídeo', 'Corta os silêncios', 'Passa para a vertical', 'Queima a legenda', 'Exporta o Reels'],
      limite: 'Nunca sobrescreve o original.', no: 'Salvar por cima do original? Não.' },
    { id: 'sac', nome: 'Agente de SAC', curto: 'SAC', naipe: 'atendimento', cor: '#93d95f', fila: 2, angulo: 31, objeto: 'fone',
      faz: 'Responde perguntas e pós-venda dentro dos marketplaces.',
      quando: 'a cada 30 minutos',
      etapas: ['Abre as perguntas', 'Lê a conversa inteira', 'Confere anúncio e pedido', 'Responde na plataforma'],
      limite: 'O que depende de decisão da loja fica com a loja.', no: 'Pediram reembolso. Quem decide é a loja.' },
    { id: 'estoque', nome: 'Transferência de estoque', curto: 'Estoque', naipe: 'fiscal', cor: '#45d0e3', fila: 2, angulo: 52, objeto: 'caixa',
      faz: 'Leva de volta para a loja certa os itens das notas canceladas.',
      quando: 'logo depois do Fiscal de notas',
      etapas: ['Vê o que foi cancelado', 'Monta o pedido entre lojas', 'Confere itens e total', 'Fatura a transferência'],
      limite: 'Só move item de nota realmente cancelada.', no: 'Item sem nota cancelada. Não movo.' }
  ];

  /* cada fila fica numa pilha de botões mais alta que a da frente */
  ORQ.RAIO = [3.0, 4.35, 5.75];
  ORQ.ALTURA = [.34, 1.02, 1.86];
  ORQ.indice = {};
  ORQ.agentes.forEach(function (a, i) {
    var r = ORQ.RAIO[a.fila], g = a.angulo * Math.PI / 180;
    a.i = i; ORQ.indice[a.id] = i;
    /* giro = rotação em Y para o agente olhar para o maestro, que fica na origem */
    a.lugar = { x: Math.sin(g) * r, y: ORQ.ALTURA[a.fila], z: -Math.cos(g) * r, giro: -g };
  });

  /* medidas da cena (1 unidade ~ 1 robô de largura). Y para cima; a câmera fica em +Z olhando para -Z, atrás do maestro */
  ORQ.CENA = {
    raioPalco: 7.45, raioPiso: 6.55,         /* o palco é um botão de costura gigante: piso em y = 0, borda até y = .24 */
    furos: [[-.98, -.98], [.98, -.98], [-.98, .98], [.98, .98]], raioFuro: .44,   /* x, z */
    podio: .12,                              /* altura em que o maestro pisa, no centro, sobre o X de linha */
    pilha: .68,                              /* raio do botão de cima de cada pilha, onde o robô fica */
    tapete: { x: 0, y: 7, z: -9.5, l: 10.6, a: 5.3 },   /* centro, largura e altura da tapeçaria */
    botao: { x: 0, y: 1.55, z: 5.6 },        /* onde o botão dourado de aprovação para quando sobe */
    viagem: 2                                /* batidas que uma tarefa leva do agente até virar ponto na tapeçaria */
  };

  /* os sistemas onde os agentes trabalham (aparecem bordados no bastidor, o aro de bordado) */
  ORQ.sistemas = [
    { id: 'zap', nome: 'WhatsApp' }, { id: 'ml', nome: 'Mercado Livre' }, { id: 'shopee', nome: 'Shopee' },
    { id: 'amazon', nome: 'Amazon' }, { id: 'magalu', nome: 'Magalu' }, { id: 'tiktok', nome: 'TikTok Shop' },
    { id: 'gmail', nome: 'Gmail' }, { id: 'loja', nome: 'Loja virtual' }, { id: 'erp', nome: 'ERP' }
  ];
  ORQ.sistema = {};
  ORQ.sistemas.forEach(function (s) { ORQ.sistema[s.id] = s; });

  /* os 20 agentes que fizeram esta cena */
  ORQ.estudio = { pesquisadores: 12, designers: 8 };
})();
