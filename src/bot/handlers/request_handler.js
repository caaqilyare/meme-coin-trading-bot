const config = require('../../config/config');

module.exports = (botInstance) => {
  return async (msg, match) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const amount = parseInt(match[1], 10);

    if (!amount || amount <= 0) {
      await botInstance.bot.sendMessage(chatId, '❌ Usage: /requestcoins <amount>');
      return;
    }

    if (amount > 10000) {
      await botInstance.bot.sendMessage(chatId, '❌ Maximum request is 10,000 CAAQIL coins.');
      return;
    }

    try {
      const adminMessage = `💰 *Coin Request*\n\n` +
        `User: ${userId}\n` +
        `Amount: ${amount} CAAQIL coins\n` +
        `Time: ${new Date().toLocaleString()}\n\n` +
        `To approve: /givecoins ${userId} ${amount}`;

      if (config.ADMIN_USER_ID) {
        await botInstance.bot.sendMessage(config.ADMIN_USER_ID, adminMessage, { parse_mode: 'Markdown' });
      }
      await botInstance.bot.sendMessage(chatId, `✅ Coin request sent to admin for ${amount} CAAQIL coins.`);
    } catch (e) {
      await botInstance.bot.sendMessage(chatId, '❌ Failed to send request. Please try again later.');
    }
  };
};

