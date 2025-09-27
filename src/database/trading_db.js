const fs = require('fs-extra');
const path = require('path');

class TradingDatabase {
  constructor() {
    this.dataDir = './data';
    this.files = {
      users: path.join(this.dataDir, 'users.json'),
      trades: path.join(this.dataDir, 'trades.json'),
      portfolio: path.join(this.dataDir, 'portfolio.json'),
      leaderboard: path.join(this.dataDir, 'leaderboard.json'),
      tokens: path.join(this.dataDir, 'tokens.json')
    };
    this.init();
  }

  async init() {
    // Ensure data directory exists
    await fs.ensureDir(this.dataDir);
    
    // Initialize files if they don't exist
    for (const [key, filePath] of Object.entries(this.files)) {
      if (!await fs.pathExists(filePath)) {
        await fs.writeJson(filePath, {});
      }
    }
  }

  async getUser(userId) {
    const users = await fs.readJson(this.files.users);
    if (!users[userId]) {
      users[userId] = {
        id: userId,
        username: `User${userId}`,
        coins: userId === 7735732293 ? 100000 : 100, // Admin starts with 100k coins, new users with 100
        rank: 'Bronze',
        level: 1,
        totalTrades: 0,
        totalProfit: 0,
        totalVolume: 0,
        joinDate: new Date().toISOString(),
        achievements: [],
        preferences: {
          notifications: true,
          riskLevel: 'medium'
        }
      };
      await this.saveUsers(users);
    } else {
      // Migrate existing users to coins system
      if (users[userId].points !== undefined && users[userId].coins === undefined) {
        users[userId].coins = users[userId].points || 0;
        users[userId].level = Math.floor((users[userId].coins || 0) / 10000) + 1;
        users[userId].rank = this.getRankTitle(users[userId].coins || 0);
        delete users[userId].points; // Remove old points field
        await this.saveUsers(users);
      }
      
      // Ensure all required fields exist and are correct
      if (users[userId].coins === undefined || users[userId].rank === 'Bronze' && users[userId].coins >= 100000) {
        users[userId].coins = userId === 7735732293 ? 100000 : (users[userId].coins || 0);
        users[userId].level = Math.floor((users[userId].coins || 0) / 10000) + 1;
        users[userId].rank = this.getRankTitle(users[userId].coins || 0);
        await this.saveUsers(users);
      }
      
      // Give 100 coins to existing users who have 0 coins and no trades (fresh users)
      if (users[userId].coins === 0 && users[userId].totalTrades === 0 && userId !== 7735732293) {
        users[userId].coins = 100;
        users[userId].level = Math.floor(users[userId].coins / 10000) + 1;
        users[userId].rank = this.getRankTitle(users[userId].coins);
        await this.saveUsers(users);
      }
    }
    return users[userId];
  }

  async updateUser(userId, updates) {
    const users = await fs.readJson(this.files.users);
    if (users[userId]) {
      users[userId] = { ...users[userId], ...updates };
      await this.saveUsers(users);
    }
  }

  async saveUsers(users) {
    await fs.writeJson(this.files.users, users, { spaces: 2 });
  }

