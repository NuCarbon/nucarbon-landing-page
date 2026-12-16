// Initial content for a fresh database: the launch projects and the community demo
// feed. Pure data (no I/O), so tests can validate it offline.
//
// IDs are fixed so that seeding is idempotent. New production records should receive
// crypto.randomUUID() at creation. Dates and coordinates are illustrative, not survey data.
import { GeoPoint, Timestamp } from 'firebase-admin/firestore';
import { Biome, ProjectStatus, ReactionType } from '../../src/types/app.ts';

export const ids = {
  mataAtlantica: 'a834e161-c18c-48f6-bc36-091a7c359231',
  cerrado: 'cf4c1d20-559c-41a0-b080-f07d3eccfa36',
  valeDoParaiba: 'a872b723-e559-480d-8684-adc8d0d0697f',
  mataRibeiraoCachoeira: 'c2d851e2-feba-41e7-bf7f-4e3542c9c628',
  officialAuthor: 'f279c946-504b-49bc-9e20-cf29c1c0c728',
  carlosAuthor: '0249b8b1-90ce-49d8-83c2-51a1a1d387d5',
  plantingPost: '60e5ca51-7f92-46df-a36c-5c7438bd58e7',
  visitPost: '37a7a8bc-c222-45eb-bcb3-65f2cd38b280',
};

const at = (isoDate) => Timestamp.fromDate(new Date(isoDate));

// Fields every launch project starts with until its owner publishes measured results.
const unmeasured = {
  published: true,
  // Not measured yet: null hides the metric on the project page.
  treesPlanted: null,
  carbonTonnes: null,
  participants: 0,
  species: [],
  impacts: [],
  timeline: [],
  documents: [],
  methodology:
    'Projeto ilustrativo. A metodologia de execução e monitoramento ainda não foi cadastrada. Nenhuma certificação é declarada nesta página.',
};

