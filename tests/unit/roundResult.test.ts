import { describe, expect, it } from 'vitest'
import { assembleRoundResult, type RoundResultPlayer } from '../../src/lib/roundResult'
import { MEME_BUDDY_POINTS } from '../../src/lib/scoring'
import type { MemeEntry, VoteTally } from '../../src/lib/types'

function meme(playerId: string, username = playerId): MemeEntry {
  return {
    playerId,
    username,
    avatar: '🐶',
    color: '#ffffff',
    template: { id: 'tpl', name: 'Tpl', imageKey: 'public:test.svg', isFreeform: false, boxes: [] },
    submission: { texts: { a: 'hi' }, lines: [] },
  }
}

function player(
  id: string,
  options: { username?: string; totalScore?: number; buddyIndex?: number | null } = {},
): RoundResultPlayer {
  return {
    id,
    username: options.username ?? id,
    avatar: '🐶',
    color: '#ffffff',
    totalScore: options.totalScore ?? 0,
    buddyIndex: options.buddyIndex ?? null,
  }
}

function tally(up: number, down: number, meh = 0): VoteTally {
  return { up, down, meh }
}

describe('assembleRoundResult ranking', () => {
  it('gives equal scores the same competition rank (ties share a rank)', () => {
    const memes = [meme('a'), meme('b')]
    const tallies = new Map<number, VoteTally>([
      [0, tally(1, 0)],
      [1, tally(1, 0)],
    ])
    const out = assembleRoundResult({
      round: 1,
      mode: 'normal',
      rule: null,
      memes,
      tallies,
      players: [player('a'), player('b')],
    })

    expect(out.result.memes.map((m) => m.score)).toEqual([1000, 1000])
    expect(out.result.memes.map((m) => m.rank)).toEqual([1, 1])
  })

  it('orders distinct scores and shares the rank for the tied lower scores', () => {
    const memes = [meme('a'), meme('b'), meme('c')]
    const tallies = new Map<number, VoteTally>([
      [0, tally(1, 0)], // 1000 * 2 (double) = 2000
      [1, tally(0, 0)], // 0
      [2, tally(0, 0)], // 0
    ])
    const out = assembleRoundResult({
      round: 1,
      mode: 'normal',
      rule: 'double',
      memes,
      tallies,
      players: [player('a'), player('b'), player('c')],
    })

    expect(out.result.memes.map((m) => m.score)).toEqual([2000, 0, 0])
    expect(out.result.memes.map((m) => m.rank)).toEqual([1, 2, 2])
  })
})

describe('assembleRoundResult Meme Buddy', () => {
  it('adds the buddy points and gives the picker half the final score', () => {
    const memes = [meme('a', 'Alice'), meme('b', 'Bob')]
    const tallies = new Map<number, VoteTally>([
      [0, tally(1, 0)],
      [1, tally(1, 0)],
    ])
    const out = assembleRoundResult({
      round: 1,
      mode: 'normal',
      rule: null,
      memes,
      tallies,
      players: [player('a', { buddyIndex: 1 }), player('b', { buddyIndex: 0 })],
    })

    expect(out.result.memes.map((m) => m.score)).toEqual([1010, 1010])
    expect(out.result.memes.map((m) => m.buddyCount)).toEqual([1, 1])
    expect(out.result.memes.map((m) => m.buddyBonus)).toEqual([
      MEME_BUDDY_POINTS,
      MEME_BUDDY_POINTS,
    ])
    expect(out.result.memes.map((m) => m.rank)).toEqual([1, 1])
    // picker bonus = 1010 / 2 = 505
    expect(out.result.buddies.map((b) => b.bonus)).toEqual([505, 505])
    // own meme (1010) + picker bonus (505) = 1515 each
    expect(out.result.roundTotals).toEqual({ a: 1515, b: 1515 })
    expect(out.result.totals).toEqual({ a: 1515, b: 1515 })
  })

  it('keeps negative buddy bonuses negative (downvote + buddy -> -495)', () => {
    const memes = [meme('a', 'Alice'), meme('b', 'Bob')]
    const tallies = new Map<number, VoteTally>([
      [0, tally(0, 1)],
      [1, tally(0, 1)],
    ])
    const out = assembleRoundResult({
      round: 1,
      mode: 'normal',
      rule: null,
      memes,
      tallies,
      players: [player('a', { buddyIndex: 1 }), player('b', { buddyIndex: 0 })],
    })

    expect(out.result.memes.map((m) => m.voteScore)).toEqual([-1000, -1000])
    expect(out.result.memes.map((m) => m.score)).toEqual([-990, -990])
    expect(out.result.memes.map((m) => m.buddyBonus)).toEqual([10, 10])
    expect(out.result.memes.map((m) => m.rank)).toEqual([1, 1])
    expect(out.result.buddies.map((b) => b.bonus)).toEqual([-495, -495])
    // -990 (own meme) + -495 (picker bonus) = -1485 each
    expect(out.result.roundTotals).toEqual({ a: -1485, b: -1485 })
    expect(out.result.totals).toEqual({ a: -1485, b: -1485 })
  })
})

