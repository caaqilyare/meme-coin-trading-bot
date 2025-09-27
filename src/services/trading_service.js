const TradingDatabase = require('../database/trading_db');
const SolanaSubgraphAPI = require('./solana_subgraph');

class TradingService {
  constructor() {
    this.db = new TradingDatabase();
    this.subgraphAPI = new SolanaSubgraphAPI();
  }

  async buyToken(userId, tokenAddress, amount, currentPrice) {
    try {
      // Get user data
      const user = await this.db.getUser(userId);
      
      // Calculate costs - Fixed point cost system
      const totalValue = amount * currentPrice;
      const coinsCost = Math.ceil(totalValue * 1000); // 1000 CAAQIL coins per $1 value
      const fees = totalValue * 0.02; // 2% trading fee
      const totalCost = coinsCost + (fees * 1000); // Convert fees to coins

      // Check rank restrictions
      const tradeCheck = await this.db.canUserTrade(userId, totalCost);
      if (!tradeCheck.canTrade) {
        return {
          success: false,
          error: `❌ Trade restricted: ${tradeCheck.reason}\n\n💡 Upgrade your rank to trade more! Use /ranks to see requirements.`
        };
      }

      // Check if user has enough CAAQIL coins
      if (user.coins < totalCost) {
        return {
          success: false,
          error: `Insufficient CAAQIL coins! You need ${totalCost.toFixed(2)} coins but have ${user.coins.toFixed(2)}.`
        };
      }

      // SUBTRACT POINTS FIRST (as requested)
      const newCoins = user.coins - totalCost;

      // Get token data
      const tokenData = await this.subgraphAPI.getTokenData(tokenAddress);
      if (!tokenData) {
        return {
          success: false,
          error: 'Unable to fetch token data. Please try again.'
        };
      }

      // Get market cap for P&L tracking
      const marketCap = tokenData.pools && tokenData.pools[0] ? tokenData.pools[0].marketCap.usd : 0;

      // Execute trade
      const trade = await this.db.addTrade({
        userId,
        tokenAddress,
        tokenName: tokenData.token.name,
        tokenSymbol: tokenData.token.symbol,
        action: 'BUY',
        amount,
        price: currentPrice,
        totalValue,
        coinsSpent: totalCost,
        coinsEarned: 0,
        pnl: 0,
        fees,
        marketCapAtBuy: marketCap
      });

      // Update portfolio
      await this.db.updatePortfolio(userId, tokenAddress, {
        tokenName: tokenData.token.name,
        tokenSymbol: tokenData.token.symbol
      }, 'BUY', amount, currentPrice, marketCap);

      // Update user coins and stats (points already subtracted above)
      const newTotalTrades = user.totalTrades + 1;
      const newTotalVolume = user.totalVolume + totalValue;
      const newLevel = Math.floor(newCoins / 10000) + 1; // 10,000 coins per level

      await this.db.updateUser(userId, {
        coins: newCoins,
        totalTrades: newTotalTrades,
        totalVolume: newTotalVolume,
        level: newLevel,
        rank: this.db.getRankTitle(newCoins)
      });

      // Update leaderboard
      await this.db.updateLeaderboard();

      // Format market cap for display
      const marketCapFormatted = marketCap > 0 ? 
        (marketCap >= 1000000 ? `$${(marketCap / 1000000).toFixed(2)}M` : 
         marketCap >= 1000 ? `$${(marketCap / 1000).toFixed(2)}K` : 
         `$${marketCap.toFixed(2)}`) : 'N/A';

      return {
        success: true,
        trade,
        newCoins,
        newLevel,
        message: `✅ Successfully bought ${amount} ${tokenData.token.symbol}!\n💰 Points spent: ${totalCost.toFixed(2)} CAAQIL coins\n📊 Market Cap at buy: ${marketCapFormatted}\n🪙 New balance: ${newCoins.toFixed(2)} coins\n\n💡 Remember: Points are subtracted first when buying, and you'll earn bonus points based on your P&L when selling!`
      };

    } catch (error) {
      console.error('Error buying token:', error);
      return {
        success: false,
        error: 'An error occurred while processing your trade. Please try again.'
      };
    }
  }