const projects = [
  // {
  //   id: ids.mataAtlantica,
  //   data: {
  //     ...unmeasured,
  //     name: 'Restauração Corredores da Mata Atlântica',
  //     slug: 'corredores-mata-atlantica',
  //     biome: Biome.AtlanticForest,
  //     status: ProjectStatus.Monitoring,
  //     location: new GeoPoint(-22.53, -52.17),
  //     areaHectares: 120,
  //     restorationProgress: 0.65,
  //     createdAt: at('2026-01-01T12:00:00Z'),
  //     summary:
  //       'Projeto ilustrativo de restauração da Mata Atlântica para conhecer a plataforma Nucarbon.',
  //     description:
  //       'Esta página apresenta um projeto ilustrativo de corredores da Mata Atlântica. Os dados de área e progresso são os valores já cadastrados. Imagens e localização servem à demonstração; resultados de carbono, plantio e participação ainda não foram informados.',
  //     municipality: 'Município não informado',
  //     state: 'SP',
  //     gallery: [
  //       {
  //         url: '/projects/forest-hero-2.jpg',
  //         alt: 'Imagem ilustrativa de floresta, sem vínculo com a área do projeto',
  //       },
  //       {
  //         url: '/projects/forest-portrait.jpg',
  //         alt: 'Imagem ilustrativa de vegetação, sem vínculo com a área do projeto',
  //       },
  //     ],
  //   },
  // },
  // {
  //   id: ids.cerrado,
  //   data: {
  //     ...unmeasured,
  //     name: 'Guardiões do Cerrado e Nascentes',
  //     slug: 'guardioes-cerrado-nascentes',
  //     biome: Biome.Cerrado,
  //     status: ProjectStatus.Planting,
  //     location: new GeoPoint(-14.13, -47.51),
  //     areaHectares: 85,
  //     restorationProgress: 0.4,
  //     createdAt: at('2026-01-02T12:00:00Z'),
  //     summary:
  //       'Projeto ilustrativo de proteção de nascentes no Cerrado para conhecer a plataforma Nucarbon.',
  //     description:
  //       'Esta página apresenta um projeto ilustrativo de conservação do Cerrado e de nascentes. Os dados de área e progresso são os valores já cadastrados. Imagens e localização servem à demonstração; resultados de carbono, plantio e participação ainda não foram informados.',
  //     municipality: 'Município não informado',
  //     state: 'GO',
  //     gallery: [
  //       {
  //         url: '/projects/forest-hero-2.jpg',
  //         alt: 'Imagem ilustrativa de vegetação, sem vínculo com a área do projeto',
  //       },
  //       {
  //         url: '/projects/forest-portrait-2.jpg',
  //         alt: 'Imagem ilustrativa de paisagem natural, sem vínculo com a área do projeto',
  //       },
  //     ],
  //   },
  // },
  // {
  //   id: ids.valeDoParaiba,
  //   data: {
  //     ...unmeasured,
  //     name: 'Reflorestamento Biodiverso Vale do Paraíba',
  //     slug: 'vale-do-paraiba',
  //     biome: Biome.AtlanticForest,
  //     status: ProjectStatus.Monitoring,
  //     location: new GeoPoint(-22.47, -44.45),
  //     areaHectares: 135,
  //     restorationProgress: 0.85,
  //     createdAt: at('2026-01-03T12:00:00Z'),
  //     summary:
  //       'Projeto ilustrativo de reflorestamento no Vale do Paraíba para conhecer a plataforma Nucarbon.',
  //     description:
  //       'Esta página apresenta um projeto ilustrativo de reflorestamento biodiverso no Vale do Paraíba. Os dados de área e progresso são os valores já cadastrados. Imagens e localização servem à demonstração; resultados de carbono, plantio e participação ainda não foram informados.',
  //     municipality: 'Município não informado',
  //     state: 'RJ',
  //     gallery: [
  //       {
  //         url: '/projects/forest-hero-4.jpg',
  //         alt: 'Imagem ilustrativa de floresta, sem vínculo com a área do projeto',
  //       },
  //       {
  //         url: '/projects/forest-portrait-2.jpg',
  //         alt: 'Imagem ilustrativa de vegetação, sem vínculo com a área do projeto',
  //       },
  //     ],
  //   },
  // },
  {
    id: ids.mataRibeiraoCachoeira,
    data: {
      ...unmeasured,
      name: 'Conservação da Mata Ribeirão Cachoeira',
      slug: 'mata-ribeirao-cachoeira',
      biome: Biome.AtlanticForest,
      status: ProjectStatus.Monitoring,
      // 22°50'13"S 46°55'58"W, as published by APAVIVA.
      location: new GeoPoint(-22.8369, -46.9328),
      areaHectares: 300,
      treeGoal: 2000,
      // Conservation of a standing forest: no restoration progress is published.
      restorationProgress: 0,
      createdAt: at('2026-12-15T12:00:00Z'),
      summary:
        'A APAVIVA – Conexão Florestal é uma organização da sociedade civil dedicada à conservação da biodiversidade e à proteção dos remanescentes de Mata Atlântica na região de Campinas (SP). Sua atuação tem como principal foco a preservação da Mata Ribeirão Cachoeira, um dos mais importantes e bem conservados fragmentos florestais do município, reconhecido por sua elevada biodiversidade e relevância ecológica.',
      description: [
        'A APAVIVA – Conexão Florestal é uma organização da sociedade civil dedicada à conservação da biodiversidade e à proteção dos remanescentes de Mata Atlântica na região de Campinas (SP). Sua atuação tem como principal foco a preservação da Mata Ribeirão Cachoeira, um dos mais importantes e bem conservados fragmentos florestais do município, reconhecido por sua elevada biodiversidade e relevância ecológica.',
        'A organização trabalha na defesa das florestas nativas, na promoção de políticas públicas de conservação e na proteção de corredores ecológicos que conectam os fragmentos florestais da região. Sua missão é desenvolver e apoiar iniciativas que garantam a conservação do patrimônio natural, contribuindo para a proteção da fauna e da flora, o equilíbrio climático e a qualidade de vida das futuras gerações.',
        'A APAVIVA acredita que conservar as florestas que ainda existem é tão importante quanto restaurar aquelas que foram degradadas.',
      ].join('\n\n'),
      municipality: 'Campinas',
      state: 'SP',
      gallery: [
        {
          url: '/projects/mata-ribeirao-cachoeira-aerea.jpg',
          alt: 'Vista aérea da Mata Ribeirão Cachoeira cercada por áreas rurais, em Campinas (SP). Imagem: Google Earth',
        },
        {
          url: '/projects/mata-ribeirao-cachoeira-rvs.jpg',
          alt: 'Mapa da vegetação natural do Refúgio de Vida Silvestre Mata Ribeirão Cachoeira, com o perímetro em vermelho, as nascentes e o Ribeirão Cachoeira',
        },
        {
          url: '/projects/mata-ribeirao-cachoeira-tombamento.jpg',
          alt: 'Mapa da Prefeitura de Campinas de 2002 com o perímetro tombado da Mata Ribeirão Cachoeira e sua área envoltória',
        },
        {
          url: '/projects/mata-ribeirao-cachoeira-zoneamento.jpg',
          alt: 'Zoneamento da APA de Campinas com os fragmentos protegidos pela Lei Complementar 296/2020 e os corredores ecológicos; a Mata Ribeirão Cachoeira é o fragmento 14',
        },
      ],
      species: [
        {
          name: 'Lobo-guará',
          scientificName: 'Chrysocyon brachyurus',
          image: {
            url: '/projects/species/lobo-guara.jpg',
            credit: 'Jonathan Wilkins, CC BY-SA 3.0',
            sourceUrl: 'https://commons.wikimedia.org/wiki/File:Lobo_Guar%C3%A1_andando.jpg',
          },
        },
        {
          name: 'Onça-parda',
          scientificName: 'Puma concolor',
          image: {
            url: '/projects/species/onca-parda.jpg',
            credit: 'National Park Service, domínio público',
            sourceUrl:
              'https://commons.wikimedia.org/wiki/File:Mountain_Lion_in_Glacier_National_Park.jpg',
          },
        },
        {
          name: 'Jaguatirica',
          scientificName: 'Leopardus pardalis',
          image: {
            url: '/projects/species/jaguatirica.jpg',
            credit: 'Giles Laurent, CC BY-SA 4.0',
            sourceUrl:
              'https://commons.wikimedia.org/wiki/File:016_Ocelot_in_Encontro_das_%C3%81guas_State_Park_Photo_by_Giles_Laurent.jpg',
          },
        },
        {
          name: 'Gato-maracajá',
          scientificName: 'Leopardus wiedii',
          image: {
            url: '/projects/species/gato-maracaja.jpg',
            credit: 'Supreet Sahoo, CC BY-SA 4.0',
            sourceUrl: 'https://commons.wikimedia.org/wiki/File:Margay_in_Costa_Rica.jpg',
          },
        },
        {
          name: 'Bugio',
          scientificName: 'Alouatta guariba',
          image: {
            url: '/projects/species/bugio.jpg',
            credit: 'Peter Schoen, CC BY-SA 2.0',
            sourceUrl: 'https://commons.wikimedia.org/wiki/File:Brown_Howler_Monkey_6.jpg',
          },
        },
        {
          name: 'Sauá',
          scientificName: 'Callicebus nigrifrons',
          image: {
            url: '/projects/species/saua.jpg',
            credit: 'Claudio Marcio Lopes, CC BY 2.0',
            sourceUrl:
              'https://commons.wikimedia.org/wiki/File:Callicebus_nigrifrons_Minas_Gerais.jpg',
          },
        },
        {
          name: 'Tucano-toco',
          scientificName: 'Ramphastos toco',
          image: {
            url: '/projects/species/tucano-toco.jpg',
            credit: 'Giles Laurent, CC BY-SA 4.0',
            sourceUrl:
              'https://commons.wikimedia.org/wiki/File:006_Toco_toucan_in_Encontro_das_%C3%81guas_State_Park_Photo_by_Giles_Laurent_(cropped).jpg',
          },
        },
        {
          name: 'Papagaio-verdadeiro',
          scientificName: 'Amazona aestiva',
          image: {
            url: '/projects/species/papagaio-verdadeiro.jpg',
            credit: 'Charles J. Sharp, CC BY-SA 4.0',
            sourceUrl:
              'https://commons.wikimedia.org/wiki/File:Turquoise-fronted_amazon_(Amazona_aestiva)_older_adult.JPG',
          },
        },
      ],
      impacts: [
        {
          title: 'Biodiversidade',
          description:
            '475 espécies de fauna registradas, entre elas 106 espécies de aves e mais de 30 de mamíferos, como lobo-guará, onça-parda e jaguatirica.',
        },
        {
          title: 'Flora nativa',
          description:
            'Floresta estacional semidecidual com 175 espécies arbustivo-arbóreas de 49 famílias, incluindo a ameaçada Almeidea coerulea.',
        },
        {
          title: 'Corredores ecológicos',
          description:
            'Conexão da mata com os cerca de 50 fragmentos florestais da APA de Campinas por corredores e matas ciliares.',
        },
        {
          title: 'Proteção legal',
          description:
            'Fragmento tombado como patrimônio em 2006 e remanescentes florestais declarados de preservação permanente pela Lei Complementar 296/2020.',
        },
      ],
      timeline: [
        {
          label: '1996–1997',
          description: 'Levantamento florístico da mata pelo Instituto de Biologia da Unicamp.',
        },
        {
          label: '2006',
          description: 'Tombamento da mata como patrimônio, com 233 ha demarcados.',
        },
        {
          label: '2010',
          description:
            'A APAVIVA passa a pedir aos órgãos públicos a criação de um Refúgio de Vida Silvestre, unidade de conservação de proteção integral.',
        },
        {
          label: '2020',
          description:
            'A Lei Complementar 296/2020 declara os remanescentes florestais da APA de Campinas áreas de preservação permanente.',
        },
        { label: '2022', description: 'A área da mata é estimada em cerca de 300 ha.' },
      ],
      methodology:
        'Conservação do fragmento florestal existente, proteção de corredores ecológicos e matas ciliares e atuação em políticas públicas para a criação de uma unidade de conservação de proteção integral, conduzidas pela APAVIVA – Conexão Florestal. Nenhuma certificação de carbono é declarada nesta página.',
      documents: [
        {
          title: 'APAVIVA: Mata Ribeirão da Cachoeira',
          url: 'https://apaviva.org.br/causa-2-mata-ribeirao-da-cachoeira/',
        },
        {
          title:
            'Flora arbustivo-arbórea do fragmento de floresta estacional semidecidual do Ribeirão Cachoeira (Acta Botanica Brasilica, 2003)',
          url: 'https://www.scielo.br/j/abb/a/9RNzZmvNfjvTRnyhg8ZvcRg/',
        },
      ],
      video: { youtubeId: 'STKZuLPBWUM', title: 'Um resto de Mata Atlântica: APAVIVA, 2022' },
    },
  },
];

