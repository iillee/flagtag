import {
  rankRoundScores,
  podiumFinishers,
  stageFinishers,
  firstPlaceFinishers,
  placementBonusFor,
  computeRoundAwards,
  buildWinnersPayload,
  buildRoundPlacementProps,
  buildPlacementEvents,
  buildTopPlayersProp,
  buildDiscordWinnerMessage,
  type ScoreInput,
  type AwardConfig
} from '../src/server/podium'

const nameOf = (userId: string): string => `name-${userId.slice(2)}`
const BONUS = [5, 3, 1] as const
const CONFIG: AwardConfig = { participationCoins: 1, placementBonus: BONUS, coinsPerHoldSecond: 0.1 }

const places = (scores: ScoreInput[]) => rankRoundScores(scores).map((r) => [r.userId, r.place])

describe('round podium ranking', () => {
  describe('when every player has different whole seconds', () => {
    let scores: ScoreInput[]

    beforeEach(() => {
      scores = [
        { userId: '0xc', seconds: 20 },
        { userId: '0xa', seconds: 120.5 },
        { userId: '0xb', seconds: 80 },
        { userId: '0xd', seconds: 5 }
      ]
    })

    afterEach(() => {
      scores = []
    })

    it('should rank best first with places 1, 2, 3, 4', () => {
      expect(places(scores)).toEqual([['0xa', 1], ['0xb', 2], ['0xc', 3], ['0xd', 4]])
    })

    it('should report nobody as tied', () => {
      expect(rankRoundScores(scores).every((r) => r.tiedCount === 1)).toBe(true)
    })

    it('should keep the podium to the first three players', () => {
      expect(podiumFinishers(rankRoundScores(scores)).map((r) => r.userId)).toEqual(['0xa', '0xb', '0xc'])
    })
  })

  describe('when two players tie for first', () => {
    let scores: ScoreInput[]

    beforeEach(() => {
      scores = [
        { userId: '0xa', seconds: 100 },
        { userId: '0xb', seconds: 100 },
        { userId: '0xc', seconds: 50 }
      ]
    })

    afterEach(() => {
      scores = []
    })

    it('should use competition ranking 1, 1, 3', () => {
      expect(places(scores)).toEqual([['0xa', 1], ['0xb', 1], ['0xc', 3]])
    })

    it('should mark both first-place players as tied with a count of two', () => {
      expect(rankRoundScores(scores).slice(0, 2).map((r) => r.tiedCount)).toEqual([2, 2])
    })

    it('should return both as first-place finishers', () => {
      expect(firstPlaceFinishers(rankRoundScores(scores)).map((r) => r.userId)).toEqual(['0xa', '0xb'])
    })
  })

  describe('when two players tie for second', () => {
    it('should skip third place (1, 2, 2, 4)', () => {
      const scores = [
        { userId: '0xa', seconds: 100 },
        { userId: '0xb', seconds: 60 },
        { userId: '0xc', seconds: 60 },
        { userId: '0xd', seconds: 10 }
      ]
      expect(places(scores)).toEqual([['0xa', 1], ['0xb', 2], ['0xc', 2], ['0xd', 4]])
    })

    it('should leave the fourth player off the podium', () => {
      const scores = [
        { userId: '0xa', seconds: 100 },
        { userId: '0xb', seconds: 60 },
        { userId: '0xc', seconds: 60 },
        { userId: '0xd', seconds: 10 }
      ]
      expect(podiumFinishers(rankRoundScores(scores)).map((r) => r.userId)).toEqual(['0xa', '0xb', '0xc'])
    })
  })

  describe('when more than three players share podium places', () => {
    let ranked: ReturnType<typeof rankRoundScores>

    beforeEach(() => {
      ranked = rankRoundScores([
        { userId: '0xa', seconds: 90 },
        { userId: '0xb', seconds: 90 },
        { userId: '0xc', seconds: 90 },
        { userId: '0xd', seconds: 90 },
        { userId: '0xe', seconds: 10 }
      ])
    })

    afterEach(() => {
      ranked = []
    })

    it('should give all four tied players first place', () => {
      expect(ranked.filter((r) => r.place === 1)).toHaveLength(4)
    })

    it('should place the next player fifth, off the podium', () => {
      expect(ranked[4].place).toBe(5)
    })

    it('should keep all four tied players on the podium list used for coins, Discord and PostHog', () => {
      expect(podiumFinishers(ranked)).toHaveLength(4)
    })

    it('should cap the physical stage at three entries', () => {
      expect(stageFinishers(ranked)).toHaveLength(3)
    })

    it('should still label every stage entry with its true place', () => {
      expect(stageFinishers(ranked).map((r) => r.place)).toEqual([1, 1, 1])
    })
  })

  describe('when fractional seconds differ but whole seconds match', () => {
    it('should treat the players as tied, matching the scoreboard the players see', () => {
      expect(places([{ userId: '0xa', seconds: 120.9 }, { userId: '0xb', seconds: 120.1 }])).toEqual([['0xa', 1], ['0xb', 1]])
    })

    it('should report the shared whole-second value', () => {
      expect(rankRoundScores([{ userId: '0xa', seconds: 120.9 }, { userId: '0xb', seconds: 120.1 }]).map((r) => r.wholeSeconds)).toEqual([120, 120])
    })
  })

  describe('when scores are invalid or duplicated', () => {
    it('should ignore zero, negative, NaN and empty-wallet entries', () => {
      const scores = [
        { userId: '0xa', seconds: 0 },
        { userId: '0xb', seconds: -4 },
        { userId: '0xc', seconds: NaN },
        { userId: '', seconds: 50 },
        { userId: '0xd', seconds: 3 }
      ]
      expect(places(scores)).toEqual([['0xd', 1]])
    })

    it('should merge the same wallet in different case using its best score', () => {
      const ranked = rankRoundScores([{ userId: '0xABC', seconds: 10 }, { userId: '0xabc', seconds: 30 }, { userId: '0xdef', seconds: 20 }])
      expect(ranked.map((r) => [r.userId, r.wholeSeconds, r.place])).toEqual([['0xabc', 30, 1], ['0xdef', 20, 2]])
    })
  })

  describe('when nobody scored', () => {
    it('should return an empty ranking', () => {
      expect(rankRoundScores([{ userId: '0xa', seconds: 0 }])).toEqual([])
    })
  })

  describe('when input order changes', () => {
    it('should produce the same ranking (ties ordered by raw seconds then wallet)', () => {
      const scores = [
        { userId: '0xb', seconds: 100.2 },
        { userId: '0xa', seconds: 100.7 },
        { userId: '0xc', seconds: 100.7 }
      ]
      expect(rankRoundScores(scores)).toEqual(rankRoundScores([...scores].reverse()))
    })

    it('should order tied players by raw seconds descending, then wallet', () => {
      const ranked = rankRoundScores([
        { userId: '0xb', seconds: 100.2 },
        { userId: '0xc', seconds: 100.7 },
        { userId: '0xa', seconds: 100.7 }
      ])
      expect(ranked.map((r) => r.userId)).toEqual(['0xa', '0xc', '0xb'])
    })
  })
})