  async sellToken(userId, tokenAddress, amount, currentPrice, sellPercentage = null) {
    try {
      // Calculate trade value for rank check
      const tradeValue = amount * currentPrice;
      const coinsValue = Math.floor(tradeValue * 1000); // Convert to coins for rank check
      
      // Check rank restrictions
      const tradeCheck = await this.db.canUserTrade(userId, coinsValue);
      if (!tradeCheck.canTrade) {
        return {
          success: false,
          error: `❌ Trade restricted: ${tradeCheck.reason}\n\n💡 Upgrade your rank to trade more! Use /ranks to see requirements.`
        };
      }
      
      // Get user portfolio
      const portfolio = await this.db.getUserPortfolio(userId);
      const position = portfolio[tokenAddress];

      if (!position || position.totalAmount < amount) {
        return {
          success: false,
          error: `Insufficient tokens! You have ${position?.totalAmount || 0} tokens but trying to sell ${amount}.`
        };
      }

      // Get token data
      const tokenData = await this.subgraphAPI.getTokenData(tokenAddress);
      if (!tokenData) {
        return {
          success: false,
          error: 'Unable to fetch token data. Please try again.'
        };
      }

      // Get current market cap for P&L calculation
      const currentMarketCap = tokenData.pools && tokenData.pools[0] ? tokenData.pools[0].marketCap.usd : 0;
      const marketCapAtBuy = position.marketCapAtBuy || 0;

      // Calculate values
      const totalValue = amount * currentPrice;
      const fees = totalValue * 0.02; // 2% trading fee
      const netValue = totalValue - fees;
      
      // Calculate P&L based on price vs average cost for the sold portion
      let pnl = 0;
      let pnlPercentage = 0;
      let investedAmount = 0;
      const costBasis = amount * position.averagePrice;
      investedAmount = costBasis;
      pnl = (amount * currentPrice) - costBasis; // realized P&L on the sold portion
      pnlPercentage = costBasis > 0 ? (pnl / costBasis) * 100 : 0;

      // Calculate P&L-based point rewards
      let totalCoinsEarned = 0;
      let motivationalMessage = '';
      
      if (pnl > 0) {
        // Profit: Calculate total coins based on P&L multiplier
        const multiplier = 1 + (pnlPercentage / 100); // 1.201x for 20.1% gain, 2x for 100% gain, etc.
        const baseCoinsEarned = Math.floor(investedAmount * 1000); // Base coins from original investment
        totalCoinsEarned = Math.floor(baseCoinsEarned * multiplier);
        
        // Congratulatory messages based on performance
        if (multiplier >= 2) {
          motivationalMessage = `🎉 AMAZING! You made ${pnlPercentage.toFixed(1)}% profit! Keep up the great work! 🚀`;
        } else if (multiplier >= 1.5) {
          motivationalMessage = `🔥 EXCELLENT! ${pnlPercentage.toFixed(1)}% profit! You're on fire! 💪`;
        } else if (multiplier >= 1.2) {
          motivationalMessage = `⭐ GREAT JOB! ${pnlPercentage.toFixed(1)}% profit! Well done! 👏`;
        } else {
          motivationalMessage = `✅ NICE! ${pnlPercentage.toFixed(1)}% profit! Every win counts! 💰`;
        }
      } else {
        // Loss: Calculate total coins based on actual loss percentage
        const lossMultiplier = Math.max(0.1, 1 + (pnlPercentage / 100)); // Minimum 10% of original value
        const baseCoinsEarned = Math.floor(investedAmount * 1000); // Base coins from original investment
        totalCoinsEarned = Math.floor(baseCoinsEarned * lossMultiplier);
        
        const lossPercentage = Math.abs(pnlPercentage);
        if (lossPercentage >= 50) {
          motivationalMessage = `💪 Don't give up! You lost ${lossPercentage.toFixed(1)}% but every trader faces losses. Learn and come back stronger! 🚀`;
        } else if (lossPercentage >= 25) {
          motivationalMessage = `💎 Stay strong! ${lossPercentage.toFixed(1)}% loss is tough, but you can do it! Keep learning! 📈`;
        } else {
          motivationalMessage = `🎯 You can do it! ${lossPercentage.toFixed(1)}% loss is just a small setback. Don't give up! 💪`;
        }
      }

      // Execute trade
      const trade = await this.db.addTrade({
        userId,
        tokenAddress,
        tokenName: tokenData.token.name,
        tokenSymbol: tokenData.token.symbol,
        action: 'SELL',
        amount,
        price: currentPrice,
        totalValue,
        coinsSpent: 0,
        coinsEarned: totalCoinsEarned, // Total coins earned (includes P&L multiplier)
        pnl,
        fees,
        sellPercentage, // Store sell percentage for display
        marketCapAtSell: currentMarketCap
      });

      // Update portfolio
      await this.db.updatePortfolio(userId, tokenAddress, {
        tokenName: tokenData.token.name,
        tokenSymbol: tokenData.token.symbol
      }, 'SELL', amount, currentPrice);

      // Update user coins and stats
      const user = await this.db.getUser(userId);
      const newCoins = user.coins + totalCoinsEarned; // Add total coins earned (includes P&L multiplier)
      const newTotalTrades = user.totalTrades + 1;
      const newTotalVolume = user.totalVolume + totalValue;
      const newTotalProfit = user.totalProfit + pnl;
      const newLevel = Math.floor(newCoins / 10000) + 1; // 10,000 coins per level

      await this.db.updateUser(userId, {
        coins: newCoins,
        totalTrades: newTotalTrades,
        totalVolume: newTotalVolume,
        totalProfit: newTotalProfit,
        level: newLevel,
        rank: this.db.getRankTitle(newCoins)
      });

      // Update leaderboard
      await this.db.updateLeaderboard();

      // Calculate remaining tokens
      const remainingTokens = position.totalAmount - amount;
      const remainingPercentage = ((remainingTokens / position.totalAmount) * 100).toFixed(1);
      
      // Format market caps for display
      const formatMarketCap = (mc) => {
        if (mc <= 0) return 'N/A';
        return mc >= 1000000 ? `$${(mc / 1000000).toFixed(2)}M` : 
               mc >= 1000 ? `$${(mc / 1000).toFixed(2)}K` : 
               `$${mc.toFixed(2)}`;
      };
      
      const marketCapAtBuyFormatted = formatMarketCap(marketCapAtBuy);
      const currentMarketCapFormatted = formatMarketCap(currentMarketCap);

      // Create detailed success message
      let successMessage = `✅ Successfully sold ${amount.toFixed(2)} ${tokenData.token.symbol}!\n`;
      
      // Add percentage info if it's a percentage-based sell
      if (sellPercentage) {
        successMessage += `📊 Sold: ${sellPercentage}% of your holdings\n`;
        successMessage += `🪙 Remaining: ${remainingTokens.toFixed(2)} tokens (${remainingPercentage}%)\n`;
      } else {
        successMessage += `🪙 Remaining: ${remainingTokens.toFixed(2)} tokens\n`;
      }
      
      // Add market cap information
      successMessage += `📊 Market Cap at buy: ${marketCapAtBuyFormatted}\n`;
      successMessage += `📊 Current Market Cap: ${currentMarketCapFormatted}\n`;
      
      const baseCoinsEarned = Math.floor(investedAmount * 1000);
      successMessage += `💰 Base coins earned: ${baseCoinsEarned.toFixed(2)}\n`;
      if (totalCoinsEarned > baseCoinsEarned) {
        const bonusCoins = totalCoinsEarned - baseCoinsEarned;
        successMessage += `🎯 P&L bonus: +${bonusCoins.toFixed(2)} coins\n`;
      } else if (totalCoinsEarned < baseCoinsEarned) {
        const lossCoins = baseCoinsEarned - totalCoinsEarned;
        successMessage += `📉 P&L loss: -${lossCoins.toFixed(2)} coins\n`;
      }
      successMessage += `📈 Total P&L: $${pnl.toFixed(2)} (${pnlPercentage.toFixed(1)}%)\n`;
      successMessage += `🪙 New balance: ${newCoins.toFixed(2)} coins\n\n`;
      successMessage += motivationalMessage;

      return {
        success: true,
        trade,
        newCoins,
        newLevel,
        pnl,
        pnlPercentage,
        totalCoinsEarned,
        motivationalMessage,
        message: successMessage
      };

    } catch (error) {
      console.error('Error selling token:', error);
      return {
        success: false,
        error: 'An error occurred while processing your trade. Please try again.'
      };
    }
  }

