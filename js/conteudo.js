// Conteúdo público de SEO: guias, textos das regiões e a página de planos.
// Usado pelo build (páginas pré-geradas) e pelo app, para o texto ser o mesmo nas duas versões.
// Regra: nada aqui cita número, preço ou dado de fornecedor específico. Preços vêm de js/config.js (PLANS).
import { PLANS, SITE } from './config.js';
import { icon as ico } from './visual.js';

const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (v = '') => String(v ?? '').replace(/[&<>"']/g, (c) => ENT[c]);

// Preposição certa antes do nome da região ("no Brás", "na 25 de Março").
export const regiaoPrep = (nome) => (/^(25 de Março|Santa Ifigênia)$/.test(nome) ? 'na' : 'no');

// Nomes das regiões de SP usados em links de texto (o banco guarda o slug).
export const REGIAO_NOME = { 'bras': 'Brás', '25-de-marco': '25 de Março', 'bom-retiro': 'Bom Retiro', 'pari': 'Pari', 'santa-ifigenia': 'Santa Ifigênia' };

// Textos próprios das regiões comerciais de São Paulo (chave = slug da região no banco).
export const REGIAO_TEXTO = {
  'bras': 'O Brás é um dos bairros de comércio atacadista mais conhecidos de São Paulo. Concentra lojas de roupas, calçados, acessórios e outros produtos voltados para quem revende, e muitas delas atendem lojistas de todo o país.',
  'bom-retiro': 'O Bom Retiro tem tradição na confecção e no comércio de moda. Muitas lojas da região trabalham com peças para revenda, em diferentes faixas de preço e estilos.',
  '25-de-marco': 'A Rua 25 de Março e o entorno são conhecidos pelo comércio atacadista de variados produtos. É um dos pontos mais procurados por quem compra para revender no centro da cidade.',
  'pari': 'O Pari fica perto de outros polos de atacado da capital e tem lojas de produtos variados para revenda. É uma opção para comparar fornecedores sem sair da região central.',
  'santa-ifigenia': 'A Santa Ifigênia e o centro de São Paulo reúnem comércio atacadista e varejista em diversos segmentos. Vale comparar fornecedores da região com os de outros bairros antes de comprar.',
};

// Guias públicos. Cada guia tem seções com parágrafos e itens de lista.
export const GUIAS = [
  {
    slug: 'guia-pratico-25-de-marco',
    title: 'Guia prático da 25 de Março | Como chegar e o que saber',
    description: 'Como chegar à 25 de Março de aeroportos e rodoviárias, dicas de segurança, como planejar a compra e onde sacar dinheiro.',
    h1: 'Guia prático da 25 de Março',
    intro: 'Com este guia você vai saber se localizar em um dos principais polos de venda do Brasil, não depender de ninguém para fazer suas compras e perder a insegurança de ir para a 25 de Março.',
    sections: [
      {
        h2: 'Como chegar na 25 de Março',
        paragraphs: ['A 25 de Março é uma única rua localizada no centro histórico da cidade de São Paulo, não é um bairro como muitos pensam. A região da 25 de Março são todas as ruas próximas que também possuem o mesmo ramo de comércio.'],
        image: { src: '/img/guias/25-de-marco-rua.webp', width: 698, height: 531, alt: 'Placa da Rua 25 de Março, na Rua Vinte e Cinco de Março, com pedestres e barracas no centro de São Paulo', caption: 'Placa da Rua 25 de Março, na Rua Vinte e Cinco de Março.' },
      },
      {
        h2: 'Aeroportos',
        paragraphs: ['Existem dois principais aeroportos próximos: o aeroporto de Congonhas e o aeroporto de Guarulhos. Tempo de chegada dos aeroportos até a 25 de Março:'],
        list: ['Do aeroporto de Guarulhos até a região da 25 de Março, o tempo é de 1 hora em média.', 'Do aeroporto de Congonhas até a região da 25 de Março, o tempo é de 40 minutos em média.'],
        image: { src: '/img/guias/25-de-marco-aeroporto.webp', width: 709, height: 537, alt: 'Passageiro observando a pista de um aeroporto por uma janela de vidro', caption: 'Congonhas e Guarulhos são os aeroportos mais próximos.' },
      },
      {
        h2: 'Rodoviárias',
        paragraphs: ['Existem duas principais rodoviárias próximas: a rodoviária do Tietê e a rodoviária da Barra Funda.'],
        list: ['Da rodoviária do Tietê até a região da 25 de Março, o tempo é de 20 minutos em média.', 'Da rodoviária da Barra Funda até a região da 25 de Março, o tempo é de 25 minutos em média.'],
        image: { src: '/img/guias/25-de-marco-rodoviaria.webp', width: 697, height: 548, alt: 'Ônibus de viagem estacionado em uma plataforma de rodoviária', caption: 'Tietê e Barra Funda são as rodoviárias mais próximas.' },
      },
      { h2: 'Dicas de segurança', paragraphs: ['Temos 7 dicas pra você ter a melhor experiência nas suas compras.'] },
      { h2: '01. Bolsas e carteiras', paragraphs: ['Bolsas e mochilas na frente do corpo. Celulares dentro da bolsa. Evite colocar celular e/ou carteiras no bolso de calças ou casacos, pois a chance de alguém pegar é muito grande.'] },
      { h2: '02. Cuidado!', paragraphs: ['Na região da 25 de Março é muito comum os “ladrões de bicicleta”. Evite falar ou mexer no celular na rua, pois você pode ser furtada(o).'] },
      { h2: '03. Qual dia devo ir?', paragraphs: ['Os melhores dias são segunda, terça e quarta, pois as mercadorias estão sendo repostas. A maioria das lojas da 25 de Março não abre aos domingos, então verifique com cada fornecedor.'] },
      { h2: '04. “Puxadores”', paragraphs: ['Não confie nos desconhecidos, pois na 25 de Março há muitos “puxadores”: pessoas que ficam perguntando o que você procura e oferecendo para te levar até a loja. Não deixe suas compras com desconhecidos enquanto você vai realizar mais compras ou ir ao banheiro, por exemplo.'] },
      { h2: '05. Atenção', paragraphs: ['Preste atenção em qualquer movimento estranho ao seu redor e procure sempre observar quem está andando do seu lado. Em qualquer situação estranha, entre em alguma loja ou procure o posto policial mais próximo.'] },
      { h2: '06. Só para adultos', paragraphs: ['A região da 25 de Março é muito movimentada. Evite levar crianças para que você não se distraia.'] },
      { h2: '07. O que é “RAPA”?', paragraphs: ['Em caso de fiscalização municipal, conhecida como “RAPA”, procure ficar em um canto. Quando ocorre fiscalização na região da 25 de Março, os ambulantes saem correndo com os seus produtos.'] },
      { h2: 'Faça um planejamento', paragraphs: ['Caso esteja indo ao Bolsão de Compras, anote o número da loja e/ou box. Faça um planejamento com todos os fornecedores que você deseja visitar e os produtos que deseja comprar. É importante anotar dados como endereço completo, WhatsApp e Instagram dos fornecedores.'] },
      { h2: 'Horário de funcionamento', paragraphs: ['O Bolsão de Compras tem horário de funcionamento diferente das lojas de rua. Os fornecedores geralmente funcionam das 7h às 17h, de segunda a sexta, e aos sábados das 8h ao meio-dia.'] },
      { h2: 'Onde sacar dinheiro', paragraphs: ['Os seguintes endereços possuem caixas eletrônicos 24 horas:'], list: ['Mercado Municipal: R. da Cantareira, 306 - Centro Histórico de São Paulo, São Paulo - SP, 01024-900', 'Mercado Kenji Yamato: R. Barão de Duprat, 400 - Centro Histórico de São Paulo, São Paulo - SP, 01023-000'] },
      { h2: 'Formas de pagamento', paragraphs: ['A 25 de Março é conhecida por ter a maior concentração de comércio com os melhores preços. Para que isso aconteça, quase 100% dos lojistas exigem pagamento em dinheiro em espécie. Hoje, com a criação do PIX, muitos deles também aceitam essa forma de pagamento, mas é sempre bom andar com dinheiro físico.'] },
    ],
    related: { categorias: true, regioes: ['25-de-marco', 'bras'] },
  },
  {
    slug: 'como-encontrar-fornecedores-no-bras',
    title: 'Como encontrar fornecedores no Brás | Guia de atacado SP',
    description: 'Guia prático para encontrar fornecedores de atacado no Brás: onde procurar, o que perguntar antes de comprar e como comparar lojas.',
    h1: 'Como encontrar fornecedores no Brás',
    intro: 'O Brás é um dos polos de atacado mais conhecidos de São Paulo. Para quem revende, o desafio não é achar lojas, e sim encontrar as que vendem no atacado, têm o produto certo e atendem o volume que você precisa.',
    sections: [
      { h2: 'Defina o que você precisa vender', paragraphs: ['Antes de procurar, escreva o tipo de produto, a faixa de preço e o público da sua loja. Um fornecedor de moda feminina pode não trabalhar com moda infantil, e saber isso antes economiza tempo de visita e de conversa.'] },
      { h2: 'Pesquise por categoria e bairro', paragraphs: ['Use as categorias para ver quem trabalha com o seu segmento e os bairros para comparar regiões. Assim você monta uma lista curta antes de falar com alguém.'] },
      { h2: 'Pergunte antes de comprar', list: ['Vende no atacado ou só para lojistas?', 'Qual é o pedido mínimo?', 'Envia para outras cidades?', 'Quais são as formas de pagamento e a política de troca?', 'Qual é o horário de atendimento e por onde se fala com a loja?'] },
      { h2: 'Compare antes de decidir', paragraphs: ['Peça amostras, confira o acabamento das peças, compare preço e prazo e veja se o fornecedor responde com clareza. Quem demora ou não explica as condições merece cautela.'] },
      { h2: 'Cuidado com golpes', paragraphs: ['Evite pagamento antecipado para quem você não conhece, confira o endereço da loja e desconfie de preços muito abaixo do mercado. Se possível, visite o local ou peça referências de outros lojistas.'] },
    ],
    related: { categorias: true, regioes: ['bras', '25-de-marco', 'bom-retiro'] },
  },
  {
    slug: 'como-comprar-roupas-no-atacado-em-sao-paulo',
    title: 'Como comprar roupas no atacado em São Paulo | Guia',
    description: 'Passo a passo para comprar roupas no atacado em São Paulo: planejamento da compra, pedido mínimo, giro de estoque e reposição.',
    h1: 'Como comprar roupas no atacado em São Paulo',
    intro: 'Comprar roupas no atacado exige planejamento. Quem compra sem uma base costuma ficar com peças paradas no estoque. Este guia mostra como organizar a compra do início ao fim.',
    sections: [
      { h2: 'Planejamento da compra', paragraphs: ['Defina antes o orçamento, os modelos que vai testar e a quantidade de cada tamanho. Ter essas informações por escrito ajuda a não comprar por impulso.'] },
      { h2: 'Entenda o pedido mínimo', paragraphs: ['Cada fornecedor tem seu pedido mínimo, em peças ou em valor. Pergunte sempre antes de escolher, porque ele muda muito de uma loja para outra e afeta o custo por peça.'] },
      { h2: 'Organize o giro', paragraphs: ['Compre mais dos modelos que já vendem bem e menos dos que são apenas aposta. Uma parte pequena do estoque para testes ajuda a descobrir novidades sem arriscar a compra toda.'] },
      { h2: 'Reposição e relacionamento', paragraphs: ['Fornecedores confiáveis facilitam a reposição e às vezes avisam de novidades. Mantenha contato com os que deram bons resultados e registre o que comprou de cada um.'] },
      { h2: 'Erros comuns', list: ['Comprar sem conferir tamanhos e costuras.', 'Ignorar o prazo de entrega e o custo do frete.', 'Estocar peças que não combinam com o público da loja.', 'Não comparar pelo menos três opções antes de fechar.'] },
    ],
    related: { categorias: true, regioes: ['bras', 'bom-retiro'] },
  },
  {
    slug: 'como-escolher-fornecedores-para-revenda',
    title: 'Como escolher bons fornecedores para revenda | Guia',
    description: 'Critérios para escolher fornecedores para revenda: qualidade, condições de venda, atendimento, prazo e confiança antes de comprar.',
    h1: 'Como escolher bons fornecedores para revenda',
    intro: 'Um bom fornecedor deixa o seu negócio mais previsível: entrega no prazo, mantém a qualidade e explica as condições com clareza. Estes critérios ajudam a separar as opções.',
    sections: [
      { h2: 'Qualidade do produto', paragraphs: ['Peça amostras e observe o acabamento, o tecido e as costuras. Compare com o que você vê em outras lojas do mesmo segmento para ter uma referência justa.'] },
      { h2: 'Condições de venda', paragraphs: ['Confirme se a loja vende no atacado, qual o pedido mínimo, as formas de pagamento e a política de troca. Condições escritas evitam conflitos depois.'] },
      { h2: 'Atendimento e prazo', paragraphs: ['Veja se as respostas são rápidas e claras antes da compra, porque o atendimento costuma piorar depois de fechar o pedido. Confirme o prazo de entrega por escrito.'] },
      { h2: 'Confiança', list: ['Endereço e canais de contato informados.', 'Histórico de clientes que indicam a loja.', 'Condições que não mudam a cada conversa.', 'Nenhuma pressão para pagar antes de conhecer o produto.'] },
    ],
    related: { categorias: true, regioes: ['bras', '25-de-marco', 'pari'] },
  },
  {
    slug: 'atacado-ou-varejo-diferencas',
    title: 'Atacado ou varejo: diferenças para quem revende',
    description: 'Entenda as diferenças entre comprar no atacado e no varejo, quando cada opção compensa e como isso afeta o preço e o estoque.',
    h1: 'Atacado ou varejo: diferenças para quem revende',
    intro: 'Quem está começando a revender costuma se perguntar se vale mais comprar no varejo ou no atacado. A resposta depende do volume, do capital disponível e do tipo de produto.',
    sections: [
      { h2: 'O que muda no preço', paragraphs: ['No atacado, o preço por peça costuma ser menor, mas exige um pedido mínimo. No varejo, a compra é menor e mais flexível, porém o custo unitário é mais alto.'] },
      { h2: 'Capital e estoque', paragraphs: ['O atacado pede mais dinheiro de uma vez e mais espaço para guardar. Comece com um estoque que você consiga girar, para não ficar com mercadoria parada.'] },
      { h2: 'Quando cada opção compensa', list: ['Varejo: para testar produtos e começar com pouco capital.', 'Atacado: para lojas com giro conhecido e volume previsível.', 'Mistura: comprar a base no atacado e testar novidades no varejo.'] },
      { h2: 'Como decidir', paragraphs: ['Calcule o custo de cada peça, somando frete e taxas, e compare com o preço de venda. Assim você vê se a margem cobre o trabalho e o risco de cada opção.'] },
    ],
    related: { categorias: true, regioes: ['bras'] },
  },
  {
    slug: 'como-encontrar-fornecedores-na-25-de-marco',
    title: 'Como encontrar fornecedores na 25 de Março | Guia de atacado SP',
    description: 'Guia para comprar no atacado na Rua 25 de Março: o que procurar, como comparar fornecedores e cuidados antes de fechar o pedido.',
    h1: 'Como encontrar fornecedores na 25 de Março',
    intro: 'A Rua 25 de Março reúne lojas de produtos variados para revenda, de roupas e acessórios a utilidades e decoração. Encontrar bons fornecedores ali exige método, porque nem toda loja tem o mesmo cuidado no atendimento e nas condições de venda.',
    sections: [
      { h2: 'Antes de sair de casa', paragraphs: ['Liste os produtos que você quer comprar, o público da sua loja e o valor que pretende investir. Com essa lista pronta, você entra nas lojas com perguntas específicas e não perde tempo com itens que não combinam com o seu negócio.'] },
      { h2: 'Combine a visita com a pesquisa online', paragraphs: ['Pesquise as categorias antes de ir e veja quais fornecedores trabalham com o seu segmento. Chegar com uma lista curta facilita a comparação e reduz a chance de comprar por impulso.'] },
      { h2: 'Observe a loja e o atendimento', list: ['Se a loja informa endereço, telefone e canais de contato.', 'Se o atendente explica as condições de venda sem rodeios.', 'Se as peças têm etiqueta e preço visíveis.', 'Se o pedido mínimo fica claro antes de você escolher.'] },
      { h2: 'Compare as condições por escrito', paragraphs: ['Peça que prazo, forma de pagamento, política de troca e custo de frete fiquem registrados em nota ou em mensagem. Assim você tem como cobrar o que foi combinado se algo mudar na entrega.'] },
      { h2: 'Cuidado com pressão e pagamento antecipado', paragraphs: ['Desconfie de vendedores que pressionam para fechar na hora ou pedem o pagamento total antes de você ver a mercadoria. Quando possível, prefira formas de pagamento que deixem registro da compra.'] },
    ],
    related: { categorias: true, regioes: ['25-de-marco', 'santa-ifigenia', 'bras'] },
  },
  {
    slug: 'como-encontrar-fornecedor-de-roupa-infantil',
    title: 'Como encontrar fornecedor de roupa infantil | Guia de atacado SP',
    description: 'Como escolher fornecedores de roupa infantil para revenda: grade de tamanhos, qualidade das costuras, reposição e condições de compra.',
    h1: 'Como encontrar fornecedor de roupa infantil',
    intro: 'Roupa infantil tem um ritmo de compra próprio: os tamanhos mudam com frequência e a qualidade pesa muito na decisão de quem compra. Um bom fornecedor precisa acompanhar esse ritmo e entregar peças que se mantêm bem depois de lavadas.',
    sections: [
      { h2: 'Confira a grade de tamanhos', paragraphs: ['Peça a grade de cada modelo e confirme se a loja vende a grade completa ou apenas alguns tamanhos. Sem essa informação, você pode ficar com um tamanho parado no estoque enquanto os outros acabam.'] },
      { h2: 'Avalie o tecido e as costuras', paragraphs: ['Peças infantis precisam de tecido confortável e costuras firmes. Veja as amostras, teste as costuras e observe o acabamento de botões, zíperes e estampas antes de fechar o pedido.'] },
      { h2: 'Pense na reposição', paragraphs: ['Pergunte se os modelos se repetem nas próximas temporadas. Um fornecedor que mantém a coleção facilita a reposição e ajuda você a atender os clientes que já compraram.'] },
      { h2: 'Entenda as condições de compra', list: ['Pedido mínimo por modelo ou por valor.', 'Prazo de entrega e custo do frete.', 'Política de troca para peças com defeito.', 'Formas de pagamento aceitas.'] },
      { h2: 'Separe coleção e aposta', paragraphs: ['Use uma parte do pedido para testar modelos novos e concentre o restante nos que já vendem bem. Essa divisão limita o prejuízo quando um modelo não agrada o público.'] },
    ],
    related: { categorias: true, regioes: ['bras', 'bom-retiro'] },
  },
  {
    slug: 'como-comecar-a-revender-roupas',
    title: 'Como começar a revender roupas: primeiros passos | Guia',
    description: 'Primeiros passos para revender roupas: escolha do nicho, planejamento do primeiro pedido, formalização e divulgação simples.',
    h1: 'Como começar a revender roupas',
    intro: 'Começar a revender roupas fica mais simples quando você decide antes o que vai vender, quanto pode investir e como vai formalizar a atividade. Estes passos ajudam a organizar o primeiro pedido sem se perder no excesso de opções.',
    sections: [
      { h2: 'Escolha um nicho', paragraphs: ['Revender tudo ao mesmo tempo costuma dificultar a compra e a divulgação. Escolha um público e um tipo de peça, como moda feminina casual ou roupa infantil, e aprofunde-se nele antes de ampliar.'] },
      { h2: 'Defina o orçamento do primeiro pedido', paragraphs: ['Calcule quanto pode gastar sem comprometer as contas do mês. Depois, divida o valor entre a base de peças que você já sabe que vende e uma pequena parte para testes.'] },
      { h2: 'Formalize a atividade com um contador', paragraphs: ['Antes de vender ao público, confirme com um contador qual formato de empresa se encaixa no seu caso e quais são as obrigações fiscais. As regras mudam conforme o tipo de venda e o estado, então vale consultar um profissional.'] },
      { h2: 'Monte uma tabela de custos', paragraphs: ['Some o preço da peça, o frete, as embalagens e as taxas de pagamento. Compare esse total com o preço de venda para saber se a margem cobre o seu tempo e o risco do estoque.'] },
      { h2: 'Divulgue de forma simples', paragraphs: ['Mostre as peças com boas fotos, descreva tamanhos e cores e responda rápido às mensagens. No começo, é melhor usar poucos canais bem cuidados do que espalhar esforço em muitos.'] },
    ],
    related: { categorias: true, regioes: ['bras', 'bom-retiro'] },
  },
];

export const guiaPorSlug = (slug) => GUIAS.find((g) => g.slug === slug) || null;

const brl = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v) || 0);
export const planosOferecidos = () => PLANS.filter((p) => p.offered !== false);

