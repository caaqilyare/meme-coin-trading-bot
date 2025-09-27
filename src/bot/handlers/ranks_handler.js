module.exports = (botInstance) => {
  return async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    
    const ranks = botInstance.tradingService.db.getAllRanks();
    const user = await botInstance.tradingService.db.getUser(userId);
    const userRank = botInstance.tradingService.db.getRankTitle(user.coins);
    const currentRankInfo = ranks.find(r => r.name === userRank);
    const riskPercent = currentRankInfo && currentRankInfo.riskPercent ? currentRankInfo.riskPercent : 1;
    const maxBuyByRisk = Math.floor((user.coins || 0) * (riskPercent / 100));
    
    let ranksMessage = `🏆 **RANK SYSTEM** 🏆\n\n`;
    ranksMessage += `👤 **Your Current Rank:** ${userRank}\n`;
    ranksMessage += `🪙 **Your Coins:** ${user.coins.toFixed(2)}\n`;
    ranksMessage += `⚠️ **Risk % (Rank):** ${riskPercent}%\n`;
    ranksMessage += `💸 **Max Buy (Risk-limited):** ${maxBuyByRisk.toLocaleString()} coins This time\n\n`;
    ranksMessage += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
    
    ranks.forEach((rank, index) => {
      const isCurrentRank = rank.name === userRank;
      const isNextRank = index > 0 && ranks[index - 1].name === userRank;
      
      let rankDisplay = `${rank.emoji} **${rank.name}**`;
      if (isCurrentRank) {
        rankDisplay += ` ⭐ (CURRENT)`;
      } else if (isNextRank) {
        rankDisplay += ` 🎯 (NEXT)`;
      }
      
      const rankRisk = rank.riskPercent ?? (rank.name === 'Diamond' ? 50 : rank.name === 'Platinum' ? 35 : rank.name === 'Gold' ? 20 : rank.name === 'Silver' ? 10 : rank.name === 'Bronze' ? 5 : 1);
      const rankMaxBuy = Math.floor((user.coins || 0) * (rankRisk / 100));

      ranksMessage += `${rankDisplay}\n`;
      ranksMessage += `   📊 **Requirement:** ${rank.minCoins.toLocaleString()}+ coins\n`;
      ranksMessage += `   ⚠️ **Risk %:** ${rankRisk}%\n`;
      ranksMessage += `   💸 **Max Buy Now:** ${rankMaxBuy.toLocaleString()} coins This time\n`;
      ranksMessage += `   📝 **Description:** ${rank.description}\n`;
      ranksMessage += `   🎁 **Benefits:**\n`;
      
      rank.benefits.forEach(benefit => {
        ranksMessage += `      • ${benefit}\n`;
      });
      
      // Show progress to next rank
      if (isCurrentRank && index < ranks.length - 1) {
        const nextRank = ranks[index + 1];
        const progress = Math.min(100, ((user.coins - rank.minCoins) / (nextRank.minCoins - rank.minCoins)) * 100);
        ranksMessage += `   📈 **Progress to ${nextRank.name}:** ${progress.toFixed(1)}%\n`;
        ranksMessage += `   🎯 **Coins needed:** ${(nextRank.minCoins - user.coins).toLocaleString()}\n`;
      }
      
      ranksMessage += `\n`;
    });
    
    ranksMessage += `💡 **How to Rank Up:**\n`;
    ranksMessage += `• Trade tokens and earn CAAQIL coins\n`;
    ranksMessage += `• Make profitable trades for bonus coins\n`;
    ranksMessage += `• Complete more trades to increase your level\n`;
    ranksMessage += `• Higher ranks unlock exclusive features!\n\n`;
    ranksMessage += `🚀 **Start trading now to climb the ranks!**`;
    
    const keyboard = {
      inline_keyboard: [
        [
          { text: '🏠 Main Menu', callback_data: 'main_menu' },
          { text: '📊 Portfolio', callback_data: 'portfolio' }
        ],
        [
          { text: '🏆 Leaderboard', callback_data: 'leaderboard' },
          { text: '📈 Start Trading', callback_data: 'start_trading' }
        ]
      ]
    };
    
    botInstance.bot.sendMessage(chatId, ranksMessage, { 
      parse_mode: 'Markdown',
      reply_markup: keyboard
    });
  };
};
