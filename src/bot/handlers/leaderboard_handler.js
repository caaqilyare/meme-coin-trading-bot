module.exports = (botInstance) => {
  return async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    
    const leaderboard = await botInstance.tradingService.getLeaderboard(10);
    
    let leaderboardMessage = `🏆 **LEADERBOARD** 🏆\n\n`;
    leaderboardMessage += `📊 **Top Traders by CAAQIL Coins**\n`;
    leaderboardMessage += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
    
    leaderboard.forEach((user, index) => {
      const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '🏅';
      const position = index + 1;
      
      // Get rank emoji
      let rankEmoji = '🆕';
      if (user.rank === 'Bronze') rankEmoji = '🥉';
      else if (user.rank === 'Silver') rankEmoji = '🥈';
      else if (user.rank === 'Gold') rankEmoji = '🥇';
      else if (user.rank === 'Platinum') rankEmoji = '💎';
      else if (user.rank === 'Diamond') rankEmoji = '💠';
      
      leaderboardMessage += `${medal} **#${position}** ${user.username}\n`;
      leaderboardMessage += `   ${rankEmoji} **${user.rank}** | Level ${user.level}\n`;
      leaderboardMessage += `   🪙 **${user.coins.toFixed(2)}** CAAQIL Coins\n`;
      leaderboardMessage += `   📈 **${user.totalTrades}** Trades | **$${(user.totalVolume || 0).toFixed(2)}** Volume\n\n`;
    });
    
    const keyboard = {
      inline_keyboard: [
        [
          { text: '🏅 Ranks', callback_data: 'ranks' },
          { text: '🏠 Main Menu', callback_data: 'main_menu' }
        ]
      ]
    };
    
    botInstance.bot.sendMessage(chatId, leaderboardMessage, { 
      parse_mode: 'Markdown',
      reply_markup: keyboard
    });
  };
};

