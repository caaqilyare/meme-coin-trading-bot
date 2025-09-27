module.exports = (botInstance) => {
  return async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    try {
      const user = await botInstance.tradingService.db.getUser(userId);
      const message = `📋 *Available Commands*\n\n` +
      `• /start - Start the bot\n` +
      `• /portfolio - View your portfolio\n` +
      `• /tokens - View your token holdings\n` +
      `• /trades - View trade history\n` +
      `• /leaderboard - View rankings\n` +
      `• /ranks - View rank system\n` +
      `• /stats - Your trading stats\n` +
      `• /recommend <address> - Analyze a token and get a recommendation\n` +
      `• /requestcoins <amount> - Request CAAQIL coins\n` +
      `• /request coins <amount> - Same as /requestcoins\n` +
      `• /commands or /comands - Show this help\n\n` +
      `🔐 *Admin Only*\n` +
      `• /givecoins <user_id> <amount> - Give coins\n` +
      `• /takecoins <user_id> <amount> - Take coins\n` +
      `• /clearalldata CONFIRM - Wipe all data (users, trades, portfolio, leaderboard, tokens)\n\n` +
      `💡 Just send any token address to analyze it automatically!\n` +
      `🏆 CAAQIL Coins: You have ${Number(user.coins || 0).toFixed(2)} coins (${botInstance.tradingService.db.getRankTitle(user.coins || 0)})`;
    
    const keyboard = {
      inline_keyboard: [
        [
          { text: '🏠 Main Menu', callback_data: 'main_menu' }
        ]
      ]
    };
    
      try {
        await botInstance.bot.sendMessage(chatId, message, { 
          parse_mode: 'Markdown',
          reply_markup: keyboard
        });
      } catch (err) {
        // Fallback without Markdown in case of formatting errors
        try {
          await botInstance.bot.sendMessage(chatId, message.replace(/\*/g, ''), { 
            reply_markup: keyboard
          });
        } catch (err2) {
          // Final fallback: plain text without keyboard
          try {
            await botInstance.bot.sendMessage(chatId, message.replace(/\*/g, ''));
          } catch (_) {}
        }
      }
    } catch (e) {
      try { await botInstance.bot.sendMessage(chatId, '❌ Failed to load commands. Please try again.'); } catch (_) {}
    }
  };
};