describe('placement bonus lookup', () => {
  it('should return the configured bonus for places 1 to 3', () => {
    expect([1, 2, 3].map((p) => placementBonusFor(p, BONUS))).toEqual([5, 3, 1])
  })

  it('should return zero off the podium or for invalid places', () => {
    expect([0, 4, -1, 1.5, NaN].map((p) => placementBonusFor(p, BONUS))).toEqual([0, 0, 0, 0, 0])
  })
})

describe('round coin awards', () => {
  const byUser = (awards: ReturnType<typeof computeRoundAwards>) => Object.fromEntries(awards.map((a) => [a.userId, a]))

  describe('when places are distinct', () => {
    it('should pay 5, 3, 1 placement bonuses to the top three', () => {
      const awards = byUser(
        computeRoundAwards(
          [
            { userId: '0xa', seconds: 100 },
            { userId: '0xb', seconds: 50 },
            { userId: '0xc', seconds: 20 },
            { userId: '0xd', seconds: 10 }
          ],
          CONFIG
        )
      )
      expect([awards['0xa'].placementBonus, awards['0xb'].placementBonus, awards['0xc'].placementBonus, awards['0xd'].placementBonus]).toEqual([5, 3, 1, 0])
    })

    it('should add participation and floored hold-time coins to the total', () => {
      const awards = byUser(computeRoundAwards([{ userId: '0xa', seconds: 109.9 }], CONFIG))
      expect(awards['0xa'].total).toBe(1 + 10 + 5)
    })
  })

  describe('when two players tie for first', () => {
    it('should pay both the first-place bonus and the next player the third-place bonus', () => {
      const awards = byUser(
        computeRoundAwards(
          [
            { userId: '0xa', seconds: 100 },
            { userId: '0xb', seconds: 100.5 },
            { userId: '0xc', seconds: 50 }
          ],
          CONFIG
        )
      )
      expect([awards['0xa'].placementBonus, awards['0xb'].placementBonus, awards['0xc'].placementBonus]).toEqual([5, 5, 1])
    })

    it('should report rank 1 to both tied players and rank 3 to the next', () => {
      const awards = byUser(
        computeRoundAwards([{ userId: '0xa', seconds: 100 }, { userId: '0xb', seconds: 100 }, { userId: '0xc', seconds: 50 }], CONFIG)
      )
      expect([awards['0xa'].place, awards['0xb'].place, awards['0xc'].place]).toEqual([1, 1, 3])
    })
  })

  describe('when two players tie for second', () => {
    it('should pay both the second-place bonus and nobody the third-place bonus', () => {
      const awards = byUser(
        computeRoundAwards(
          [
            { userId: '0xa', seconds: 100 },
            { userId: '0xb', seconds: 60 },
            { userId: '0xc', seconds: 60 },
            { userId: '0xd', seconds: 10 }
          ],
          CONFIG
        )
      )
      expect([awards['0xa'].placementBonus, awards['0xb'].placementBonus, awards['0xc'].placementBonus, awards['0xd'].placementBonus]).toEqual([5, 3, 3, 0])
    })
  })

  describe('when a participant never held the flag', () => {
    it('should give only the participation coin and place 0', () => {
      const awards = byUser(computeRoundAwards([{ userId: '0xa', seconds: 30 }, { userId: '0xidle', seconds: 0 }], CONFIG))
      expect([awards['0xidle'].place, awards['0xidle'].placementBonus, awards['0xidle'].total]).toEqual([0, 0, 1])
    })

    it('should not give anyone a placement when nobody scored', () => {
      const awards = computeRoundAwards([{ userId: '0xa', seconds: 0 }, { userId: '0xb', seconds: 0 }], CONFIG)
      expect(awards.map((a) => [a.place, a.placementBonus])).toEqual([[0, 0], [0, 0]])
    })
  })

  describe('when the same wallet appears twice', () => {
    it('should award it once using its best score', () => {
      const awards = computeRoundAwards([{ userId: '0xA', seconds: 10 }, { userId: '0xa', seconds: 40 }], CONFIG)
      expect(awards.map((a) => [a.userId, a.seconds, a.place])).toEqual([['0xa', 40, 1]])
    })
  })
})

