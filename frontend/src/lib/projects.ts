import academyShot from '#/assets/projects/academy.webp'
import adacaibsShot from '#/assets/projects/adacaibs.webp'
import aportaShot from '#/assets/projects/aporta.webp'
import crediarioShot from '#/assets/projects/crediario.webp'
import curupiraShot from '#/assets/projects/curupira.webp'
import interclasseShot from '#/assets/projects/interclasse.webp'
import lowcodejsShot from '#/assets/projects/lowcodejs.webp'
import listing from '#/assets/screens/aporta-anunciar.webp'
import team from '#/assets/screens/cred-equipe.webp'
import messages from '#/assets/screens/cred-mensagens.webp'
import resale from '#/assets/screens/cred-revenda.webp'
import { m } from '#/paraglide/messages'
import type { LocalizedText, ProjectStatus } from '@maiyu/shared'

/**
 * Maiyu's live projects, in the order they appear on the home and in the portfolio. Content in
 * code, like `articles.ts`.
 */

export type ProjectTask = {
  label: () => string
  outcome: () => string
  image: string
  width: number
  height: number
}

export type Project = {
  tasks?: readonly [ProjectTask, ...ProjectTask[]]
  sampleData?: boolean
  slug: string
  title: string
  client: LocalizedText
  summary: LocalizedText
  description: LocalizedText
  image: string
  /** The `object-position` that keeps the screenshot's headline framed in the crop. */
  focus?: string
  tech: string[]
  url: string
  year: string
  /** Live or still in validation with whoever will use it (`PROJECT_STATUS`). */
  status: ProjectStatus
  featured?: boolean
}

/**
 * A non-empty tuple, not `ReadonlyArray`: with `noUncheckedIndexedAccess`, `projects[0]` and the
 * home's `[lead, ...rest]` would be typed `Project | undefined`. The type keeps what the screen
 * assumes (there is at least one project), and the compiler rejects the empty registry.
 */
