import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  role: text('role').notNull().default('parent'),
  displayName: text('display_name').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const layeredDesigns = pgTable('layered_designs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  prompt: text('prompt').notNull(),
  svgXml: text('svg_xml').notNull(),
  modelUsed: text('model_used').notNull().default('gemini-4-hydrogen'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const videoAnimations = pgTable('video_animations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  prompt: text('prompt').notNull(),
  aspectRatio: text('aspect_ratio').notNull().default('16:9'),
  motionPreset: text('motion_preset').notNull().default('omni-flash'),
  status: text('status').notNull().default('completed'),
  videoUrl: text('video_url').notNull(),
  posterDataUrl: text('poster_data_url').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gameScores = pgTable('game_scores', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  playerName: text('player_name').notNull(),
  score: integer('score').notNull(),
  starsCollected: integer('stars_collected').notNull().default(0),
  waveReached: integer('wave_reached').notNull().default(1),
  durationSeconds: integer('duration_seconds').notNull().default(0),
  outcome: text('outcome').notNull().default('gameover'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  layeredDesigns: many(layeredDesigns),
  videoAnimations: many(videoAnimations),
  gameScores: many(gameScores),
}));

export const layeredDesignsRelations = relations(layeredDesigns, ({ one }) => ({
  author: one(users, {
    fields: [layeredDesigns.userId],
    references: [users.id],
  }),
}));

export const videoAnimationsRelations = relations(videoAnimations, ({ one }) => ({
  author: one(users, {
    fields: [videoAnimations.userId],
    references: [users.id],
  }),
}));

export const gameScoresRelations = relations(gameScores, ({ one }) => ({
  player: one(users, {
    fields: [gameScores.userId],
    references: [users.id],
  }),
}));
