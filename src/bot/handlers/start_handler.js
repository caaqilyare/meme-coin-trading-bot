module.exports = (botInstance) => {
  return async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    
    console.log(`User ${userId} started the bot`);
    
    const user = await botInstance.tradingService.db.getUser(userId);
    console.log('User data loaded:', JSON.stringify(user, null, 2));
    
    const message = `🚀 Welcome to Meme Coin Trading Bot!\n\n` +
      `👤 **Your Profile**\n` +
      `• Level: ${user.level}\n` +
      `• Rank: ${user.rank}\n` +
      `• CAAQIL Coins: ${user.coins.toFixed(2)}\n` +
      `• Trades: ${user.totalTrades}\n\n` +
      `📈 **Trading Features**\n` +
      `• Send token address for analysis\n` +
      `• Buy/Sell with CAAQIL coins\n` +
      `• Portfolio tracking\n` +
      `• Trade history\n` +
      `• Leaderboard\n\n` +
      `💡 **Commands**\n` +
      `/portfolio - View your portfolio\n` +
      `/trades - View trade history\n` +
      `/leaderboard - View rankings\n` +
      `/stats - Your trading stats\n` +
      `/recommend <address> - Get recommendations\n` +
      `/commands - Show all commands`;
    
    const keyboard = {
      inline_keyboard: [
        [
          { text: '📊 Portfolio', callback_data: 'portfolio' },
          { text: '📈 Trades', callback_data: 'trades' },
          { text: '🏆 Leaderboard', callback_data: 'leaderboard' }
        ],
        [
          { text: '📊 Stats', callback_data: 'stats' },
          { text: '🪙 Tokens', callback_data: 'tokens' }
        ]
      ]
    };
    
    botInstance.bot.sendMessage(chatId, message, { 
      parse_mode: 'Markdown',
      reply_markup: keyboard
    });
  };
};

