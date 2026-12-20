import { createEmptyCard, fsrs, generatorParameters, Rating, type Grade } from 'ts-fsrs';
import type { MasteryStage, SavedContext, UserWordState } from '../types';
import { db } from '../db/database';

const scheduler = fsrs(
  generatorParameters({
    enable_fuzz: true,
    maximum_interval: 180,
  }),
);

export function createInitialWordState(lexemeId: string, stage: MasteryStage = 'learning'): UserWordState {
  return {
    lexemeId,
    stage,
    fsrs: createEmptyCard(new Date()),
    exposureCount: 1,
    lookupCount: 1,
    inNekoNotebook: false,
    savedContexts: [],
    updatedAt: Date.now(),
  };
}

export async function recordWordLookup(
  lexemeId: string,
  context?: Omit<SavedContext, 'savedAt'>,
): Promise<UserWordState> {
  const existing = await db.userWords.get(lexemeId);
  const now = Date.now();

  if (!existing) {
    const created = createInitialWordState(lexemeId, 'learning');
    if (context) {
      created.savedContexts.push({ ...context, savedAt: now });
    }
    await db.userWords.put(created);
    return created;
  }

  const nextContexts = [...existing.savedContexts];
  if (context && !nextContexts.some((c) => c.sentence === context.sentence)) {
    nextContexts.unshift({ ...context, savedAt: now });
  }

  const updated: UserWordState = {
    ...existing,
    lookupCount: existing.lookupCount + 1,
    exposureCount: existing.exposureCount + 1,
    stage: existing.stage === 'new' || existing.stage === 'encountered' ? 'learning' : existing.stage,
    savedContexts: nextContexts.slice(0, 6),
    updatedAt: now,
  };
  await db.userWords.put(updated);
  return updated;
}

export async function addWordsToNekoNotebook(lexemeIds: string[]): Promise<void> {
  const now = Date.now();
  for (const lexemeId of lexemeIds) {
    const existing = await db.userWords.get(lexemeId);
    if (!existing) {
      const created = createInitialWordState(lexemeId, 'learning');
      created.inNekoNotebook = true;
      await db.userWords.put(created);
    } else {
      await db.userWords.put({
        ...existing,
        inNekoNotebook: true,
        stage: existing.stage === 'mastered' ? 'familiar' : 'learning',
        updatedAt: now,
      });
    }
  }
}

export async function setWordStage(lexemeId: string, stage: MasteryStage): Promise<UserWordState> {
  const existing = (await db.userWords.get(lexemeId)) ?? createInitialWordState(lexemeId, stage);
  const updated: UserWordState = {
    ...existing,
    stage,
    inNekoNotebook: stage === 'mastered' ? false : existing.inNekoNotebook,
    updatedAt: Date.now(),
  };
  await db.userWords.put(updated);
  return updated;
}

export async function reviewWordWithFsrs(lexemeId: string, rating: Grade): Promise<UserWordState> {
  const existing = (await db.userWords.get(lexemeId)) ?? createInitialWordState(lexemeId, 'learning');
  const now = new Date();
  const result = scheduler.repeat(existing.fsrs, now);
  const scheduled = result[rating];

  let nextStage: MasteryStage = existing.stage;
  if (rating === Rating.Again) {
    nextStage = 'learning';
  } else if (rating === Rating.Hard) {
    nextStage = 'learning';
  } else if (rating === Rating.Good) {
    nextStage = scheduled.card.reps >= 2 ? 'familiar' : 'learning';
  } else if (rating === Rating.Easy) {
    nextStage = scheduled.card.reps >= 2 ? 'mastered' : 'familiar';
  }

  const updated: UserWordState = {
    ...existing,
    fsrs: scheduled.card,
    stage: nextStage,
    inNekoNotebook: rating >= Rating.Good ? false : existing.inNekoNotebook,
    updatedAt: Date.now(),
  };
  await db.userWords.put(updated);
  return updated;
}

export function isCardDue(state: UserWordState): boolean {
  if (state.inNekoNotebook) return true;
  if (state.stage === 'mastered') return false;
  const dueTime = new Date(state.fsrs.due).getTime();
  return dueTime <= Date.now() + 1000 * 60 * 60 * 12; // due within 12h
}

export { Rating };
