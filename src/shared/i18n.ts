/**
 * i18n.ts — tiny strings table + t(key) helper for EN / ES (Latin American) / PT (Brazilian).
 *
 * Pure TypeScript with no SDK imports so it can be unit-tested and used from both
 * UI and systems. The active language is plain module state: default English,
 * switched by the EN | ES | PT toggle (title splash + tutorial carousel).
 *
 * The client has no durable per-player storage, so the choice lasts for the session.
 *
 * Placeholders use {name} syntax, e.g. t('hud.wins', { name: 'Ana' }).
 * A missing key falls back to English, then to the key itself, so a typo can
 * never crash a UI render.
 */

export type Lang = 'en' | 'es' | 'pt'

export const LANGS: readonly Lang[] = ['en', 'es', 'pt']

export const LANG_LABEL: Record<Lang, string> = { en: 'EN', es: 'ES', pt: 'PT' }

type Entry = Record<Lang, string>

export const STRINGS = {
  // ── Common buttons ──
  'ui.close': { en: 'Close', es: 'Cerrar', pt: 'Fechar' },
  'ui.next': { en: 'Next', es: 'Siguiente', pt: 'Próximo' },
  'ui.back': { en: 'Back', es: 'Atrás', pt: 'Voltar' },
  'ui.start': { en: 'Start', es: 'Empezar', pt: 'Começar' },
  'ui.start.short': { en: 'Start', es: 'Jugar', pt: 'Jogar' },

  // ── Title splash ──
  'title.tagline': {
    en: 'A multiplayer keep away game!',
    es: '¡Un juego multijugador para quedarte con la bandera!',
    pt: 'Um jogo multiplayer para ficar com a bandeira!'
  },
  'title.continue': {
    en: 'Click anywhere to continue',
    es: 'Haz clic en cualquier lugar para continuar',
    pt: 'Clique em qualquer lugar para continuar'
  },

  // ── Tutorial cards (titles sit in the blank area of panel1–4.png) ──
  'tutorial.c1.title': {
    en: 'Grab the Flag to Earn Points',
    es: 'Agarra la bandera para sumar puntos',
    pt: 'Pegue a bandeira para ganhar pontos'
  },
  'tutorial.c1.body': {
    en: 'Hold the flag to score 1 point every second. Longest hold at the end of the 5-minute round wins!',
    es: 'Cada segundo con la bandera suma 1 punto. ¡Gana quien la tenga más tiempo al final de la ronda de 5 minutos!',
    pt: 'Cada segundo com a bandeira vale 1 ponto. Quem segurar mais tempo no fim da rodada de 5 minutos vence!'
  },
  'tutorial.c1.perSecond': { en: '/ SECOND', es: 'SEGUNDO', pt: 'SEGUNDO' },

  'tutorial.c2.title': {
    en: 'Use Weapons to Steal the Flag',
    es: 'Usa las armas para robar la bandera',
    pt: 'Use as armas para roubar a bandeira'
  },
  'tutorial.c2.body': {
    en: 'Press E to throw a boomerang or F to drop a banana. Bumping the carrier also steals the flag.',
    es: 'Pulsa E para lanzar un bumerán o F para soltar una banana. Chocar con quien la lleva también se la quita.',
    pt: 'Pressione E para lançar um bumerangue ou F para soltar uma banana. Encostar em quem a leva também rouba a bandeira.'
  },
  'tutorial.c2.body.mobile': {
    en: 'Throw a boomerang or drop a banana. Bumping the carrier also steals the flag.',
    es: 'Lanza un bumerán o suelta una banana. Chocar con quien la lleva también se la quita.',
    pt: 'Lance um bumerangue ou solte uma banana. Encostar em quem a leva também rouba a bandeira.'
  },

  'tutorial.c3.title': {
    en: 'Win to Earn Coins and Credits',
    es: 'Gana para conseguir monedas y créditos',
    pt: 'Vença para ganhar moedas e créditos'
  },
  'tutorial.c3.body': {
    en: 'Top 3 players earn a coin bonus at the end of each round. The winner also earns a flag. Credits are given as prizes during scheduled events.',
    es: 'Los 3 primeros jugadores ganan un bono de monedas al final de cada ronda. El ganador también obtiene una bandera. Los créditos se entregan como premios en los eventos programados.',
    pt: 'Os 3 primeiros jogadores ganham um bônus de moedas no fim de cada rodada. O vencedor também ganha uma bandeira. Os créditos são dados como prêmios em eventos programados.'
  },

  'tutorial.c4.title': { en: 'Upgrade Gear at Chests', es: 'Mejora tu equipo en los cofres', pt: 'Melhore seu equipamento nos baús' },
  'tutorial.c4.body': {
    en: 'Spend coins at the chest on boomerangs, bombs and music. Some upgrades also need Flags.',
    es: 'Gasta monedas en el cofre: bumeranes, bombas y música. Algunas mejoras también piden Banderas.',
    pt: 'Gaste moedas no baú em bumerangues, bombas e músicas. Alguns itens também pedem Bandeiras.'
  },

  'tutorial.controls': {
    en: 'E  Boomerang    ·    F  Banana    ·    3  Drop flag    ·    2  Mute    ·    1  UI size',
    es: 'E  Bumerán    ·    F  Banana    ·    3  Soltar    ·    2  Silenciar    ·    1  Tamaño UI',
    pt: 'E  Bumerangue    ·    F  Banana    ·    3  Soltar    ·    2  Silenciar    ·    1  Tamanho da UI'
  },

  // ── Core HUD: round end ──
  'hud.roundOver': { en: 'Round Over', es: 'Fin de la ronda', pt: 'Fim da rodada' },
  'hud.wins': { en: '{name} Wins!', es: '¡{name} gana!', pt: '{name} venceu!' },
  'hud.noCoins': { en: 'No coins earned', es: 'No ganaste monedas', pt: 'Você não ganhou moedas' },
  'hud.youEarned': { en: 'You Earned', es: 'Ganaste', pt: 'Você ganhou' },
  'hud.participation': { en: 'Participation: +{n}', es: 'Participación: +{n}', pt: 'Participação: +{n}' },
  'hud.holdTime': {
    en: 'Flag Hold Time: +{n}',
    es: 'Tiempo con la bandera: +{n}',
    pt: 'Tempo com a bandeira: +{n}'
  },
  'hud.place1': { en: '1st Place Bonus: +{n}', es: 'Bono por 1.er lugar: +{n}', pt: 'Bônus de 1º lugar: +{n}' },
  'hud.place2': { en: '2nd Place Bonus: +{n}', es: 'Bono por 2.º lugar: +{n}', pt: 'Bônus de 2º lugar: +{n}' },
  'hud.place3': { en: '3rd Place Bonus: +{n}', es: 'Bono por 3.er lugar: +{n}', pt: 'Bônus de 3º lugar: +{n}' },
  'hud.winningFlag': { en: 'Winning: +1 Flag', es: 'Victoria: +1 bandera', pt: 'Vitória: +1 bandeira' },
  'hud.nextRound': {
    en: 'Next round in {n}...',
    es: 'Próxima ronda en {n}...',
    pt: 'Próxima rodada em {n}...'
  },

  // ── Core HUD: death overlays ──
  'death.drowned': { en: 'You Drowned!', es: '¡Te ahogaste!', pt: 'Você se afogou!' },
  'death.lightning': {
    en: 'You were struck by lightning!',
    es: '¡Te cayó un rayo!',
    pt: 'Você foi atingido por um raio!'
  },
  'death.ghost': {
    en: 'You were scared to death!',
    es: '¡Te mataron del susto!',
    pt: 'Você morreu de susto!'
  },
  'death.respawn': { en: 'Respawning in {n}...', es: 'Reapareciendo en {n}...', pt: 'Renascendo em {n}...' },

  // ── Core HUD: lightning prompt ──
  'lightning.dropDesktop': { en: 'Press 3 to Drop!', es: '¡Presiona 3 para soltarla!', pt: 'Aperte 3 para soltar!' },
  'lightning.dropMobile': { en: 'Drop Flag!', es: '¡Suelta la bandera!', pt: 'Solte a bandeira!' },

  // ── Core HUD: scoreboard ──
  'hud.scoreboard': { en: 'Scoreboard', es: 'Marcador', pt: 'Placar' },
  'hud.waiting': {
    en: 'Waiting for players...',
    es: 'Esperando jugadores...',
    pt: 'Aguardando jogadores...'
  },
  'hud.score': { en: 'Score:', es: 'Puntos:', pt: 'Pontos:' },

  // ── Ability ready-state tooltips (Cryocene-style short CTAs) ──
  'ability.throw': { en: 'THROW', es: 'LANZAR', pt: 'LANÇAR' },
  'ability.drop': { en: 'DROP', es: 'SOLTAR', pt: 'SOLTAR' },
  'ability.throw.short': { en: 'THROW', es: 'LANZAR', pt: 'LANÇAR' },
  'ability.drop.short': { en: 'DROP', es: 'SOLTAR', pt: 'SOLTAR' },

  // ── In-world leaderboard board (3D TextShapes) ──
  'board.title': { en: 'LEADERBOARD', es: 'CLASIFICACIÓN', pt: 'CLASSIFICAÇÃO' },
  'board.tab.daily': { en: 'DAILY', es: 'DIARIO', pt: 'DIÁRIO' },
  'board.tab.alltime': { en: 'ALL TIME', es: 'HISTÓRICO', pt: 'HISTÓRICO' },
  'board.tab.latest': { en: 'LATEST', es: 'ÚLTIMAS', pt: 'ÚLTIMAS' },
  'board.hover.daily': { en: 'Daily Wins', es: 'Victorias del día', pt: 'Vitórias do dia' },
  'board.hover.alltime': { en: 'All Time', es: 'Histórico', pt: 'Histórico' },
  'board.hover.latest': { en: 'Latest Rounds', es: 'Últimas rondas', pt: 'Últimas rodadas' },
  'board.hover.prev': { en: 'Previous Page', es: 'Página anterior', pt: 'Página anterior' },
  'board.hover.next': { en: 'Next Page', es: 'Página siguiente', pt: 'Próxima página' },
  'board.round': { en: 'ROUND', es: 'RONDA', pt: 'RODADA' },
  'board.latest.empty': { en: 'No rounds yet', es: 'Aún no hay rondas', pt: 'Ainda não há rodadas' }
} satisfies Record<string, Entry>

export type StringKey = keyof typeof STRINGS

let currentLang: Lang = 'en'

export function getLang(): Lang {
  return currentLang
}

export function isLang(v: unknown): v is Lang {
  return v === 'en' || v === 'es' || v === 'pt'
}

/** Switch the active language. Unknown values are ignored. */
export function setLang(lang: Lang): void {
  if (isLang(lang)) currentLang = lang
}

/** Translate a key into the current language, substituting {placeholders}. */
export function t(key: StringKey, params?: Record<string, string | number>): string {
  const entry = (STRINGS as Record<string, Entry | undefined>)[key]
  let text = entry ? (entry[currentLang] || entry.en || key) : key
  if (params) {
    for (const k of Object.keys(params)) {
      text = text.split('{' + k + '}').join(String(params[k]))
    }
  }
  return text
}
