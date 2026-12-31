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
  avatarPath: string | null;
  stats: UserStats;
}

export interface PublicUser {
  id: string;
  username: string;
  createdAt: string;
  avatarUrl: string | null;
  stats: UserStats;
}
