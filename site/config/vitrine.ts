/**
 * Conteúdo da vitrine que depende de material da empresa: vídeos, comentários de clientes e logos.
 *
 * Regra: só entra aqui o que é real e autorizado por quem escreveu. O texto dos depoimentos é
 * transcrito como foi enviado, sem retoque. Lista vazia: no site publicado a
 * área não aparece; nos endereços de teste (config/ambiente.ts) aparecem molduras tracejadas
 * mostrando onde o material vai entrar.
 *
 * Imagens: salve em site/imagens/clientes/ e use o caminho "site/imagens/clientes/arquivo.webp".
 */
export const vitrine = {
  /** Vídeo mostrando cada sistema em uso: cole o link do YouTube. Sem link, a página avisa "em breve" (Conformidade) ou não mostra a área. */
  videos: {
    conformidade: "https://youtu.be/pMGBpQNTNQM",
    precificacao: null,
    "analise-clientes": null,
    diagnostico: null,
  } as Record<"conformidade" | "precificacao" | "analise-clientes" | "diagnostico", string | null>,

  /** Depoimento gravado: link do YouTube (vídeo em pé). `autor` aparece embaixo quando preenchido. */
  depoimentoEmVideo: { link: "https://youtube.com/shorts/eUm58eu2GBI", autor: "" } as { link: string; autor: string } | null,

  /** Depoimentos. Cada item de `texto` é um parágrafo; com `abertos`, só os primeiros aparecem e o resto abre em "Ler completo". */
  comentarios: [
    {
      autor: "Bruna Padilha",
      abertos: 2,
      texto: [
        "Existe uma diferença enorme entre uma empresa que vive apagando incêndios e uma que cresce com segurança: a clareza dos processos e uma orientação especializada de verdade. E se tem uma pessoa que domina essa construção, é a Nilva.",
        "Ela passa longe do perfil de consultora que entrega apenas teorias rasas. O trabalho dela é de campo, de bastidor e de resultado prático. Ela analisa o cenário, desenha a estrutura, coloca a operação para rodar e acompanha tudo até o negócio mudar de patamar.",
        "A facilidade com que transita pelas diversas pontas da empresa é impressionante. Seja na área fiscal e tributária ou em questões de departamento pessoal, como leis trabalhistas, rescisões, contratos e pagamentos, a Nilva entrega a direção exata. Quando surge um desafio inédito, ela não descansa enquanto não encontra a solução ideal.",
        "O maior diferencial, no entanto, é a capacidade de ensinar e desenvolver pessoas. Com uma paciência admirável, ela pega a equipe pela mão, ensina a respeitar o tempo de cada processo e constrói uma cultura forte. Pessoalmente, tive o privilégio de aprender demais ao lado dela.",
        "Para quem busca atalhos ou 'jeitinhos', a Nilva não é a escolha certa. Mas para quem quer uma profissional incansável, capaz de blindar o negócio e evoluir o time, ela é indispensável. Afinal, como ela mesma costuma lembrar: 'Não existe jeito certo de fazer a coisa errada.'",
        "Ter a Nilva por perto é garantir segurança, aprendizado e crescimento consistente.",
      ],
    },
    {
      autor: "Daiane",
      abertos: 1,
      texto: [
        "Ter tido a oportunidade de caminhar ao seu lado foi um verdadeiro divisor de águas na minha vida profissional. Você me pegou pela mão, me guiou e, principalmente, me fez enxergar capacidades em mim que talvez eu ainda não conseguisse ver sozinha.",
        "Seu trabalho vai muito além de uma consultoria: você lapida pessoas. Estar ao seu lado é ter a certeza de que haverá desenvolvimento, crescimento e aprimoramento constante. Você ensina, desafia, direciona e nos impulsiona a sermos melhores, tanto como profissionais quanto como seres humanos.",
        "Sou muito grata por tudo o que aprendi e por cada transformação que vivi durante esse processo. Levo comigo ensinamentos que fizeram, e continuarão fazendo, diferença na minha caminhada.",
        "Recomendo o seu trabalho de olhos fechados, porque sei, por experiência própria, o quanto uma jornada ao seu lado pode ser transformadora.",
      ],
    },
    {
      autor: "Ially Zanela",
      texto: ["A Nilva é daquelas profissionais que nos inspira, tive o prazer de dividir parte da minha trajetória profissional com ela e devo grande parte do meu aprendizado a ela. Uma profissional competente, dinâmica, que está sempre em busca de atualização e aperfeiçoamento. Tenho certeza que ela poderá contribuir muito com o desenvolvimento de várias empresas! Super recomendo!"],
    },
    {
      autor: "Gaby Correia",
      texto: ["Tive a oportunidade de trabalhar com a Nilva que é uma pessoa de extrema responsabilidade, dinâmica, organizada, incentivadora, comprometida a ajudar e que está sempre em busca de aperfeiçoamento.", "Tudo o que eu aprendi eu devo a ela.", "Pode confiar ela é nota 1000."],
    },
    {
      autor: "Jordao Tomaz",
      texto: ["Recomendo esta portadora de ferramentas para sua empresa ou projetos, tive oportunidade de fazer parte da sua gestão"],
    },
  ] as { autor: string; texto: string[]; abertos?: number }[],

  /** Clientes atendidos. Exemplo: { nome: "Padaria X", logo: "site/imagens/clientes/padaria-x.webp" } */
  clientes: [
    { nome: "Saborear Alimentos", logo: "site/imagens/clientes/saborear-alimentos.webp" },
    { nome: "Jurerê Padaria e Café", logo: "site/imagens/clientes/jurere-padaria-e-cafe.webp" },
    { nome: "Doce & Pão Panificadora e Confeitaria", logo: "site/imagens/clientes/doce-e-pao.webp" },
    { nome: "Cafeteria da Praça", logo: "site/imagens/clientes/cafeteria-da-praca.webp" },
    { nome: "Ferraz Fernandes", logo: "site/imagens/clientes/ferraz-fernandes.webp" },
  ] as { nome: string; logo: string; site?: string }[],
};
