module.exports = (botInstance) => {
  return async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    
    const portfolio = await botInstance.tradingService.getPortfolio(userId);
    
    if (!portfolio || Object.keys(portfolio.positions).length === 0) {
      const keyboard = {
        inline_keyboard: [
          [
            { text: '🏠 Main Menu', callback_data: 'main_menu' },
            { text: '🔄 Refresh', callback_data: 'refresh_portfolio' }
          ]
        ]
      };
      
      botInstance.bot.sendMessage(chatId, '📊 **Your Portfolio**\n\nNo positions yet. Buy some tokens to build your portfolio!', { 
        parse_mode: 'Markdown',
        reply_markup: keyboard
      });
      return;
    }
    
    // Calculate win rate
    const user = portfolio.summary.user;
    const totalTrades = user.totalTrades || 0;
    const totalProfit = user.totalProfit || 0;
    const winRate = totalTrades > 0 ? ((totalTrades - Math.abs(totalProfit) / Math.abs(totalProfit || 1)) / totalTrades * 100) : 0;
    const actualWinRate = totalTrades > 0 ? Math.max(0, Math.min(100, winRate)) : 0;
    
    // Cool profile design
    let portfolioMessage = `🎯 **TRADER PROFILE** 🎯\n\n`;
    portfolioMessage += `👤 **${user.username}** | Level ${user.level} | ${user.rank}\n`;
    portfolioMessage += `🪙 **${user.coins.toFixed(2)}** CAAQIL Coins\n\n`;
    
    portfolioMessage += `📊 **PERFORMANCE METRICS**\n`;
    portfolioMessage += `━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    const totalPnl = portfolio.summary.totalPnl || 0;
    const pnlEmoji = totalPnl >= 0 ? '🚀' : '📉';
    portfolioMessage += `${pnlEmoji} **Total P&L:** $${totalPnl.toFixed(2)}\n`;
    portfolioMessage += `📈 **Win Rate:** ${actualWinRate.toFixed(1)}%\n`;
    portfolioMessage += `🎯 **Total Trades:** ${totalTrades}\n`;
    portfolioMessage += `💰 **Total Volume:** $${(user.totalVolume || 0).toFixed(2)}\n\n`;
    
    portfolioMessage += `💼 **PORTFOLIO SUMMARY**\n`;
    portfolioMessage += `━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    portfolioMessage += `💎 **Total Value:** $${(portfolio.summary.totalValue || 0).toFixed(2)}\n`;
    portfolioMessage += `💸 **Total Invested:** $${(portfolio.summary.totalInvested || 0).toFixed(2)}\n`;
    portfolioMessage += `📊 **P&L %:** ${(portfolio.summary.totalPnlPercentage || 0).toFixed(2)}%\n\n`;
    
    portfolioMessage += `🎯 **ACTIVE POSITIONS**\n`;
    portfolioMessage += `━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    for (const [tokenAddress, position] of Object.entries(portfolio.positions)) {
      const pnlEmoji = (position.pnl || 0) >= 0 ? '🚀' : '📉';
      const tokenSymbol = position.tokenSymbol || 'Unknown';
      const pnlPercentage = position.pnlPercentage || 0;
      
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
      
      portfolioMessage += `${tokenEmoji} **${tokenSymbol}** ${pnlEmoji}\n`;
      portfolioMessage += `   📊 Amount: ${(position.totalAmount || 0).toFixed(2)}\n`;
      portfolioMessage += `   💰 Avg Price: $${(position.averagePrice || 0).toFixed(8)}\n`;
      portfolioMessage += `   📈 Current: $${(position.currentPrice || 0).toFixed(8)}\n`;
      portfolioMessage += `   💎 Value: $${(position.currentValue || 0).toFixed(2)}\n`;
      portfolioMessage += `   ${pnlEmoji} P&L: $${(position.pnl || 0).toFixed(2)} (${pnlPercentage.toFixed(2)}%)\n\n`;
    }
    
    // Create sell buttons for each position
    const keyboard = {
      inline_keyboard: []
    };
    
    for (const [tokenAddress, position] of Object.entries(portfolio.positions)) {
      const tokenSymbol = position.tokenSymbol || 'Unknown';
      const totalAmount = position.totalAmount || 0;
      const currentValue = position.currentValue || (totalAmount * position.currentPrice);
      const sell25Value = currentValue * 0.25;
      const sell50Value = currentValue * 0.5;
      const sell25Amount = (sell25Value / position.currentPrice).toFixed(0);
      const sell50Amount = (sell50Value / position.currentPrice).toFixed(0);
      
      keyboard.inline_keyboard.push([
        { text: `💸 Sell 25% (${sell25Amount})`, callback_data: `sell_${tokenAddress}_25` },
        { text: `💸 Sell 50% (${sell50Amount})`, callback_data: `sell_${tokenAddress}_50` },
        { text: `💸 Sell All (${totalAmount.toFixed(0)})`, callback_data: `sell_${tokenAddress}_all` }
      ]);
    }
    
    // Add refresh and main menu buttons
    keyboard.inline_keyboard.push([
      { text: '🔄 Refresh Portfolio', callback_data: 'refresh_portfolio' },
      { text: '🏠 Main Menu', callback_data: 'main_menu' }
    ]);
    
    botInstance.bot.sendMessage(chatId, portfolioMessage, { 
      parse_mode: 'Markdown',
      reply_markup: keyboard
    });
  };
};