  async getPortfolio(userId) {
    try {
      const portfolio = await this.db.getUserPortfolio(userId);
      const user = await this.db.getUser(userId);
      
      // Calculate total portfolio value
      let totalValue = 0;
      let totalInvested = 0;
      let totalPnl = 0;

      for (const [tokenAddress, position] of Object.entries(portfolio)) {
        // Get current price and market cap
        const tokenData = await this.subgraphAPI.getTokenData(tokenAddress);
        if (tokenData && tokenData.pools && tokenData.pools[0]) {
          const currentPrice = tokenData.pools[0].price.usd;
          const currentMarketCap = tokenData.pools[0].marketCap.usd;
          const marketCapAtBuy = position.marketCapAtBuy || 0;
          
          position.currentPrice = currentPrice;
          position.currentValue = position.totalAmount * currentPrice;
          
          // Calculate P&L based on market cap changes
          if (marketCapAtBuy > 0 && currentMarketCap > 0) {
            const marketCapChange = (currentMarketCap - marketCapAtBuy) / marketCapAtBuy;
            position.pnl = position.totalInvested * marketCapChange;
            position.pnlPercentage = marketCapChange * 100;
          } else {
            // Fallback to price-based calculation
            position.pnl = position.currentValue - position.totalInvested;
            position.pnlPercentage = position.totalInvested > 0 ? 
              (position.pnl / position.totalInvested) * 100 : 0;
          }
          
          // Update the portfolio data with current values
          await this.db.updatePortfolioCurrentValues(userId, tokenAddress, {
            currentPrice,
            currentValue: position.currentValue,
            pnl: position.pnl,
            pnlPercentage: position.pnlPercentage
          });
        }

        totalValue += position.currentValue || 0;
        totalInvested += position.totalInvested;
        totalPnl += position.pnl || 0;
      }

      return {
        positions: portfolio,
        summary: {
          totalValue,
          totalInvested,
          totalPnl,
          totalPnlPercentage: totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0,
          user
        }
      };

    } catch (error) {
      console.error('Error getting portfolio:', error);
      return null;
    }
  }