describe('assembleRoundResult relaxed path', () => {
  it('scores nothing, ignores buddy picks and keeps totals at zero', () => {
    const memes = [meme('a'), meme('b')]
    const tallies = new Map<number, VoteTally>([
      [0, tally(3, 0)],
      [1, tally(0, 5)],
    ])
    const out = assembleRoundResult({
      round: 1,
      mode: 'relaxed',
      rule: null,
      memes,
      tallies,
      players: [player('a', { buddyIndex: 1 }), player('b', { buddyIndex: 0 })],
    })

    expect(out.result.memes.map((m) => m.voteScore)).toEqual([0, 0])
    expect(out.result.memes.map((m) => m.score)).toEqual([0, 0])
    expect(out.result.memes.map((m) => m.buddyBonus)).toEqual([0, 0])
    expect(out.result.memes.map((m) => m.buddyCount)).toEqual([0, 0])
    expect(out.result.memes.every((m) => m.buddyPlayerIds.length === 0)).toBe(true)
    expect(out.result.buddies).toEqual([])
    expect(out.result.roundTotals).toEqual({ a: 0, b: 0 })
    expect(out.result.totals).toEqual({ a: 0, b: 0 })
  })
})

describe('assembleRoundResult null rule path', () => {
  it('passes the null rule through and applies no double multiplier', () => {
    const memes = [meme('a')]
    const tallies = new Map<number, VoteTally>([[0, tally(2, 1)]]) // 1000*(2-1)/3 = 333
    const out = assembleRoundResult({
      round: 2,
      mode: 'normal',
      rule: null,
      memes,
      tallies,
      players: [player('a')],
    })

    expect(out.result.round).toBe(2)
    expect(out.result.gameMode).toBe('normal')
    expect(out.result.rule).toBeNull()
    expect(out.result.memes[0].voteScore).toBe(333)
    expect(out.result.memes[0].score).toBe(333)
    expect(out.result.memes[0].rank).toBe(1)
  })
})

describe('assembleRoundResult totals and players', () => {
  it('carries the players map and adds the round total to the running total', () => {
    const memes = [meme('a', 'Alice')]
    const tallies = new Map<number, VoteTally>([[0, tally(1, 0)]])
    const out = assembleRoundResult({
      round: 2,
      mode: 'normal',
      rule: null,
      memes,
      tallies,
      players: [player('a', { username: 'Alice', totalScore: 500 }), player('b', { totalScore: 42 })],
    })

    expect(out.result.players).toEqual({
      a: { username: 'Alice', avatar: '🐶', color: '#ffffff' },
      b: { username: 'b', avatar: '🐶', color: '#ffffff' },
    })
    expect(out.result.roundTotals).toEqual({ a: 1000, b: 0 })
    expect(out.result.totals).toEqual({ a: 1500, b: 42 })
  })
})
