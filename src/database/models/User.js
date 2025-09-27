class User {
  constructor(data = {}) {
    this.id = data.id || null;
    this.username = data.username || null;
    this.firstName = data.firstName || null;
    this.lastName = data.lastName || null;
    this.points = data.points || 0;
    this.rank = data.rank || 'Newcomer';
    this.totalTrades = data.totalTrades || 0;
    this.totalWins = data.totalWins || 0;
    this.totalLosses = data.totalLosses || 0;
    this.totalPnL = data.totalPnL || 0;
    this.createdAt = data.createdAt || new Date().toISOString();
    this.lastActive = data.lastActive || new Date().toISOString();
    this.isBanned = data.isBanned || false;
    this.isAdmin = data.isAdmin || false;
  }

  toJSON() {
    return {
      id: this.id,
      username: this.username,
      firstName: this.firstName,
      lastName: this.lastName,
      points: this.points,
      rank: this.rank,
      totalTrades: this.totalTrades,
      totalWins: this.totalWins,
      totalLosses: this.totalLosses,
      totalPnL: this.totalPnL,
      createdAt: this.createdAt,
      lastActive: this.lastActive,
      isBanned: this.isBanned,
      isAdmin: this.isAdmin
    };
  }

  updateLastActive() {
    this.lastActive = new Date().toISOString();
  }

  addPoints(amount) {
    this.points += amount;
    this.updateLastActive();
  }

  removePoints(amount) {
    this.points = Math.max(0, this.points - amount);
    this.updateLastActive();
  }

  addTrade(isWin, pnl) {
    this.totalTrades++;
    if (isWin) {
      this.totalWins++;
    } else {
      this.totalLosses++;
    }
    this.totalPnL += pnl;
    this.updateLastActive();
  }

  getWinRate() {
    if (this.totalTrades === 0) return 0;
    return (this.totalWins / this.totalTrades) * 100;
  }

  getRank() {
    const ranks = [
      { name: 'Newcomer', minPoints: 0, maxPoints: 99 },
      { name: 'Trader', minPoints: 100, maxPoints: 499 },
      { name: 'Investor', minPoints: 500, maxPoints: 999 },
      { name: 'Expert', minPoints: 1000, maxPoints: 2499 },
      { name: 'Master', minPoints: 2500, maxPoints: 4999 },
      { name: 'Legend', minPoints: 5000, maxPoints: 9999 },
      { name: 'Mythic', minPoints: 10000, maxPoints: Infinity }
    ];

    for (const rank of ranks) {
      if (this.points >= rank.minPoints && this.points <= rank.maxPoints) {
        return rank.name;
      }
    }
    return 'Newcomer';
  }

  getNextRank() {
    const ranks = [
      { name: 'Newcomer', minPoints: 0, maxPoints: 99 },
      { name: 'Trader', minPoints: 100, maxPoints: 499 },
      { name: 'Investor', minPoints: 500, maxPoints: 999 },
      { name: 'Expert', minPoints: 1000, maxPoints: 2499 },
      { name: 'Master', minPoints: 2500, maxPoints: 4999 },
      { name: 'Legend', minPoints: 5000, maxPoints: 9999 },
      { name: 'Mythic', minPoints: 10000, maxPoints: Infinity }
    ];

    const currentRankIndex = ranks.findIndex(rank => rank.name === this.rank);
    if (currentRankIndex < ranks.length - 1) {
      return ranks[currentRankIndex + 1];
    }
    return null;
  }

  getProgressToNextRank() {
    const nextRank = this.getNextRank();
    if (!nextRank) return 100;

    const currentRank = ranks.find(rank => rank.name === this.rank);
    const progress = ((this.points - currentRank.minPoints) / (nextRank.minPoints - currentRank.minPoints)) * 100;
    return Math.min(100, Math.max(0, progress));
  }
}

module.exports = User;
