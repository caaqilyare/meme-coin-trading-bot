module.exports = (botInstance) => {
  return async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    
    const trades = await botInstance.tradingService.getTradeHistory(userId, 20);
    
    if (trades.length === 0) {
      const keyboard = {
        inline_keyboard: [
          [
            { text: '🏠 Main Menu', callback_data: 'main_menu' }
          ]
        ]
      };
      
      botInstance.bot.sendMessage(chatId, '📈 **Trade History**\n\nNo trades yet. Start trading to see your history!', { 
        parse_mode: 'Markdown',
        reply_markup: keyboard
      });
      return;
    }
    
    // Calculate win rate for header
    const profitableTrades = trades.filter(trade => (trade.pnl || 0) > 0).length;
    const totalTrades = trades.length;
    const winRate = totalTrades > 0 ? (profitableTrades / totalTrades * 100) : 0;
    
    let tradesMessage = `🎯 **TRADING HISTORY** 🎯\n\n`;
    tradesMessage += `📊 **Performance:** ${winRate.toFixed(1)}% Win Rate (${profitableTrades}/${totalTrades})\n`;
    tradesMessage += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
    
    trades.forEach((trade, index) => {
      const actionEmoji = trade.action === 'BUY' ? '💰' : '💸';
      const pnlEmoji = (trade.pnl || 0) >= 0 ? '🚀' : '📉';
      const tokenSymbol = trade.tokenSymbol || 'Unknown';
      
      // Cool token design with emojis
      let tokenEmoji = '🪙';
      if (tokenSymbol.includes('DOGE') || tokenSymbol.includes('DOG')) tokenEmoji = '🐕';
      else if (tokenSymbol.includes('CAT') || tokenSymbol.includes('KITTY')) tokenEmoji = '🐱';
      else if (tokenSymbol.includes('MOON') || tokenSymbol.includes('ROCKET')) tokenEmoji = '🚀';
      else if (tokenSymbol.includes('DIAMOND') || tokenSymbol.includes('GEM')) tokenEmoji = '💎';
      else if (tokenSymbol.includes('FIRE') || tokenSymbol.includes('FLAME')) tokenEmoji = '🔥';
      else if (tokenSymbol.includes('STAR') || tokenSymbol.includes('GALAXY')) tokenEmoji = '⭐';
      else if (tokenSymbol.includes('COIN') || tokenSymbol.includes('MONEY')) tokenEmoji = '💰';
      else if (tokenSymbol.includes('GOLD') || tokenSymbol.includes('SILVER')) tokenEmoji = '🥇';
      else if (tokenSymbol.includes('FLIP') || tokenSymbol.includes('FLIPISM')) tokenEmoji = '🎲';
      else if (tokenSymbol.includes('H1B') || tokenSymbol.includes('H1')) tokenEmoji = '📋';
      else if (tokenSymbol.includes('BLESS') || tokenSymbol.includes('BLESSING')) tokenEmoji = '🙏';
      
      tradesMessage += `${actionEmoji} **${trade.action}** ${tokenEmoji} **${tokenSymbol}**\n`;
      tradesMessage += `   📊 Amount: ${(trade.amount || 0).toFixed(2)}\n`;
      tradesMessage += `   💰 Price: $${(trade.price || 0).toFixed(8)}\n`;
      tradesMessage += `   💎 Value: $${(trade.totalValue || 0).toFixed(2)}\n`;
      
      // Add buy points and market cap info
      if (trade.action === 'BUY') {
        tradesMessage += `   🪙 Points Spent: ${(trade.coinsSpent || 0).toFixed(2)}\n`;
        if (trade.marketCapAtBuy) {
          const marketCapFormatted = trade.marketCapAtBuy >= 1000000 ? 
            `$${(trade.marketCapAtBuy / 1000000).toFixed(2)}M` : 
            trade.marketCapAtBuy >= 1000 ? `$${(trade.marketCapAtBuy / 1000).toFixed(2)}K` : 
            `$${trade.marketCapAtBuy.toFixed(2)}`;
          tradesMessage += `   📊 Market Cap: ${marketCapFormatted}\n`;
        }
      } else if (trade.action === 'SELL') {
        tradesMessage += `   🪙 Points Earned: ${(trade.coinsEarned || 0).toFixed(2)}\n`;
        if (trade.marketCapAtSell) {
          const marketCapFormatted = trade.marketCapAtSell >= 1000000 ? 
            `$${(trade.marketCapAtSell / 1000000).toFixed(2)}M` : 
            trade.marketCapAtSell >= 1000 ? `$${(trade.marketCapAtSell / 1000).toFixed(2)}K` : 
            `$${trade.marketCapAtSell.toFixed(2)}`;
          tradesMessage += `   📊 Market Cap: ${marketCapFormatted}\n`;
        }
        // Add sell percentage if available
        if (trade.sellPercentage) {
          tradesMessage += `   📈 Sold: ${trade.sellPercentage}%\n`;
        }
      }
      
      if (trade.pnl && trade.pnl !== 0) {
        tradesMessage += `   ${pnlEmoji} P&L: $${trade.pnl.toFixed(2)}\n`;
      }
      tradesMessage += `   ⏰ Time: ${new Date(trade.timestamp || Date.now()).toLocaleString()}\n\n`;
    });
    
    const keyboard = {
      inline_keyboard: [
        [
          { text: '🏠 Main Menu', callback_data: 'main_menu' }
        ]
      ]
    };
    
    botInstance.bot.sendMessage(chatId, tradesMessage, { 
      parse_mode: 'Markdown',
      reply_markup: keyboard
    });
  };
};

