export interface UserStats {
  matchesPlayed: number;
  matchesWon: number;
  roundsPlayed: number;
  roundsWon: number;
  totalPoints: number;
}

export interface UserRecord {
  id: string;
  username: string;
  passwordHash: string;
  createdAt: string;
  stats: UserStats;
}

/** Shape sent to the client — no password hash. */
export interface PublicUser {
  id: string;
  username: string;
  createdAt: string;
  stats: UserStats;
}