describe('client winners payload', () => {
  it('should list stage finishers best first with name, whole seconds and true place', () => {
    const ranked = rankRoundScores([{ userId: '0xa', seconds: 100.9 }, { userId: '0xb', seconds: 100.2 }, { userId: '0xc', seconds: 7 }])
    expect(buildWinnersPayload(ranked, nameOf)).toEqual([
      { userId: '0xa', name: 'name-a', seconds: 100, place: 1 },
      { userId: '0xb', name: 'name-b', seconds: 100, place: 1 },
      { userId: '0xc', name: 'name-c', seconds: 7, place: 3 }
    ])
  })

  it('should cap the payload at three entries', () => {
    const ranked = rankRoundScores(['0xa', '0xb', '0xc', '0xd'].map((userId) => ({ userId, seconds: 60 })))
    expect(buildWinnersPayload(ranked, nameOf)).toHaveLength(3)
  })

  it('should be empty when nobody scored', () => {
    expect(buildWinnersPayload([], nameOf)).toEqual([])
  })
})

describe('PostHog placement properties', () => {
  const input = (scores: ScoreInput[], participantCount?: number) => ({
    matchId: '20261202-19-08',
    roundEndUtc: '2026-12-02T19:40:00.000Z',
    ranked: rankRoundScores(scores),
    nameOf,
    participantCount
  })

  describe('when three players finish without ties', () => {
    let props: Record<string, unknown>

    beforeEach(() => {
      props = buildRoundPlacementProps(
        input([{ userId: '0xaaa', seconds: 123.2 }, { userId: '0xbbb', seconds: 109.5 }, { userId: '0xccc', seconds: 16.8 }, { userId: '0xddd', seconds: 2 }], 7)
      )
    })

    afterEach(() => {
      props = {}
    })

    it('should flatten first, second and third with name, wallet and whole seconds', () => {
      expect([props.first_name, props.first_wallet, props.first_seconds]).toEqual(['name-aaa', '0xaaa', 123])
      expect([props.second_name, props.second_wallet, props.second_seconds]).toEqual(['name-bbb', '0xbbb', 109])
      expect([props.third_name, props.third_wallet, props.third_seconds]).toEqual(['name-ccc', '0xccc', 16])
    })

    it('should flag nobody as tied', () => {
      expect([props.first_tied, props.second_tied, props.third_tied, props.any_tie]).toEqual([false, false, false, false])
    })

    it('should report scorer and participant counts', () => {
      expect([props.scorer_count, props.participant_count]).toEqual([4, 7])
    })
  })

  describe('when two players tie for first', () => {
    let props: Record<string, unknown>

    beforeEach(() => {
      props = buildRoundPlacementProps(input([{ userId: '0xaaa', seconds: 100 }, { userId: '0xbbb', seconds: 100 }, { userId: '0xccc', seconds: 40 }]))
    })

    afterEach(() => {
      props = {}
    })

    it('should join the tied names and wallets in matching order', () => {
      expect([props.first_name, props.first_wallet]).toEqual(['name-aaa + name-bbb', '0xaaa + 0xbbb'])
    })

    it('should flag the tie and report both players', () => {
      expect([props.first_tied, props.first_count, props.any_tie]).toEqual([true, 2, true])
    })

    it('should leave second place empty and put the next player third', () => {
      expect([props.second_name, props.second_wallet, props.second_seconds, props.second_count]).toEqual([null, null, null, 0])
      expect([props.third_name, props.third_seconds]).toEqual(['name-ccc', 40])
    })
  })

  describe('when fewer than three players scored', () => {
    it('should leave the missing places null', () => {
      const props = buildRoundPlacementProps(input([{ userId: '0xaaa', seconds: 30 }]))
      expect([props.second_name, props.second_wallet, props.third_name, props.third_seconds]).toEqual([null, null, null, null])
    })

    it('should omit participant_count when it is unknown', () => {
      expect('participant_count' in buildRoundPlacementProps(input([{ userId: '0xaaa', seconds: 30 }]))).toBe(false)
    })
  })

  describe('when nobody scored', () => {
    it('should report zero scorers and no placements', () => {
      const props = buildRoundPlacementProps(input([]))
      expect([props.scorer_count, props.first_name, props.first_count]).toEqual([0, null, 0])
    })
  })
})

