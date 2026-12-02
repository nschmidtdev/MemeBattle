import type {
  ChaosRule,
  GameMode,
  MemeEntry,
  RoundBuddyPick,
  RoundResult,
  VoteTally,
} from './types'
import { MEME_BUDDY_POINTS, computeBuddyOutcome, computeScore } from './scoring'
import type { BuddyPickInput } from './scoring'

/**
 * The per-player data needed to assemble a round result. This is a value
 * snapshot; the pure assembler never mutates lobby or player state.
 */
export interface RoundResultPlayer {
  id: string
  username: string
  avatar: string
  color: string
  /** Cumulative score before this round (used to compute the results totals). */
  totalScore: number
  /** Meme index this player gave their Meme Buddy to this round, or null. */
  buddyIndex: number | null
}

export interface RoundResultInput {
  round: number
  mode: GameMode
  rule: ChaosRule | null
  memes: MemeEntry[]
  tallies: ReadonlyMap<number, VoteTally>
  players: RoundResultPlayer[]
}

/**
 * Pure, deterministic assembly of a finished round's result payload:
 * vote scoring, Meme Buddy resolution, ranking, and per-player totals.
 * Side effects (mutating player totals, collecting the final gallery,
 * broadcasting, phase changes) stay with the caller.
 */
export function assembleRoundResult(input: RoundResultInput): { result: RoundResult } {
  const { round, mode, rule, memes, tallies, players } = input
  const relaxed = mode === 'relaxed'
  const multiplier = rule === 'double' ? 2 : 1

  const voteScored = memes.map((meme, index) => {
    const votes = tallies.get(index) ?? { up: 0, down: 0, meh: 0 }
    return {
      meme,
      index,
      votes,
      voteScore: relaxed ? 0 : computeScore(votes) * multiplier,
    }
  })

  // Only picks that resolve to another player's meme count. pickBuddy already
  // guarantees this; the check also protects against stale picks after a kick.
  // Relaxed rounds have no scoring, so they ignore Buddy picks entirely.
  const buddyPicks: Array<{ picker: RoundResultPlayer; index: number }> = []
  const buddyPlayerIds: string[][] = memes.map(() => [])
  if (!relaxed) {
    for (const pl of players) {
      const index = pl.buddyIndex
      if (index === null) continue
      const meme = Number.isInteger(index) ? memes[index] : undefined
      if (!meme || meme.playerId === pl.id) continue
      buddyPicks.push({ picker: pl, index })
      buddyPlayerIds[index].push(pl.id)
    }
  }
  const picks: BuddyPickInput[] = buddyPicks.map(({ picker, index }) => ({
    playerId: picker.id,
    index,
  }))
  const { memeScores, memeBuddyCounts, pickerBonuses } = relaxed
    ? {
        memeScores: voteScored.map(() => 0),
        memeBuddyCounts: voteScored.map(() => 0),
        pickerBonuses: {} as Record<string, number>,
      }
    : computeBuddyOutcome(
        voteScored.map((entry) => entry.voteScore),
        picks,
      )
  const scored = voteScored.map((entry, index) => ({
    ...entry,
    score: memeScores[index],
    buddyCount: memeBuddyCounts[index],
    buddyBonus: MEME_BUDDY_POINTS * memeBuddyCounts[index],
    buddyPlayerIds: buddyPlayerIds[index],
  }))

  const playersMap: RoundResult['players'] = {}
  const totals: Record<string, number> = {}
  const roundTotals: Record<string, number> = {}
  for (const pl of players) {
    playersMap[pl.id] = { username: pl.username, avatar: pl.avatar, color: pl.color }
    // The picker bonus is earned in addition to the player's own meme score.
    const entry = scored.find((m) => m.meme.playerId === pl.id)
    const memeScore = entry ? entry.score : 0
    const roundTotal = memeScore + (pickerBonuses[pl.id] ?? 0)
    totals[pl.id] = pl.totalScore + roundTotal
    roundTotals[pl.id] = roundTotal
  }

  const buddies: RoundBuddyPick[] = buddyPicks.map(({ picker, index }) => {
    const target = memes[index]
    return {
      playerId: picker.id,
      username: picker.username,
      targetPlayerId: target.playerId,
      targetUsername: target.username,
      index,
      bonus: pickerBonuses[picker.id] ?? 0,
    }
  })

  const result: RoundResult = {
    round,
    gameMode: mode,
    rule,
    memes: scored.map(({ meme, index, votes, voteScore, score, buddyBonus, buddyCount, buddyPlayerIds: ids }) => ({
      index,
      playerId: meme.playerId,
      username: meme.username,
      score,
      voteScore,
      buddyBonus,
      buddyCount,
      buddyPlayerIds: ids,
      template: meme.template,
      submission: meme.submission,
      up: votes.up,
      down: votes.down,
      meh: votes.meh,
      rank: 1 + scored.filter((entry) => entry.score > score).length,
    })),
    totals,
    roundTotals,
    buddies,
    players: playersMap,
  }

  return { result }
}