const authors = [
  { id: ids.officialAuthor, data: { displayName: 'Nucarbon Oficial' } },
  { id: ids.carlosAuthor, data: { displayName: 'Carlos M.' } },
];

const posts = [
  {
    id: ids.plantingPost,
    data: {
      authorId: ids.officialAuthor,
      createdAt: at('2026-10-07T12:00:00Z'),
      body: 'Alcançamos a marca histórica de 340 hectares em restauração ativa! Iniciamos hoje o plantio de mais 1.200 mudas nativas na bacia do Rio Paranapanema.',
      reactions: [
        { type: ReactionType.Heart, count: 142 },
        { type: ReactionType.Seedling, count: 89 },
      ],
      commentCount: 2,
    },
  },
  {
    id: ids.visitPost,
    data: {
      authorId: ids.carlosAuthor,
      createdAt: at('2026-10-07T09:00:00Z'),
      body: 'Visitar o projeto Guardiões do Cerrado foi uma oportunidade incrível. O trabalho das comunidades tradicionais cuidando das nascentes é inspirador.',
      reactions: [
        { type: ReactionType.Applause, count: 32 },
        { type: ReactionType.Heart, count: 24 },
      ],
      commentCount: 5,
    },
  },
];

/** Every seeded document, authors before the posts that reference them. */
export const fixtures = [
  ...projects.map(({ id, data }) => ({ path: `projects/${id}`, data })),
  // ...authors.map(({ id, data }) => ({ path: `authors/${id}`, data })),
  // ...posts.map(({ id, data }) => ({ path: `posts/${id}`, data })),
];