describe('PostHog round_placement events', () => {
  it('should emit one event per podium finisher keyed by wallet', () => {
    const events = buildPlacementEvents({
      matchId: '20261202-04-07',
      roundEndUtc: '2026-12-02T04:35:00.000Z',
      ranked: rankRoundScores([{ userId: '0xaaa', seconds: 123 }, { userId: '0xbbb', seconds: 109 }, { userId: '0xccc', seconds: 16 }, { userId: '0xddd', seconds: 1 }]),
      nameOf
    })
    expect(events.map((e) => [e.distinctId, e.properties.placement, e.properties.display_name, e.properties.seconds, e.properties.tied])).toEqual([
      ['0xaaa', 1, 'name-aaa', 123, false],
      ['0xbbb', 2, 'name-bbb', 109, false],
      ['0xccc', 3, 'name-ccc', 16, false]
    ])
  })

  it('should carry the match id, wallet and label on every event', () => {
    const [event] = buildPlacementEvents({
      matchId: '20261202-04-07',
      roundEndUtc: '2026-12-02T04:35:00.000Z',
      ranked: rankRoundScores([{ userId: '0xaaa', seconds: 123 }]),
      nameOf
    })
    expect([event.properties.match_id, event.properties.wallet, event.properties.placement_label, event.properties.scorer_count]).toEqual([
      '20261202-04-07',
      '0xaaa',
      '1st',
      1
    ])
  })

  it('should emit shared places for ties, including every tied podium player beyond three', () => {
    const events = buildPlacementEvents({
      matchId: 'm',
      roundEndUtc: 'r',
      ranked: rankRoundScores(['0xa', '0xb', '0xc', '0xd'].map((userId) => ({ userId, seconds: 60 }))),
      nameOf
    })
    expect(events.map((e) => [e.properties.placement, e.properties.tied, e.properties.tied_count])).toEqual([
      [1, true, 4],
      [1, true, 4],
      [1, true, 4],
      [1, true, 4]
    ])
  })

  it('should emit nothing when nobody scored', () => {
    expect(buildPlacementEvents({ matchId: 'm', roundEndUtc: 'r', ranked: [], nameOf })).toEqual([])
  })

  it('should keep the legacy top_players shape with extra place and wallet', () => {
    const ranked = rankRoundScores([{ userId: '0xaaa', seconds: 50.5 }, { userId: '0xbbb', seconds: 20 }])
    expect(buildTopPlayersProp(ranked, nameOf)).toEqual([
      { name: 'name-aaa', seconds: 50, place: 1, wallet: '0xaaa' },
      { name: 'name-bbb', seconds: 20, place: 2, wallet: '0xbbb' }
    ])
  })
})