// Marcação do conteúdo principal (sem cabeçalho e rodapé). Mesma marcação serve para o app e para o build.
// Benefícios reais do acesso completo (cada item existe no site hoje).
const BENEFICIOS_DO_ACESSO = [
  'WhatsApp de todos os fornecedores',
  'Instagram, site e endereço completo de cada loja',
  'Rota no Google Maps e mapa por bairro',
  'Fotos das lojas, em tela cheia',
  'Filtros por categoria, subcategoria, bairro e tipo de venda',
  'Favoritos salvos na sua conta',
];

export function planosMainHtml() {
  const cards = planosOferecidos().map((p) => `
      <article class="plan-feature">
        <div class="plan-top">
          <span class="pill">${ico('spark', 14)} Acesso completo</span>
          <h2>${esc(p.name)}</h2>
          <p class="plan-price"><strong>${esc(brl(p.price))}</strong> <span class="muted">por ${esc(String(p.days))} dias</span></p>
          <p class="muted">${esc(p.description)}</p>
        </div>
        <div class="plan-body">
          <ul class="benefit-list">${BENEFICIOS_DO_ACESSO.map((b) => `<li>${ico('check', 14)}<span>${esc(b)}</span></li>`).join('')}</ul>
          <div class="plan-cta">
            <button class="btn btn-primary btn-lg btn-block" type="button" data-action="unlock">Assine agora!</button>
            <p class="plan-note">Depois do pagamento, aguardar a confirmação.</p>
          </div>
        </div>
      </article>`).join('');
  return `
    <section class="container section-tight">
      <nav class="breadcrumbs" aria-label="Você está em"><ol><li><a href="/site">Início</a></li><li aria-current="page">Planos</li></ol></nav>
      <div class="page-head">
        <p class="eyebrow">Acesso aos contatos</p>
        <h1>Planos de acesso aos fornecedores</h1>
        <p class="lead">O catálogo inteiro de fornecedores é exclusivo para assinantes. Com a assinatura ativa você vê todos os fornecedores, fotos, WhatsApp, Instagram e endereços.</p>
      </div>
      ${cards}
      <div class="compare">
        <div class="compare-col">
          <h3>${ico('user', 18)} Sem assinatura</h3>
          <ul>
            <li>${ico('check', 14)}<span>Categorias e guias de compra</span></li>
            <li>${ico('check', 14)}<span>Informações sobre o portal e os planos</span></li>
            <li>${ico('check', 14)}<span>Cadastro da sua loja, com aprovação</span></li>
          </ul>
        </div>
        <div class="compare-col is-on">
          <h3>${ico('spark', 18)} Com assinatura ativa</h3>
          <ul>
            <li>${ico('check', 14)}<span>Todos os fornecedores e fichas completas</span></li>
            <li>${ico('check', 14)}<span>WhatsApp, Instagram e endereços liberados</span></li>
            <li>${ico('check', 14)}<span>Mapa, rotas, fotos, favoritos e filtros</span></li>
          </ul>
        </div>
      </div>
    </section>`;
}