  async getTradeHistory(userId, limit = 20) {
    try {
      const trades = await this.db.getUserTrades(userId, limit);
      return trades;
    } catch (error) {
      console.error('Error getting trade history:', error);
      return [];
    }
  }

  async getLeaderboard(limit = 10) {
    try {
      return await this.db.getLeaderboard(limit);
    } catch (error) {
      console.error('Error getting leaderboard:', error);
      return [];
    }
  }

  async getUserStats(userId) {
    try {
      const user = await this.db.getUser(userId);
      const trades = await this.db.getUserTrades(userId);
      const portfolio = await this.db.getUserPortfolio(userId);

      // Calculate additional stats
      const totalTrades = trades.length;
      const buyTrades = trades.filter(t => t.action === 'BUY').length;
      const sellTrades = trades.filter(t => t.action === 'SELL').length;
      const totalVolume = trades.reduce((sum, trade) => sum + trade.totalValue, 0);
      const totalPnl = trades.reduce((sum, trade) => sum + trade.pnl, 0);
      const winRate = sellTrades > 0 ? (trades.filter(t => t.action === 'SELL' && t.pnl > 0).length / sellTrades) * 100 : 0;

      return {
        user,
        stats: {
          totalTrades,
          buyTrades,
          sellTrades,
          totalVolume,
          totalPnl,
          winRate,
          portfolioValue: Object.keys(portfolio).length,
          level: user.level,
          rank: user.rank
        }
      };

    } catch (error) {
      console.error('Error getting user stats:', error);
      return null;
    }
  }

  async getMarketData(tokenAddress) {
    try {
      const tokenData = await this.subgraphAPI.getTokenData(tokenAddress);
      if (tokenData) {
        await this.db.saveTokenInfo(tokenAddress, tokenData);
      }
      return tokenData;
    } catch (error) {
      console.error('Error getting market data:', error);
      return null;
    }
  }
}

module.exports = TradingService;