describe('Discord winner announcement', () => {
  it('should announce a single winner with the existing format', () => {
    const ranked = rankRoundScores([{ userId: '0xaaa', seconds: 50 }, { userId: '0xbbb', seconds: 20 }])
    expect(buildDiscordWinnerMessage('20261202-19-08', ranked, nameOf)).toBe('`[20261202-19-08]` 🏆 Winner: **name-aaa** (0xaaa)')
  })

  it('should announce every player tied for first', () => {
    const ranked = rankRoundScores([{ userId: '0xaaa', seconds: 50 }, { userId: '0xbbb', seconds: 50 }, { userId: '0xccc', seconds: 20 }])
    expect(buildDiscordWinnerMessage('m', ranked, nameOf)).toBe('`[m]` 🏆 Tie between **name-aaa** (0xaaa) & **name-bbb** (0xbbb)')
  })

  it('should return null when nobody scored', () => {
    expect(buildDiscordWinnerMessage('m', [], nameOf)).toBeNull()
  })
})

describe('one ranking feeds every consumer', () => {
  it('should agree on every player\'s place across coins, payload and PostHog events', () => {
    const scores = [
      { userId: '0xa', seconds: 140.4 },
      { userId: '0xb', seconds: 140.9 },
      { userId: '0xc', seconds: 99 },
      { userId: '0xd', seconds: 99.5 },
      { userId: '0xe', seconds: 12 },
      { userId: '0xf', seconds: 0 }
    ]
    const ranked = rankRoundScores(scores)
    const awardPlace = Object.fromEntries(computeRoundAwards(scores, CONFIG).map((a) => [a.userId, a.place]))
    const payloadPlace = Object.fromEntries(buildWinnersPayload(ranked, nameOf).map((p) => [p.userId, p.place]))
    const eventPlace = Object.fromEntries(
      buildPlacementEvents({ matchId: 'm', roundEndUtc: 'r', ranked, nameOf }).map((e) => [e.distinctId, e.properties.placement])
    )
    expect(awardPlace).toMatchObject(eventPlace)
    expect(awardPlace).toMatchObject(payloadPlace)
    expect(eventPlace).toEqual({ '0xa': 1, '0xb': 1, '0xc': 3, '0xd': 3 })
  })
})