export function guiasIndexMainHtml() {
  const cards = GUIAS.map((g) => `
      <a class="guide-card" href="/guias/${esc(g.slug)}">
        <span class="category-icon" aria-hidden="true">${ico('book', 22)}</span>
        <h2>${esc(g.h1)}</h2>
        <p>${esc(g.description)}</p>
        <span class="link-arrow">Ler o guia ${ico('arrow', 16)}</span>
      </a>`).join('');
  return `
    <section class="container section-tight">
      <nav class="breadcrumbs" aria-label="Você está em"><ol><li><a href="/site">Início</a></li><li aria-current="page">Guias</li></ol></nav>
      <div class="page-head">
        <p class="eyebrow">Guias</p>
        <h1>Guias para quem compra no atacado em São Paulo</h1>
        <p class="lead">Textos práticos para quem quer encontrar fornecedores de atacado e revenda em São Paulo.</p>
      </div>
      <div class="guide-grid">${cards}</div>
    </section>`;
}

export function guiaMainHtml(g) {
  const sections = g.sections.map((s) => `
      <h2>${esc(s.h2)}</h2>
      ${s.image ? `<figure><img src="${esc(s.image.src)}" alt="${esc(s.image.alt)}" width="${esc(String(s.image.width))}" height="${esc(String(s.image.height))}" loading="lazy" decoding="async"><figcaption>${esc(s.image.caption)}</figcaption></figure>` : ''}
      ${(s.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join('')}
      ${s.list ? `<ul>${s.list.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}`).join('');
  const regioes = (g.related?.regioes || []).map((slug) => `<li><a href="/regiao/${esc(slug)}">${esc(REGIAO_NOME[slug] || slug)}</a></li>`).join('');
  return `
    <article class="container section-tight prose">
      <nav class="breadcrumbs" aria-label="Você está em"><ol><li><a href="/site">Início</a></li><li><a href="/guias">Guias</a></li><li aria-current="page">${esc(g.h1)}</li></ol></nav>
      <h1>${esc(g.h1)}</h1>
      <p class="lead">${esc(g.intro)}</p>
      ${sections}
      <h2>Continue pesquisando</h2>
      <ul>
        <li><a href="/categorias">Ver as categorias de fornecedores</a></li>
        ${regioes ? `<li>Bairros: <ul>${regioes}</ul></li>` : ''}
        <li><a href="/planos">Conheça os planos de acesso aos contatos</a></li>
      </ul>
      <p><a class="btn btn-primary" href="/planos">Conhecer os planos</a></p>
    </article>`;
}

// Texto de apoio da região (usado no topo da página da região, antes da lista).
export const regiaoTexto = (slug) => REGIAO_TEXTO[slug] || '';

export const SITE_NAME = SITE.name;
