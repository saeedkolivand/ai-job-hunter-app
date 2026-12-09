/**
 * A result the user supplied for one role (a company and job title), usually a
 * metric. Keyed by role, never by résumé: any résumé holding that role gets it.
 * Never written into a résumé's text.
 */
export interface AchievementFact {
  id: string;
  company: string;
  /** May be empty. */
  title: string;
  text: string;
  createdAt: number;
  updatedAt: number;
}

/**
 * Create or update one fact. The Rust store trims every field, strips control
 * characters, and enforces the caps (company and title at most 120 characters,
 * text at most 300; company (at least 2 characters) and text required; at most 200 facts in total).
 */
export interface AchievementFactSaveRequest {
  /** Absent → insert a new fact; present → overwrite that fact (an unknown id is an error). */
  id?: string;
  company: string;
  title: string;
  text: string;
}

export interface AchievementFactsContract {
  /** All achievement facts, sorted by company, then title, then creation time. */
  list(): Promise<AchievementFact[]>;
  /** Create or update a fact, resolving to the stored record. Rejects a field over its cap, an empty company or text, an unknown `id`, or a new fact past the 200-fact limit. */
  save(req: AchievementFactSaveRequest): Promise<AchievementFact>;
  /** Permanently delete one achievement fact by id. */
  remove(id: string): Promise<void>;
}

export const ACHIEVEMENT_FACTS_CHANNELS = {
  list: 'achievementFacts:list',
  save: 'achievementFacts:save',
  remove: 'achievementFacts:remove',
} as const;