  async addTrade(trade) {
    const trades = await fs.readJson(this.files.trades);
    const tradeId = `trade_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const newTrade = {
      id: tradeId,
      userId: trade.userId,
      tokenAddress: trade.tokenAddress,
      tokenName: trade.tokenName,
      tokenSymbol: trade.tokenSymbol,
      action: trade.action, // 'BUY' or 'SELL'
      amount: trade.amount,
      price: trade.price,
      totalValue: trade.totalValue,
      coinsSpent: trade.coinsSpent,
      coinsEarned: trade.coinsEarned || 0,
      timestamp: new Date().toISOString(),
      status: 'completed',
      pnl: trade.pnl || 0,
      fees: trade.fees || 0,
      sellPercentage: trade.sellPercentage || null, // Store sell percentage for display
      marketCapAtBuy: trade.marketCapAtBuy || null, // Store market cap at buy
      marketCapAtSell: trade.marketCapAtSell || null // Store market cap at sell
    };

    trades[tradeId] = newTrade;
    await fs.writeJson(this.files.trades, trades, { spaces: 2 });
    return newTrade;
  }

  async getUserTrades(userId, limit = 50) {
    const trades = await fs.readJson(this.files.trades);
    return Object.values(trades)
      .filter(trade => trade.userId === userId)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, limit);
  }

  async getUserPortfolio(userId) {
    const portfolio = await fs.readJson(this.files.portfolio);
    return portfolio[userId] || {};
  }

  async updatePortfolioCurrentValues(userId, tokenAddress, currentValues) {
    const portfolio = await fs.readJson(this.files.portfolio);
    
    if (portfolio[userId] && portfolio[userId][tokenAddress]) {
      const position = portfolio[userId][tokenAddress];
      position.currentPrice = currentValues.currentPrice;
      position.currentValue = currentValues.currentValue;
      position.pnl = currentValues.pnl;
      position.pnlPercentage = currentValues.pnlPercentage;
      
      await fs.writeJson(this.files.portfolio, portfolio, { spaces: 2 });
    }
  }

  async updatePortfolio(userId, tokenAddress, tokenData, action, amount, price, marketCap = 0) {
    const portfolio = await fs.readJson(this.files.portfolio);
    
    if (!portfolio[userId]) {
      portfolio[userId] = {};
    }

    if (!portfolio[userId][tokenAddress]) {
      portfolio[userId][tokenAddress] = {
        tokenName: tokenData.tokenName,
        tokenSymbol: tokenData.tokenSymbol,
        totalAmount: 0,
        averagePrice: 0,
        totalInvested: 0,
        currentValue: 0,
        pnl: 0,
        pnlPercentage: 0,
        marketCapAtBuy: 0,
        firstBought: new Date().toISOString(),
        lastTraded: new Date().toISOString()
      };
    }

    const position = portfolio[userId][tokenAddress];
    const tradeValue = amount * price;

    if (action === 'BUY') {
      const newTotalAmount = position.totalAmount + amount;
      const newTotalInvested = position.totalInvested + tradeValue;
      
      position.totalAmount = newTotalAmount;
      position.totalInvested = newTotalInvested;
      position.averagePrice = newTotalInvested / newTotalAmount;
      position.currentValue = newTotalAmount * price;
      position.pnl = position.currentValue - position.totalInvested;
      position.pnlPercentage = (position.pnl / position.totalInvested) * 100;
      
      // Store market cap at buy for P&L calculation
      if (marketCap > 0) {
        position.marketCapAtBuy = marketCap;
      }
    } else if (action === 'SELL') {
      // Reduce holdings
      const previousTotalAmount = position.totalAmount;
      const previousAveragePrice = position.averagePrice;
      const costBasisOfSold = amount * previousAveragePrice; // remove cost, not sale proceeds

      position.totalAmount = Math.max(0, previousTotalAmount - amount);
      position.totalInvested = Math.max(0, position.totalInvested - costBasisOfSold);

      if (position.totalAmount > 0) {
        position.averagePrice = position.totalInvested / position.totalAmount;
      } else {
        position.averagePrice = 0;
      }

      position.currentValue = position.totalAmount * price;
      position.pnl = position.currentValue - position.totalInvested;
      position.pnlPercentage = position.totalInvested > 0 ? (position.pnl / position.totalInvested) * 100 : 0;
    }

    position.lastTraded = new Date().toISOString();
    portfolio[userId][tokenAddress] = position;

    // Remove empty positions
    if (position.totalAmount === 0) {
      delete portfolio[userId][tokenAddress];
    }

    await fs.writeJson(this.files.portfolio, portfolio, { spaces: 2 });
    return position;
  }

  async getLeaderboard(limit = 10) {
    const users = await fs.readJson(this.files.users);
    return Object.values(users)
      .sort((a, b) => b.points - a.points)
      .slice(0, limit);
  }

  async updateLeaderboard() {
    const users = await fs.readJson(this.files.users);
    const leaderboard = Object.values(users)
      .sort((a, b) => b.coins - a.coins)
      .map((user, index) => ({
        ...user,
        rank: index + 1,
        rankTitle: this.getRankTitle(user.coins)
      }));

    await fs.writeJson(this.files.leaderboard, leaderboard, { spaces: 2 });
    return leaderboard;
  }

  getRankTitle(coins) {
    if (coins >= 100000) return 'Diamond'; // 100k+ coins
    if (coins >= 50000) return 'Platinum'; // 50k+ coins
    if (coins >= 25000) return 'Gold'; // 25k+ coins
    if (coins >= 10000) return 'Silver'; // 10k+ coins
    if (coins >= 1000) return 'Bronze'; // 1k+ coins
    return 'Newbie'; // 0-999 coins
  }

  getAllRanks() {
    return [
      {
        name: 'Newbie',
        emoji: '🆕',
        minCoins: 0,
        maxCoins: 999,
        riskPercent: 1,
        description: 'Just starting your trading journey!',
        benefits: ['Basic trading features', '100 starting coins'],
        restrictions: {
          maxTradesPerDay: 5,
          maxTradeAmount: 100,
          canUseAdvancedFeatures: false,
          canAccessPremiumTokens: false,
          canUseBulkTrading: false,
          canAccessAnalytics: false
        },
        features: {
          basicTrading: true,
          portfolioView: true,
          basicStats: true
        }
      },
      {
        name: 'Bronze',
        emoji: '🥉',
        minCoins: 1000,
        maxCoins: 9999,
        riskPercent: 2,
        description: 'You\'re getting the hang of trading!',
        benefits: ['Enhanced trading features', 'Priority support', 'Higher trade limits'],
        restrictions: {
          maxTradesPerDay: 15,
          maxTradeAmount: 500,
          canUseAdvancedFeatures: false,
          canAccessPremiumTokens: false,
          canUseBulkTrading: false,
          canAccessAnalytics: true
        },
        features: {
          basicTrading: true,
          portfolioView: true,
          basicStats: true,
          analytics: true,
          prioritySupport: true
        }
      },
      {
        name: 'Silver',
        emoji: '🥈',
        minCoins: 10000,
        maxCoins: 24999,
        riskPercent: 5,
        description: 'A solid trader with good skills!',
        benefits: ['Advanced analytics', 'Exclusive features', 'Bulk trading'],
        restrictions: {
          maxTradesPerDay: 30,
          maxTradeAmount: 1000,
          canUseAdvancedFeatures: true,
          canAccessPremiumTokens: false,
          canUseBulkTrading: true,
          canAccessAnalytics: true
        },
        features: {
          basicTrading: true,
          portfolioView: true,
          basicStats: true,
          analytics: true,
          prioritySupport: true,
          advancedFeatures: true,
          bulkTrading: true
        }
      },
      {
        name: 'Gold',
        emoji: '🥇',
        minCoins: 25000,
        maxCoins: 49999,
        riskPercent: 10,
        description: 'An experienced trader!',
        benefits: ['Premium features', 'Early access to new tokens', 'Advanced analytics'],
        restrictions: {
          maxTradesPerDay: 50,
          maxTradeAmount: 2500,
          canUseAdvancedFeatures: true,
          canAccessPremiumTokens: true,
          canUseBulkTrading: true,
          canAccessAnalytics: true
        },
        features: {
          basicTrading: true,
          portfolioView: true,
          basicStats: true,
          analytics: true,
          prioritySupport: true,
          advancedFeatures: true,
          bulkTrading: true,
          premiumTokens: true,
          earlyAccess: true
        }
      },
      {
        name: 'Platinum',
        emoji: '💎',
        minCoins: 50000,
        maxCoins: 99999,
        riskPercent: 25,
        description: 'A master trader!',
        benefits: ['VIP features', 'Personal trading advisor', 'Unlimited trades'],
        restrictions: {
          maxTradesPerDay: 100,
          maxTradeAmount: 5000,
          canUseAdvancedFeatures: true,
          canAccessPremiumTokens: true,
          canUseBulkTrading: true,
          canAccessAnalytics: true
        },
        features: {
          basicTrading: true,
          portfolioView: true,
          basicStats: true,
          analytics: true,
          prioritySupport: true,
          advancedFeatures: true,
          bulkTrading: true,
          premiumTokens: true,
          earlyAccess: true,
          vipFeatures: true,
          personalAdvisor: true
        }
      },
      {
        name: 'Diamond',
        emoji: '💠',
        minCoins: 100000,
        maxCoins: Infinity,
        riskPercent: 50,
        description: 'The ultimate trading legend!',
        benefits: ['All features unlocked', 'Legendary status', 'Exclusive rewards', 'No limits'],
        restrictions: {
          maxTradesPerDay: -1, // Unlimited
          maxTradeAmount: -1, // Unlimited
          canUseAdvancedFeatures: true,
          canAccessPremiumTokens: true,
          canUseBulkTrading: true,
          canAccessAnalytics: true
        },
        features: {
          basicTrading: true,
          portfolioView: true,
          basicStats: true,
          analytics: true,
          prioritySupport: true,
          advancedFeatures: true,
          bulkTrading: true,
          premiumTokens: true,
          earlyAccess: true,
          vipFeatures: true,
          personalAdvisor: true,
          legendaryStatus: true,
          exclusiveRewards: true,
          unlimitedTrading: true
        }
      }
    ];
  }

  async getTokenInfo(tokenAddress) {
    const tokens = await fs.readJson(this.files.tokens);
    return tokens[tokenAddress] || null;
  }

  async getUserRankInfo(userId) {
    const user = await this.getUser(userId);
    if (!user) return null;
    
    const rankTitle = this.getRankTitle(user.coins);
    const allRanks = this.getAllRanks();
    return allRanks.find(rank => rank.name === rankTitle);
  }

  async canUserTrade(userId, tradeAmount = 0) {
    const rankInfo = await this.getUserRankInfo(userId);
    if (!rankInfo) return { canTrade: false, reason: 'User not found' };
    
    // Check daily trade limit
    const today = new Date().toDateString();
    const userTradesToday = this.getUserTradesToday(userId, today);
    
    if (rankInfo.restrictions.maxTradesPerDay !== -1 && userTradesToday >= rankInfo.restrictions.maxTradesPerDay) {
      return { 
        canTrade: false, 
        reason: `Daily trade limit reached (${rankInfo.restrictions.maxTradesPerDay} trades)` 
      };
    }
    
    // Check trade amount limit
    if (rankInfo.restrictions.maxTradeAmount !== -1 && tradeAmount > rankInfo.restrictions.maxTradeAmount) {
      return { 
        canTrade: false, 
        reason: `Trade amount exceeds limit (max: ${rankInfo.restrictions.maxTradeAmount} coins)` 
      };
    }
    
    return { canTrade: true };
  }

  getUserTradesToday(userId, date) {
    // This would need to be implemented to count trades for a specific date
    // For now, return 0 as a placeholder
    return 0;
  }

  async canUserAccessFeature(userId, feature) {
    const rankInfo = await this.getUserRankInfo(userId);
    if (!rankInfo) return false;
    
    return rankInfo.features[feature] || false;
  }

  async canUserAccessPremiumTokens(userId) {
    const rankInfo = await this.getUserRankInfo(userId);
    if (!rankInfo) return false;
    
    return rankInfo.restrictions.canAccessPremiumTokens;
  }

  async saveTokenInfo(tokenAddress, tokenData) {
    const tokens = await fs.readJson(this.files.tokens);
    tokens[tokenAddress] = {
      ...tokenData,
      lastUpdated: new Date().toISOString()
    };
    await fs.writeJson(this.files.tokens, tokens, { spaces: 2 });
  }

  async getStats() {
    const users = await fs.readJson(this.files.users);
    const trades = await fs.readJson(this.files.trades);
    
    return {
      totalUsers: Object.keys(users).length,
      totalTrades: Object.keys(trades).length,
      totalVolume: Object.values(trades).reduce((sum, trade) => sum + trade.totalValue, 0),
      activeTraders: Object.keys(users).filter(userId => {
        const userTrades = Object.values(trades).filter(trade => trade.userId === userId);
        return userTrades.length > 0;
      }).length
    };
  }

  async clearAllData() {
    // Wipe all JSON stores by writing empty objects
    // Files: users, trades, portfolio, leaderboard, tokens
    try {
      await fs.writeJson(this.files.users, {}, { spaces: 2 });
      await fs.writeJson(this.files.trades, {}, { spaces: 2 });
      await fs.writeJson(this.files.portfolio, {}, { spaces: 2 });
      await fs.writeJson(this.files.leaderboard, {}, { spaces: 2 });
      await fs.writeJson(this.files.tokens, {}, { spaces: 2 });
      return true;
    } catch (err) {
      console.error('Failed to clear all data:', err);
      return false;
    }
  }
}

module.exports = TradingDatabase;
