module.exports = (botInstance) => {
  return async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    
    try {
      const portfolio = await botInstance.tradingService.getPortfolio(userId);
      
      if (!portfolio || Object.keys(portfolio.positions).length === 0) {
        const keyboard = {
          inline_keyboard: [
            [
              { text: '🏠 Main Menu', callback_data: 'main_menu' }
            ]
          ]
        };
        
        botInstance.bot.sendMessage(chatId, '📊 **Your Token Holdings**\n\nNo tokens in your portfolio yet. Buy some tokens to start trading!', { 
          parse_mode: 'Markdown',
          reply_markup: keyboard
        });
        return;
      }
      
      let tokensMessage = `📊 **Your Token Holdings**\n\n`;
      
      for (const [tokenAddress, position] of Object.entries(portfolio.positions)) {
        const pnlEmoji = (position.pnl || 0) >= 0 ? '🟢' : '🔴';
        tokensMessage += `${pnlEmoji} **${position.tokenSymbol || 'Unknown'}**\n`;
        tokensMessage += `   Address: \`${tokenAddress}\`\n`;
        tokensMessage += `   Amount: ${(position.totalAmount || 0).toFixed(2)}\n`;
        tokensMessage += `   Avg Price: $${(position.averagePrice || 0).toFixed(8)}\n`;
        tokensMessage += `   Current: $${(position.currentPrice || 0).toFixed(8)}\n`;
        tokensMessage += `   Value: $${(position.currentValue || 0).toFixed(2)}\n`;
        tokensMessage += `   P&L: $${(position.pnl || 0).toFixed(2)} (${(position.pnlPercentage || 0).toFixed(2)}%)\n\n`;
      }
      
      const keyboard = {
        inline_keyboard: [
          [
            { text: '🏠 Main Menu', callback_data: 'main_menu' }
          ]
        ]
      };
      
      botInstance.bot.sendMessage(chatId, tokensMessage, { 
        parse_mode: 'Markdown',
        reply_markup: keyboard
      });
    } catch (error) {
      console.error('Error getting token list:', error);
      botInstance.bot.sendMessage(chatId, '❌ Error loading your token holdings. Please try again.');
    }
  };
};