export const projects: readonly [Project, ...Project[]] = [
  {
    slug: 'adacaibs',
    title: 'ADACAIBS',
    client: {
      en: 'Tikuna association, Belém do Solimões',
      'pt-BR': 'Associação Tikuna, Belém do Solimões',
      es: 'Asociación Tikuna, Belém do Solimões',
    },
    summary: {
      en: 'Association management platform for an indigenous community.',
      'pt-BR': 'Plataforma de gestão para uma associação indígena.',
      es: 'Plataforma de gestión para una asociación indígena.',
    },
    description: {
      en: 'An association management platform for the Tikuna association of the Belém do Solimões village. Member registry, document handling, internal reporting and governance tooling, built to be maintained by the community itself.',
      'pt-BR':
        'Plataforma de gestão para a associação do povo Tikuna da aldeia Belém do Solimões. Cadastro de membros, gestão de documentos, relatórios internos e ferramentas de governança, pensada para ser mantida pela própria comunidade.',
      es: 'Plataforma de gestión para la asociación del pueblo Tikuna de la aldea Belém do Solimões. Registro de miembros, gestión documental, reportes internos y herramientas de gobernanza, pensada para ser mantenida por la propia comunidad.',
    },
    image: adacaibsShot,
    focus: 'left center',
    tech: ['React', 'AdonisJS', 'TanStack Query', 'PostgreSQL', 'Tailwind CSS'],
    url: 'https://adacaibs.com.br',
    year: '2024',
    status: 'production',
    featured: true,
  },
  {
    slug: 'academy',
    title: 'Maiyu Academy',
    client: {
      en: 'A Maiyu initiative',
      'pt-BR': 'Iniciativa da Maiyu',
      es: 'Iniciativa de Maiyu',
    },
    summary: {
      en: 'Free technology courses, taught by people native to the Amazon.',
      'pt-BR': 'Ensino gratuito de tecnologia, dado por quem é da Amazônia.',
      es: 'Enseñanza gratuita de tecnología, a cargo de gente de la Amazonía.',
    },
    description: {
      en: 'Our own initiative: a free platform for learning robotics and programming logic, for Indigenous and non-Indigenous students, in Portuguese, Spanish and English. Lessons stay open online, and in-person classes run in the Upper Solimões. The team that builds the platform is the one that teaches.',
      'pt-BR':
        'Uma iniciativa da própria Maiyu: plataforma gratuita para aprender robótica e lógica de programação, para indígenas e não indígenas, em português, espanhol e inglês. As aulas ficam abertas na plataforma, e as turmas presenciais acontecem no Alto Solimões. Quem constrói a plataforma é quem dá aula.',
      es: 'Una iniciativa de la propia Maiyu: plataforma gratuita para aprender robótica y lógica de programación, para indígenas y no indígenas, en portugués, español e inglés. Las clases quedan abiertas en la plataforma, y los grupos presenciales funcionan en el Alto Solimões. Quien construye la plataforma es quien da clase.',
    },
    image: academyShot,
    tech: ['TanStack Start', 'AdonisJS', 'PostgreSQL'],
    url: 'https://academy.maiyu.com.br',
    year: '2026',
    status: 'production',
  },
  {
    slug: 'aporta',
    title: 'Aporta',
    client: {
      en: 'Housing in Alto Solimões',
      'pt-BR': 'Moradia no Alto Solimões',
      es: 'Vivienda en el Alto Solimões',
    },
    summary: {
      en: 'Find a place to live or stay and talk to the owner on WhatsApp.',
      'pt-BR':
        'Encontre onde morar ou se hospedar e fale com o dono pelo WhatsApp.',
      es: 'Encuentra dónde vivir o alojarte y habla con el dueño por WhatsApp.',
    },
    description: {
      en: 'From a room for the semester to a hotel for a festival weekend, Aporta brings local listings together. Visitors can search without an account.',
      'pt-BR':
        'De um quarto para o semestre a um hotel para o fim de semana do festival, o Aporta reúne anúncios da região. Quem busca pode consultar as opções sem cadastro.',
      es: 'Desde una habitación para el semestre hasta un hotel para el fin de semana del festival, Aporta reúne anuncios de la región. Puedes buscar sin registrarte.',
    },
    tasks: [
      {
        label: m.task_find,
        outcome: m.task_find_result,
        image: aportaShot,
        width: 1440,
        height: 900,
      },
      {
        label: m.task_post,
        outcome: m.task_post_result,
        image: listing,
        width: 1440,
        height: 590,
      },
    ],
    image: aportaShot,
    tech: ['TanStack Start', 'AdonisJS', 'PostgreSQL', 'Leaflet'],
    url: 'https://aporta.maiyu.com.br',
    year: '2026',
    status: 'validation',
  },
  {
    slug: 'curupira',
    title: 'Curupira',
    client: {
      en: 'Public service, Benjamin Constant',
      'pt-BR': 'Serviço público, Benjamin Constant',
      es: 'Servicio público, Benjamin Constant',
    },
    summary: {
      en: 'Waste collection schedule and anonymous environmental reports.',
      'pt-BR': 'Coleta de lixo por bairro e denúncia ambiental anônima.',
      es: 'Recolección de basura por barrio y denuncia ambiental anónima.',
    },
    description: {
      en: 'Residents check when collection passes in their neighbourhood and report fires, illegal dumping and deforestation with a photo and a map pin, without exposing themselves, then follow it by protocol. The municipal team gets one panel to handle reports and publish notices. Installable app, in Portuguese, Spanish and English.',
      'pt-BR':
        'O morador consulta quando a coleta passa no seu bairro e denuncia queimada, descarte irregular e desmatamento com foto e ponto no mapa, sem se expor, e acompanha pelo protocolo. A gestão municipal ganha um painel só para tratar as ocorrências e publicar avisos. App instalável, em português, espanhol e inglês.',
      es: 'El vecino consulta cuándo pasa la recolección en su barrio y denuncia quemas, botaderos ilegales y deforestación con foto y punto en el mapa, sin exponerse, y sigue el caso por protocolo. La gestión municipal tiene un solo panel para atender los casos y publicar avisos. App instalable, en portugués, español e inglés.',
    },
    image: curupiraShot,
    tech: ['TanStack Start', 'AdonisJS', 'PostgreSQL', 'PWA'],
    url: 'https://curupira.maiyu.com.br',
    year: '2026',
    status: 'validation',
  },
  {
    slug: 'interclasse',
    title: 'Arena Interclasse',
    client: {
      en: 'School games, CMEI Cosme Jean',
      'pt-BR': 'Jogos escolares, CMEI Cosme Jean',
      es: 'Juegos escolares, CMEI Cosme Jean',
    },
    summary: {
      en: 'Athlete sign-up, draw, fixtures and live standings for the school games.',
      'pt-BR':
        'Inscrição, sorteio, tabela e classificação dos jogos da escola.',
      es: 'Inscripción, sorteo, tabla y clasificación de los juegos escolares.',
    },
    description: {
      en: 'The school games used to live on paper and spreadsheets. Now teachers sign up their classes, the organisers run the draw and the scores in one system, and students and families follow the next match and the standings on an open site.',
      'pt-BR':
        'Os jogos da escola viviam em papel e planilha. Agora o professor inscreve a turma, a organização faz o sorteio e lança o placar num sistema só, e alunos e famílias acompanham o próximo jogo e a classificação num site aberto.',
      es: 'Los juegos de la escuela vivían en papel y planillas. Ahora el profesor inscribe al curso, la organización hace el sorteo y carga el marcador en un solo sistema, y alumnos y familias siguen el próximo partido y la clasificación en un sitio abierto.',
    },
    image: interclasseShot,
    tech: ['TanStack Start', 'AdonisJS', 'PostgreSQL'],
    url: 'https://arena.maiyu.com.br',
    year: '2026',
    status: 'validation',
  },
  {
    slug: 'crediario',
    title: 'Maiyu Cred',
    client: {
      en: 'Store credit, for shops that sell in instalments',
      'pt-BR': 'Crediário de loja, para quem vende a prazo',
      es: 'Crédito de tienda, para quien vende a plazos',
    },
    summary: {
      en: 'Manage instalments, your team and resellers in one place.',
      'pt-BR': 'Acompanhe parcelas, equipe e revendedores em um só lugar.',
      es: 'Gestiona cuotas, equipo y revendedores en un solo lugar.',
    },
    description: {
      en: 'Shops that sell in instalments kept a paper card and only found out who owed by flipping through it. Now the home screen shows who is late and who is due soon, with the amount, and the shop charges by WhatsApp with the message already written. It runs in the phone browser and can be added to the home screen.',
      'pt-BR':
        'A loja que vende a prazo guardava a ficha de papel e só descobria quem devia folheando. Agora a tela inicial mostra quem está em atraso e quem vence em breve, com o valor, e a cobrança sai pelo WhatsApp com a mensagem pronta. Funciona no navegador do celular e pode ser adicionada à tela inicial.',
      es: 'La tienda que vende a plazos guardaba la ficha de papel y solo descubría quién debía hojeándola. Ahora la pantalla de inicio muestra quién está atrasado y quién vence pronto, con el valor, y el cobro sale por WhatsApp con el mensaje listo. Funciona en el navegador del celular y se puede añadir a la pantalla de inicio.',
    },
    tasks: [
      {
        label: m.task_messages,
        outcome: m.task_messages_result,
        image: messages,
        width: 916,
        height: 579,
      },
      {
        label: m.task_team,
        outcome: m.task_team_result,
        image: team,
        width: 916,
        height: 680,
      },
      {
        label: m.task_resale,
        outcome: m.task_resale_result,
        image: resale,
        width: 916,
        height: 609,
      },
    ],
    sampleData: true,
    image: crediarioShot,
    tech: ['TanStack Start', 'AdonisJS', 'PostgreSQL', 'PWA'],
    url: 'https://crediario.maiyu.com.br',
    year: '2026',
    status: 'production',
  },
  {
    slug: 'lowcodejs',
    title: 'LowCodeJS',
    client: {
      en: 'Open source, free and self-hosted',
      'pt-BR': 'Código aberto, gratuito e auto-hospedado',
      es: 'Código abierto, gratuito y autoalojado',
    },
    summary: {
      en: 'Build online databases and management apps without programming.',
      'pt-BR':
        'Crie bancos de dados online e aplicações gerenciais sem programar.',
      es: 'Cree bases de datos en línea y aplicaciones de gestión sin programar.',
    },
    description: {
      en: 'An open source low-code platform to build online databases and management applications without programming: custom lists and tables with configurable fields, validations and business rules, granular permissions and collaboration modes. MIT licence, self-hosted, no cloud lock-in.',
      'pt-BR':
        'Plataforma low-code de código aberto para criar bancos de dados online e aplicações gerenciais sem programar: listas e tabelas personalizadas com campos configuráveis, validações e regras de negócio, permissões granulares e modos de colaboração. Licença MIT, auto-hospedada, sem dependência de nuvem.',
      es: 'Plataforma low-code de código abierto para crear bases de datos en línea y aplicaciones de gestión sin programar: listas y tablas personalizadas con campos configurables, validaciones y reglas de negocio, permisos granulares y modos de colaboración. Licencia MIT, autoalojada, sin dependencia de la nube.',
    },
    image: lowcodejsShot,
    tech: ['React', 'Fastify', 'MongoDB', 'MCP'],
    url: 'https://lowcodejs.org',
    year: '2026',
    status: 'production',
  },
]

/** The featured case study in the portfolio: the flagged one, or the first. */
const flaggedProject = projects.find((project) => project.featured)
let leadProject = projects[0]
if (flaggedProject) leadProject = flaggedProject
export const featuredProject = leadProject

/** Interactive cases lead both grids. The remaining cards retain their editorial order. */
export const cases = projects.filter((project) => project.tasks)
export const otherProjects = projects.filter((project) => !project.tasks)
