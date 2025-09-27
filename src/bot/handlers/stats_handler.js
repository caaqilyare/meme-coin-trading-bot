module.exports = (botInstance) => {
  return async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    
    const stats = await botInstance.tradingService.getUserStats(userId);
    
    let statsMessage = `📊 **Your Trading Stats**\n\n`;
    statsMessage += `👤 **Profile**\n`;
    statsMessage += `• Level: ${stats.user.level || 1}\n`;
    statsMessage += `• Rank: ${stats.user.rank || 'Bronze'}\n`;
    statsMessage += `• CAAQIL Coins: ${(stats.user.coins || 0).toFixed(2)}\n\n`;
    
    statsMessage += `📈 **Trading Stats**\n`;
    statsMessage += `• Total Trades: ${stats.stats.totalTrades || 0}\n`;
    statsMessage += `• Buy Trades: ${stats.stats.buyTrades || 0}\n`;
    statsMessage += `• Sell Trades: ${stats.stats.sellTrades || 0}\n`;
    statsMessage += `• Total Volume: $${(stats.stats.totalVolume || 0).toFixed(2)}\n`;
    statsMessage += `• Total P&L: $${(stats.stats.totalPnl || 0).toFixed(2)}\n`;
    statsMessage += `• Win Rate: ${(stats.stats.winRate || 0).toFixed(1)}%\n`;
    statsMessage += `• Portfolio Positions: ${stats.stats.portfolioValue || 0}\n`;
    
    const keyboard = {
      inline_keyboard: [
        [
          { text: '🏠 Main Menu', callback_data: 'main_menu' }
        ]
      ]
    };
    
    botInstance.bot.sendMessage(chatId, statsMessage, { 
      parse_mode: 'Markdown',
      reply_markup: keyboard
    });
  };
};

