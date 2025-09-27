const config = require('../../config/config');

module.exports = (botInstance) => {
  return async (msg, match) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const text = msg.text || '';

    // Admin check
    if (String(userId) !== String(config.ADMIN_USER_ID)) {
      try { await botInstance.bot.sendMessage(chatId, '🔒 Admin only command.'); } catch (_) {}
      return;
    }

    // Route based on command prefix
    if (text.startsWith('/givecoins')) {
      const parts = (match && match[1] ? match[1] : '').trim().split(/\s+/);
      const targetUserId = parseInt(parts[0], 10);
      const amount = parseInt(parts[1], 10);

      if (!targetUserId || !amount || amount <= 0) {
        await botInstance.bot.sendMessage(chatId, '❌ Usage: /givecoins <user_id> <amount>');
        return;
      }

      try {
        const user = await botInstance.tradingService.db.getUser(targetUserId);
        const newCoins = (user.coins || 0) + amount;
        await botInstance.tradingService.db.updateUser(targetUserId, {
          coins: newCoins,
          level: Math.floor(newCoins / 10000) + 1,
          rank: botInstance.tradingService.db.getRankTitle(newCoins)
        });
        await botInstance.bot.sendMessage(chatId, `✅ Gave ${amount} CAAQIL coins to user ${targetUserId}. They now have ${newCoins} coins.`);
      } catch (error) {
        await botInstance.bot.sendMessage(chatId, '❌ Error giving coins. Please try again.');
      }
      return;
    }

    if (text.startsWith('/takecoins')) {
      const parts = (match && match[1] ? match[1] : '').trim().split(/\s+/);
      const targetUserId = parseInt(parts[0], 10);
      const amount = parseInt(parts[1], 10);

      if (!targetUserId || !amount || amount <= 0) {
        await botInstance.bot.sendMessage(chatId, '❌ Usage: /takecoins <user_id> <amount>');
        return;
      }

      try {
        const user = await botInstance.tradingService.db.getUser(targetUserId);
        const newCoins = Math.max(0, (user.coins || 0) - amount);
        await botInstance.tradingService.db.updateUser(targetUserId, {
          coins: newCoins,
          level: Math.floor(newCoins / 10000) + 1,
          rank: botInstance.tradingService.db.getRankTitle(newCoins)
        });
        await botInstance.bot.sendMessage(chatId, `✅ Took ${amount} CAAQIL coins from user ${targetUserId}. They now have ${newCoins} coins.`);
      } catch (error) {
        await botInstance.bot.sendMessage(chatId, '❌ Error taking coins. Please try again.');
      }
      return;
    }

    if (text.startsWith('/clearalldata')) {
      const confirmation = (match && match[1] ? String(match[1]).trim() : '');
      if (confirmation !== 'CONFIRM') {
        const warning = [
          '⚠️ This will delete ALL user data, portfolios, trades, leaderboard, and tokens.',
          'This action cannot be undone.',
          '',
          'To proceed, run:',
          '/clearalldata CONFIRM'
        ].join('\n');
        await botInstance.bot.sendMessage(chatId, warning);
        return;
      }
      try {
        const ok = await botInstance.tradingService.db.clearAllData();
        if (ok) {
          // Recreate admin baseline user so the bot remains operable
          try { await botInstance.tradingService.db.getUser(config.ADMIN_USER_ID); } catch (_) {}
          await botInstance.bot.sendMessage(chatId, '🧹 All data cleared successfully.');
        } else {
          await botInstance.bot.sendMessage(chatId, '❌ Failed to clear data. Check server logs.');
        }
      } catch (err) {
        await botInstance.bot.sendMessage(chatId, '❌ Error clearing data. Please check logs.');
      }
      return;
    }

    // Fallback (should not reach here if commands are correctly routed)
    await botInstance.bot.sendMessage(chatId, '❓ Unknown admin command.');
  };
};

