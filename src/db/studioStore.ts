import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { gameScores, layeredDesigns, users, videoAnimations } from './schema.ts';

export async function getOrCreateSqlUser(params: {
  uid: string;
  email: string;
  role?: string;
  displayName?: string;
}) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        role: params.role || 'parent',
        displayName: params.displayName || '',
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: params.email,
          displayName: params.displayName || '',
          updatedAt: new Date(),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Could not sync user account with database.', { cause: error });
  }
}

export async function listLayeredDesignsForUid(uid: string) {
  try {
    return await db
      .select({
        id: layeredDesigns.id,
        title: layeredDesigns.title,
        prompt: layeredDesigns.prompt,
        svgXml: layeredDesigns.svgXml,
        modelUsed: layeredDesigns.modelUsed,
        createdAt: layeredDesigns.createdAt,
        updatedAt: layeredDesigns.updatedAt,
      })
      .from(layeredDesigns)
      .innerJoin(users, eq(layeredDesigns.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(layeredDesigns.updatedAt))
      .limit(30);
  } catch (error) {
    console.error('Failed to list layered designs:', error);
    throw new Error('Could not load saved layered designs right now.', { cause: error });
  }
}

export async function createLayeredDesignForUser(params: {
  userId: number;
  title: string;
  prompt: string;
  svgXml: string;
  modelUsed: string;
}) {
  try {
    const inserted = await db
      .insert(layeredDesigns)
      .values({
        userId: params.userId,
        title: params.title,
        prompt: params.prompt,
        svgXml: params.svgXml,
        modelUsed: params.modelUsed,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Failed to save layered design:', error);
    throw new Error('Could not save layered design right now.', { cause: error });
  }
}

export async function updateLayeredDesignForUid(params: {
  designId: number;
  uid: string;
  title: string;
  svgXml: string;
}) {
  try {
    const ownerRows = await db
      .select({ id: layeredDesigns.id })
      .from(layeredDesigns)
      .innerJoin(users, eq(layeredDesigns.userId, users.id))
      .where(and(eq(layeredDesigns.id, params.designId), eq(users.uid, params.uid)));

    if (ownerRows.length === 0) return null;

    const updated = await db
      .update(layeredDesigns)
      .set({
        title: params.title,
        svgXml: params.svgXml,
        updatedAt: new Date(),
      })
      .where(eq(layeredDesigns.id, params.designId))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Failed to update layered design:', error);
    throw new Error('Could not update layered design right now.', { cause: error });
  }
}

export async function deleteLayeredDesignForUid(designId: number, uid: string): Promise<boolean> {
  try {
    const ownerRows = await db
      .select({ id: layeredDesigns.id })
      .from(layeredDesigns)
      .innerJoin(users, eq(layeredDesigns.userId, users.id))
      .where(and(eq(layeredDesigns.id, designId), eq(users.uid, uid)));

    if (ownerRows.length === 0) return false;

    await db.delete(layeredDesigns).where(eq(layeredDesigns.id, designId));
    return true;
  } catch (error) {
    console.error('Failed to delete layered design:', error);
    throw new Error('Could not delete layered design right now.', { cause: error });
  }
}

export async function listVideoAnimationsForUid(uid: string) {
  try {
    return await db
      .select({
        id: videoAnimations.id,
        title: videoAnimations.title,
        prompt: videoAnimations.prompt,
        aspectRatio: videoAnimations.aspectRatio,
        motionPreset: videoAnimations.motionPreset,
        status: videoAnimations.status,
        videoUrl: videoAnimations.videoUrl,
        posterDataUrl: videoAnimations.posterDataUrl,
        createdAt: videoAnimations.createdAt,
      })
      .from(videoAnimations)
      .innerJoin(users, eq(videoAnimations.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(videoAnimations.createdAt))
      .limit(20);
  } catch (error) {
    console.error('Failed to list video animations:', error);
    throw new Error('Could not load saved animations right now.', { cause: error });
  }
}

export async function createVideoAnimationForUser(params: {
  userId: number;
  title: string;
  prompt: string;
  aspectRatio: string;
  motionPreset: string;
  status: string;
  videoUrl: string;
  posterDataUrl?: string;
}) {
  try {
    const inserted = await db
      .insert(videoAnimations)
      .values({
        userId: params.userId,
        title: params.title,
        prompt: params.prompt,
        aspectRatio: params.aspectRatio,
        motionPreset: params.motionPreset,
        status: params.status,
        videoUrl: params.videoUrl,
        posterDataUrl: params.posterDataUrl ?? '',
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Failed to create video animation record:', error);
    throw new Error('Could not save video animation right now.', { cause: error });
  }
}

export async function deleteVideoAnimationForUid(videoId: number, uid: string): Promise<boolean> {
  try {
    const ownerRows = await db
      .select({ id: videoAnimations.id })
      .from(videoAnimations)
      .innerJoin(users, eq(videoAnimations.userId, users.id))
      .where(and(eq(videoAnimations.id, videoId), eq(users.uid, uid)));

    if (ownerRows.length === 0) return false;

    await db.delete(videoAnimations).where(eq(videoAnimations.id, videoId));
    return true;
  } catch (error) {
    console.error('Failed to delete video animation record:', error);
    throw new Error('Could not delete video animation right now.', { cause: error });
  }
}

export async function listGameScoresForUid(uid: string) {
  try {
    const personal = await db
      .select({
        id: gameScores.id,
        playerName: gameScores.playerName,
        score: gameScores.score,
        starsCollected: gameScores.starsCollected,
        waveReached: gameScores.waveReached,
        durationSeconds: gameScores.durationSeconds,
        outcome: gameScores.outcome,
        createdAt: gameScores.createdAt,
      })
      .from(gameScores)
      .innerJoin(users, eq(gameScores.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(gameScores.score), desc(gameScores.createdAt))
      .limit(15);

    return personal;
  } catch (error) {
    console.error('Failed to load game scores:', error);
    throw new Error('Could not load saved game scores right now.', { cause: error });
  }
}

export async function recordGameScoreForUser(params: {
  userId: number;
  playerName: string;
  score: number;
  starsCollected: number;
  waveReached: number;
  durationSeconds: number;
  outcome: 'victory' | 'gameover';
}) {
  try {
    const inserted = await db
      .insert(gameScores)
      .values({
        userId: params.userId,
        playerName: params.playerName,
        score: params.score,
        starsCollected: params.starsCollected,
        waveReached: params.waveReached,
        durationSeconds: params.durationSeconds,
        outcome: params.outcome,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Failed to record game score:', error);
    throw new Error('Could not save your game score right now.', { cause: error });
  }
}
