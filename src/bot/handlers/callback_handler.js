module.exports = (botInstance) => {
  // Helper function to safely edit messages
  const safeEditMessage = async (text, options) => {
    try {
      await botInstance.bot.editMessageText(text, options);
    } catch (error) {
      if (error.response && error.response.body && error.response.body.description && 
          error.response.body.description.includes('message is not modified')) {
        console.log('Message unchanged, skipping edit');
      } else {
        console.error('Error editing message:', error);
        throw error;
      }
    }
  };

  // Prevent rapid duplicate buys per user+token
  const buyLocks = new Map(); // key -> expiry timestamp
  const BUY_LOCK_TTL_MS = 15000; // 15s safety window
  const cleanupExpiredBuyLock = (key) => {
    const exp = buyLocks.get(key);
    if (typeof exp === 'number' && exp < Date.now()) buyLocks.delete(key);
  };
  const isBuyLocked = (key) => {
    cleanupExpiredBuyLock(key);
    return buyLocks.has(key);
  };
  const lockBuy = (key) => buyLocks.set(key, Date.now() + BUY_LOCK_TTL_MS);
  const releaseBuy = (key) => buyLocks.delete(key);

  return async (callbackQuery) => {
    const chatId = callbackQuery.message.chat.id;
    const userId = callbackQuery.from.id;
    const data = callbackQuery.data;
    
    try {
      if (data === 'main_menu') {
        await botInstance.bot.answerCallbackQuery(callbackQuery.id, { text: '🏠 Returning to main menu...' });
        
        const user = await botInstance.tradingService.db.getUser(userId);
        const rankInfo = await botInstance.tradingService.db.getUserRankInfo(userId);
        
        let mainMenuMessage = `🚀 **Meme Coin Trading Bot**\n\n` +
          `👤 **Your Profile**\n` +
          `• Level: ${user.level}\n` +
          `• Rank: ${user.rank}\n` +
          `• CAAQIL Coins: ${user.coins.toFixed(2)}\n` +
          `• Trades: ${user.totalTrades}\n`;

        if (rankInfo) {
          const riskPercent = rankInfo.riskPercent ?? (rankInfo.name === 'Diamond' ? 50 : rankInfo.name === 'Platinum' ? 35 : rankInfo.name === 'Gold' ? 20 : rankInfo.name === 'Silver' ? 10 : rankInfo.name === 'Bronze' ? 5 : 1);
          const maxBuyByRisk = Math.floor((user.coins || 0) * (riskPercent / 100));
          mainMenuMessage += `• Risk % (Rank): ${riskPercent}%\n`;
          mainMenuMessage += `• Max Buy (Risk-limited): ${maxBuyByRisk.toLocaleString()} coins This time\n\n`;
        } else {
          mainMenuMessage += `\n`;
        }
          
        // Show current rank restrictions
        if (rankInfo) {
          mainMenuMessage += `🚫 **Current Restrictions:**\n`;
          if (rankInfo.restrictions.maxTradesPerDay === -1) {
            mainMenuMessage += `• Unlimited daily trades\n`;
          } else {
            mainMenuMessage += `• Max ${rankInfo.restrictions.maxTradesPerDay} trades/day\n`;
          }
          if (rankInfo.restrictions.maxTradeAmount === -1) {
            mainMenuMessage += `• Unlimited trade amount\n`;
          } else {
            mainMenuMessage += `• Max ${rankInfo.restrictions.maxTradeAmount} coins per trade\n`;
          }
          if (!rankInfo.restrictions.canUseAdvancedFeatures) {
            mainMenuMessage += `• No advanced features\n`;
          }
          if (!rankInfo.restrictions.canAccessPremiumTokens) {
            mainMenuMessage += `• No premium token access\n`;
          }
          if (!rankInfo.restrictions.canUseBulkTrading) {
            mainMenuMessage += `• No bulk trading\n`;
          }
          if (!rankInfo.restrictions.canAccessAnalytics) {
            mainMenuMessage += `• No analytics access\n`;
          }
          mainMenuMessage += `\n`;
        }
        
        mainMenuMessage += `📈 **Trading Features**\n` +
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
              { text: '🏅 Ranks', callback_data: 'ranks' },
              { text: '📊 Stats', callback_data: 'stats' },
              { text: '🪙 Tokens', callback_data: 'tokens' }
            ]
          ]
        };
        
        await safeEditMessage(mainMenuMessage, {
          chat_id: chatId,
          message_id: callbackQuery.message.message_id,
          parse_mode: 'Markdown',
          reply_markup: keyboard
        });
        
      } else if (data === 'portfolio') {
        await botInstance.bot.answerCallbackQuery(callbackQuery.id, { text: '📊 Loading portfolio...' });
        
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
          
          await safeEditMessage('📊 **Your Portfolio**\n\nNo positions yet. Buy some tokens to build your portfolio!', {
            chat_id: chatId,
            message_id: callbackQuery.message.message_id,
            parse_mode: 'Markdown',
            reply_markup: keyboard
          });
          return;
        }
        
        let portfolioMessage = `📊 **Your Portfolio**\n\n`;
        portfolioMessage += `💰 **Summary**\n`;
        portfolioMessage += `• Total Value: $${(portfolio.summary.totalValue || 0).toFixed(2)}\n`;
        portfolioMessage += `• Total Invested: $${(portfolio.summary.totalInvested || 0).toFixed(2)}\n`;
        portfolioMessage += `• Total P&L: $${(portfolio.summary.totalPnl || 0).toFixed(2)}\n`;
        portfolioMessage += `• P&L %: ${(portfolio.summary.totalPnlPercentage || 0).toFixed(2)}%\n\n`;
        
        portfolioMessage += `📈 **Positions**\n`;
        for (const [tokenAddress, position] of Object.entries(portfolio.positions)) {
          const pnlEmoji = (position.pnl || 0) >= 0 ? '🟢' : '🔴';
          portfolioMessage += `${pnlEmoji} **${position.tokenSymbol || 'Unknown'}**\n`;
          portfolioMessage += `   Amount: ${(position.totalAmount || 0).toFixed(2)}\n`;
          portfolioMessage += `   Avg Price: $${(position.averagePrice || 0).toFixed(8)}\n`;
          portfolioMessage += `   Current: $${(position.currentPrice || 0).toFixed(8)}\n`;
          portfolioMessage += `   Value: $${(position.currentValue || 0).toFixed(2)}\n`;
          const coinsInvested = Math.max(0, Math.floor((position.totalInvested || 0) * 1000));
          portfolioMessage += `   CAAQIL Coins Invested: ${coinsInvested.toLocaleString()}\n`;
          portfolioMessage += `   P&L: $${(position.pnl || 0).toFixed(2)} (${(position.pnlPercentage || 0).toFixed(2)}%)\n\n`;
        }
        
        // Create sell buttons for each position
        const keyboard = {
          inline_keyboard: []
        };
        
        for (const [tokenAddress, position] of Object.entries(portfolio.positions)) {
          const tokenSymbol = position.tokenSymbol || 'Unknown';
          keyboard.inline_keyboard.push([
            { text: `💸 Sell 25% ${tokenSymbol}`, callback_data: `sell_${tokenAddress}_25` },
            { text: `💸 Sell 50% ${tokenSymbol}`, callback_data: `sell_${tokenAddress}_50` },
            { text: `💸 Sell All ${tokenSymbol}`, callback_data: `sell_${tokenAddress}_all` }
          ]);
        }
        
        // Add refresh and main menu buttons
        keyboard.inline_keyboard.push([
          { text: '🔄 Refresh Portfolio', callback_data: 'refresh_portfolio' },
          { text: '🏠 Main Menu', callback_data: 'main_menu' }
        ]);
        
        await safeEditMessage(portfolioMessage, {
          chat_id: chatId,
          message_id: callbackQuery.message.message_id,
          parse_mode: 'Markdown',
          reply_markup: keyboard
        });
        
      } else if (data === 'trades') {
        await botInstance.bot.answerCallbackQuery(callbackQuery.id, { text: '📈 Loading trades...' });
        
        const trades = await botInstance.tradingService.getTradeHistory(userId, 20);
        
        if (trades.length === 0) {
          const keyboard = {
            inline_keyboard: [
              [
                { text: '🏠 Main Menu', callback_data: 'main_menu' }
              ]
            ]
          };
          
          await safeEditMessage('📈 **Trade History**\n\nNo trades yet. Start trading to see your history!', {
            chat_id: chatId,
            message_id: callbackQuery.message.message_id,
            parse_mode: 'Markdown',
            reply_markup: keyboard
          });
          return;
        }
        
        let tradesMessage = `📈 **Recent Trades**\n\n`;
        trades.forEach((trade, index) => {
          const actionEmoji = trade.action === 'BUY' ? '💰' : '💸';
          const pnlEmoji = (trade.pnl || 0) >= 0 ? '🟢' : '🔴';
          tradesMessage += `${actionEmoji} **${trade.action}** ${trade.tokenSymbol || 'Unknown'}\n`;
          tradesMessage += `   Amount: ${trade.amount || 0}\n`;
          tradesMessage += `   Price: $${(trade.price || 0).toFixed(8)}\n`;
          tradesMessage += `   Value: $${(trade.totalValue || 0).toFixed(2)}\n`;
          if (trade.pnl && trade.pnl !== 0) {
            tradesMessage += `   P&L: ${pnlEmoji} $${trade.pnl.toFixed(2)}\n`;
          }
          tradesMessage += `   Time: ${new Date(trade.timestamp || Date.now()).toLocaleString()}\n\n`;
        });
        
        const keyboard = {
          inline_keyboard: [
            [
              { text: '🏠 Main Menu', callback_data: 'main_menu' }
            ]
          ]
        };
        
        await safeEditMessage(tradesMessage, {
          chat_id: chatId,
          message_id: callbackQuery.message.message_id,
          parse_mode: 'Markdown',
          reply_markup: keyboard
        });
        
      } else if (data === 'leaderboard') {
        await botInstance.bot.answerCallbackQuery(callbackQuery.id, { text: '🏆 Loading leaderboard...' });
        
        const leaderboard = await botInstance.tradingService.getLeaderboard(10);
        
        let leaderboardMessage = `🏆 **Leaderboard**\n\n`;
        leaderboard.forEach((user, index) => {
          const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '🏅';
          leaderboardMessage += `${medal} **${user.username}**\n`;
          leaderboardMessage += `   Rank: ${user.rank}\n`;
          leaderboardMessage += `   CAAQIL Coins: ${user.coins.toFixed(2)}\n`;
          leaderboardMessage += `   Trades: ${user.totalTrades}\n`;
          leaderboardMessage += `   Volume: $${(user.totalVolume || 0).toFixed(2)}\n\n`;
        });
        
        const keyboard = {
          inline_keyboard: [
            [
              { text: '🏠 Main Menu', callback_data: 'main_menu' }
            ]
          ]
        };
        
        await safeEditMessage(leaderboardMessage, {
          chat_id: chatId,
          message_id: callbackQuery.message.message_id,
          parse_mode: 'Markdown',
          reply_markup: keyboard
        });
        
      } else if (data === 'stats') {
        await botInstance.bot.answerCallbackQuery(callbackQuery.id, { text: '📊 Loading stats...' });
        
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
        
        await safeEditMessage(statsMessage, {
          chat_id: chatId,
          message_id: callbackQuery.message.message_id,
          parse_mode: 'Markdown',
          reply_markup: keyboard
        });
        
      } else if (data === 'tokens') {
        await botInstance.bot.answerCallbackQuery(callbackQuery.id, { text: '🪙 Loading tokens...' });
        
        const portfolio = await botInstance.tradingService.getPortfolio(userId);
        
        if (!portfolio || Object.keys(portfolio.positions).length === 0) {
          const keyboard = {
            inline_keyboard: [
              [
                { text: '🏠 Main Menu', callback_data: 'main_menu' }
              ]
            ]
          };
          
          await safeEditMessage('📊 **Your Token Holdings**\n\nNo tokens in your portfolio yet. Buy some tokens to start trading!', {
            chat_id: chatId,
            message_id: callbackQuery.message.message_id,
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
        
        await safeEditMessage(tokensMessage, {
          chat_id: chatId,
          message_id: callbackQuery.message.message_id,
          parse_mode: 'Markdown',
          reply_markup: keyboard
        });
        
      } else if (data === 'ranks') {
        await botInstance.bot.answerCallbackQuery(callbackQuery.id, { text: '🏅 Loading ranks...' });
        
        const ranks = botInstance.tradingService.db.getAllRanks();
        const user = await botInstance.tradingService.db.getUser(userId);
        const userRank = botInstance.tradingService.db.getRankTitle(user.coins);
        
        let ranksMessage = `🏆 **RANK SYSTEM** 🏆\n\n`;
        ranksMessage += `👤 **Your Current Rank:** ${userRank}\n`;
        ranksMessage += `🪙 **Your Coins:** ${user.coins.toFixed(2)}\n\n`;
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
          
          ranksMessage += `${rankDisplay}\n`;
          ranksMessage += `   📊 **Requirement:** ${rank.minCoins.toLocaleString()}+ coins\n`;
          ranksMessage += `   📝 **Description:** ${rank.description}\n`;
          
          // Show restrictions
          ranksMessage += `   🚫 **Restrictions:**\n`;
          if (rank.restrictions.maxTradesPerDay === -1) {
            ranksMessage += `      • Unlimited daily trades\n`;
          } else {
            ranksMessage += `      • Max ${rank.restrictions.maxTradesPerDay} trades/day\n`;
          }
          if (rank.restrictions.maxTradeAmount === -1) {
            ranksMessage += `      • Unlimited trade amount\n`;
          } else {
            ranksMessage += `      • Max ${rank.restrictions.maxTradeAmount} coins per trade\n`;
          }
          if (!rank.restrictions.canUseAdvancedFeatures) {
            ranksMessage += `      • No advanced features\n`;
          }
          if (!rank.restrictions.canAccessPremiumTokens) {
            ranksMessage += `      • No premium token access\n`;
          }
          if (!rank.restrictions.canUseBulkTrading) {
            ranksMessage += `      • No bulk trading\n`;
          }
          if (!rank.restrictions.canAccessAnalytics) {
            ranksMessage += `      • No analytics access\n`;
          }
          
          // Show benefits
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
        
        await safeEditMessage(ranksMessage, {
          chat_id: chatId,
          message_id: callbackQuery.message.message_id,
          parse_mode: 'Markdown',
          reply_markup: keyboard
        });
        
      } else if (data === 'refresh_portfolio') {
        await botInstance.bot.answerCallbackQuery(callbackQuery.id, { text: '🔄 Refreshing portfolio...' });
        
        try {
          // Re-send the portfolio command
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
            
            await safeEditMessage('📊 **Your Portfolio**\n\nNo positions yet. Buy some tokens to build your portfolio!', {
              chat_id: chatId,
              message_id: callbackQuery.message.message_id,
              parse_mode: 'Markdown',
              reply_markup: keyboard
            });
            return;
          }
          
          let portfolioMessage = `📊 **Your Portfolio**\n\n`;
          portfolioMessage += `💰 **Summary**\n`;
          portfolioMessage += `• Total Value: $${(portfolio.summary.totalValue || 0).toFixed(2)}\n`;
          portfolioMessage += `• Total Invested: $${(portfolio.summary.totalInvested || 0).toFixed(2)}\n`;
          portfolioMessage += `• Total P&L: $${(portfolio.summary.totalPnl || 0).toFixed(2)}\n`;
          portfolioMessage += `• P&L %: ${(portfolio.summary.totalPnlPercentage || 0).toFixed(2)}%\n\n`;
          
          portfolioMessage += `📈 **Positions**\n`;
          for (const [tokenAddress, position] of Object.entries(portfolio.positions)) {
            const pnlEmoji = (position.pnl || 0) >= 0 ? '🟢' : '🔴';
            portfolioMessage += `${pnlEmoji} **${position.tokenSymbol || 'Unknown'}**\n`;
            portfolioMessage += `   Amount: ${(position.totalAmount || 0).toFixed(2)}\n`;
            portfolioMessage += `   Avg Price: $${(position.averagePrice || 0).toFixed(8)}\n`;
            portfolioMessage += `   Current: $${(position.currentPrice || 0).toFixed(8)}\n`;
            portfolioMessage += `   Value: $${(position.currentValue || 0).toFixed(2)}\n`;
          const coinsInvested = Math.max(0, Math.floor((position.totalInvested || 0) * 1000));
          portfolioMessage += `   CAAQIL Coins Invested: ${coinsInvested.toLocaleString()}\n`;
            portfolioMessage += `   P&L: $${(position.pnl || 0).toFixed(2)} (${(position.pnlPercentage || 0).toFixed(2)}%)\n\n`;
          }
          
          // Create sell buttons for each position
          const keyboard = {
            inline_keyboard: []
          };
          
          for (const [tokenAddress, position] of Object.entries(portfolio.positions)) {
            const tokenSymbol = position.tokenSymbol || 'Unknown';
            keyboard.inline_keyboard.push([
              { text: `💸 Sell 25% ${tokenSymbol}`, callback_data: `sell_${tokenAddress}_25` },
              { text: `💸 Sell 50% ${tokenSymbol}`, callback_data: `sell_${tokenAddress}_50` },
              { text: `💸 Sell All ${tokenSymbol}`, callback_data: `sell_${tokenAddress}_all` }
            ]);
          }
          
          // Add refresh and main menu buttons
          keyboard.inline_keyboard.push([
            { text: '🔄 Refresh Portfolio', callback_data: 'refresh_portfolio' },
            { text: '🏠 Main Menu', callback_data: 'main_menu' }
          ]);
          
          await safeEditMessage(portfolioMessage, {
            chat_id: chatId,
            message_id: callbackQuery.message.message_id,
            parse_mode: 'Markdown',
            reply_markup: keyboard
          });
        } catch (error) {
          if (error.response && error.response.body && error.response.body.description && 
              error.response.body.description.includes('message is not modified')) {
            // Message is the same, just acknowledge the callback
            console.log('Portfolio message unchanged, skipping edit');
          } else {
            console.error('Error refreshing portfolio:', error);
            // Send a new message if edit fails
            await botInstance.bot.sendMessage(chatId, '🔄 Portfolio refreshed! Use the buttons below to navigate.', {
              reply_markup: {
                inline_keyboard: [
                  [
                    { text: '📊 Portfolio', callback_data: 'portfolio' },
                    { text: '🏠 Main Menu', callback_data: 'main_menu' }
                  ]
                ]
              }
            });
          }
        }
        
      } else if (data.startsWith('refresh_')) {
        const tokenAddress = data.replace('refresh_', '');
        await botInstance.bot.answerCallbackQuery(callbackQuery.id, { text: '🔄 Refreshing token data...' });
        
        // Re-analyze the token (simplified version)
        const message = await botInstance.bot.sendMessage(chatId, '🔄 Refreshing token data... Please wait.');
        
        // Use the same analysis logic as before
        try {
          const tokenData = await botInstance.solanatracker.getTokenData(tokenAddress);
          
          if (!tokenData) {
            await safeEditMessage('❌ Unable to fetch token data. Please check the address and try again.', {
              chat_id: chatId,
              message_id: message.message_id
            });
            return;
          }
          
          // Check if user owns this token and calculate P&L
          let userPosition = null;
          let pnlDisplay = '';
          try {
            const portfolio = await botInstance.tradingService.getPortfolio(userId);
            if (portfolio && portfolio.positions && portfolio.positions[tokenAddress]) {
              userPosition = portfolio.positions[tokenAddress];
              const currentPrice = tokenData.pools && tokenData.pools[0] ? tokenData.pools[0].price.usd : 0;
              const pnl = userPosition.pnl || 0;
              const pnlPercentage = userPosition.pnlPercentage || 0;
              const pnlEmoji = pnl >= 0 ? '🟢' : '🔴';
              
              pnlDisplay = `\n💼 **Your Position**\n`;
              pnlDisplay += `• Amount: ${(userPosition.totalAmount || 0).toFixed(2)} ${tokenData.token.symbol || 'tokens'}\n`;
              pnlDisplay += `• Avg Price: $${(userPosition.averagePrice || 0).toFixed(8)}\n`;
              pnlDisplay += `• Current Price: $${currentPrice.toFixed(8)}\n`;
              pnlDisplay += `• Current Value: $${(userPosition.currentValue || 0).toFixed(2)}\n`;
              pnlDisplay += `• P&L: ${pnlEmoji} $${pnl.toFixed(2)} (${pnlPercentage.toFixed(2)}%)\n`;
            }
          } catch (error) {
            console.log('Error checking user position:', error.message);
          }
          
          // Modern cool design for token analysis
          let analysisMessage = `🚀 **TOKEN ANALYSIS** 🚀\n\n`;
          
          // Add token image if available
          if (tokenData.token.image) {
            analysisMessage += `🖼️ [View Token](${tokenData.token.image})\n\n`;
          }
          
          analysisMessage += `📋 **TOKEN INFO** 📋\n`;
          analysisMessage += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
          analysisMessage += `🏷️ **Name:** ${tokenData.token.name || 'Unknown'}\n`;
          analysisMessage += `🔤 **Symbol:** ${tokenData.token.symbol || 'Unknown'}\n`;
          analysisMessage += `📍 **Address:** \`${tokenAddress}\`\n`;
          analysisMessage += `📦 **Supply:** ${(tokenData.token.supply || 0).toLocaleString()}\n\n`;
          // Modern cool design for token info
          analysisMessage += `💎 **TOKEN METRICS** 💎\n`;
          analysisMessage += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
          analysisMessage += `💰 **Price:** $${(tokenData.pools[0].price.usd || 0).toFixed(8)}\n`;
          analysisMessage += `📊 **Market Cap:** $${(tokenData.pools[0].marketCap.usd || 0).toLocaleString()}\n\n`;
          
          // Modern risk assessment design
          analysisMessage += `🛡️ **RISK ANALYSIS** 🛡️\n`;
          analysisMessage += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
          
          // Risk score with emoji
          const riskScore = tokenData.risk.score || 5;
          let riskEmoji = '🟢';
          let riskText = 'LOW RISK';
          if (riskScore <= 3) {
            riskEmoji = '🔴';
            riskText = 'HIGH RISK';
          } else if (riskScore <= 6) {
            riskEmoji = '🟡';
            riskText = 'MEDIUM RISK';
          }
          
          analysisMessage += `${riskEmoji} **Risk Level:** ${riskText} (${riskScore}/10)\n`;
          analysisMessage += `🔒 **Rugged:** ${tokenData.risk.rugged ? '⚠️ YES' : '✅ NO'}\n`;
          analysisMessage += `👑 **Top 10 Holders:** ${tokenData.risk.top10}%\n`;
          
          // Enhanced RugCheck security information
          if (tokenData.risk.rugcheck) {
            const rugcheck = tokenData.risk.rugcheck;
            analysisMessage += `\n🔍 **SECURITY ANALYSIS** 🔍\n`;
            analysisMessage += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
            
            // Dev wallet information
            if (rugcheck.devWalletPercentage > 0) {
              analysisMessage += `👨‍💻 **Dev Wallet:** ${rugcheck.devWalletPercentage.toFixed(1)}% (${rugcheck.devWalletAmount || 'Unknown'} tokens)\n`;
            }
            
            // Contract verification
            analysisMessage += `📋 **Contract:** ${rugcheck.isVerified ? '✅ Verified' : '❌ Unverified'}\n`;
            
            // Authority checks
            if (rugcheck.hasFreezeAuthority) {
              analysisMessage += `❄️ **Freeze Authority:** ⚠️ YES\n`;
            }
            if (rugcheck.hasMintAuthority) {
              analysisMessage += `🪙 **Mint Authority:** ⚠️ YES\n`;
            }
            
            // Honeypot detection
            if (rugcheck.isHoneypot) {
              analysisMessage += `🍯 **Honeypot:** ⚠️ DETECTED\n`;
            }
            
            // Additional security checks
            if (rugcheck.renouncedOwnership) {
              analysisMessage += `🚫 **Ownership Renounced:** ✅ YES\n`;
            }
            if (rugcheck.liquidityLocked) {
              analysisMessage += `🔐 **Liquidity Locked:** ✅ YES\n`;
            }
          }
          
          analysisMessage += `\n`;
          
          if (tokenData.risk.risks && tokenData.risk.risks.length > 0) {
            analysisMessage += `⚠️ **RISK FACTORS** ⚠️\n`;
            analysisMessage += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
            tokenData.risk.risks.forEach(risk => {
              const emoji = risk.level === 'danger' ? '🔴' : risk.level === 'warning' ? '🟡' : '🟢';
              analysisMessage += `${emoji} **${risk.name}**\n`;
              analysisMessage += `   ${risk.description}\n\n`;
            });
          }
          
          analysisMessage += `📡 **Data Source**: ${tokenData.source || 'Unknown'}\n`;
          analysisMessage += `🕒 **Last Updated**: ${new Date(tokenData.timestamp || Date.now()).toLocaleString()}\n`;
          
          analysisMessage += pnlDisplay;

          // Add user rank risk and max buy info on refresh
          try {
            const userRefresh = await botInstance.tradingService.db.getUser(userId);
            const rankInfoRefresh = await botInstance.tradingService.db.getUserRankInfo(userId);
            const rankRiskPercentRefresh = rankInfoRefresh && typeof rankInfoRefresh.riskPercent === 'number' ? rankInfoRefresh.riskPercent : 1;
            const maxCoinsPerTradeByRiskRefresh = Math.floor((userRefresh.coins || 0) * (rankRiskPercentRefresh / 100));
            analysisMessage += `\n👤 **Your Limits**\n`;
            analysisMessage += `• Rank: ${userRefresh.rank}\n`;
            analysisMessage += `• Coins: ${userRefresh.coins.toFixed(2)}\n`;
            analysisMessage += `• Risk % (Rank): ${rankRiskPercentRefresh}%\n`;
            analysisMessage += `• Max Buy (Risk-limited): ${maxCoinsPerTradeByRiskRefresh.toLocaleString()} coins This time\n`;
          } catch (e) {
            // silent
          }
          
          // Create dynamic keyboard based on whether user owns the token, with rank-limited buy buttons
          let keyboard;
          const userForButtons = await botInstance.tradingService.db.getUser(userId);
          const rankInfoForButtons = await botInstance.tradingService.db.getUserRankInfo(userId);
          const rankRiskPercentForButtons = rankInfoForButtons && typeof rankInfoForButtons.riskPercent === 'number' ? rankInfoForButtons.riskPercent : 1;
          const availablePercents = [1, 2, 5, 10, 25, 50].filter(p => p <= rankRiskPercentForButtons);
          const buyRows = [];
          const row1 = availablePercents.slice(0, 3).map(p => ({ text: `📊 Buy ${p}%`, callback_data: `buy_${tokenAddress}_${p}_percent` }));
          const row2 = availablePercents.slice(3, 6).map(p => ({ text: `📊 Buy ${p}%`, callback_data: `buy_${tokenAddress}_${p}_percent` }));
          if (row1.length) buyRows.push(row1);
          if (row2.length) buyRows.push(row2);
          buyRows.push([{ text: `🛡️ Buy Risk Limit (${rankRiskPercentForButtons}%)`, callback_data: `buy_${tokenAddress}_${rankRiskPercentForButtons}_percent` }]);

          if (userPosition) {
            keyboard = {
              inline_keyboard: [
                [
                  { text: '🔄 Refresh', callback_data: `refresh_${tokenAddress}` },
                ],
                [
                  { text: '💸 Sell 25%', callback_data: `sell_${tokenAddress}_25` },
                  { text: '💸 Sell 50%', callback_data: `sell_${tokenAddress}_50` },
                  { text: '💸 Sell All', callback_data: `sell_${tokenAddress}_all` }
                ],
                [
                  { text: '📊 Portfolio', callback_data: 'portfolio' },
                  { text: '📈 Trades', callback_data: 'trades' },
                  { text: '🏆 Leaderboard', callback_data: 'leaderboard' }
                ]
              ]
            };
          } else {
            // User doesn't own this token - show only buy options (no sell buttons)
            keyboard = {
              inline_keyboard: [
                [
                  { text: '🔄 Refresh', callback_data: `refresh_${tokenAddress}` },
                ],
                ...buyRows,
                [
                  { text: '📊 Portfolio', callback_data: 'portfolio' },
                  { text: '📈 Trades', callback_data: 'trades' },
                  { text: '🏆 Leaderboard', callback_data: 'leaderboard' }
                ]
              ]
            };
          }
          
          await safeEditMessage(analysisMessage, {
            chat_id: chatId,
            message_id: message.message_id,
            parse_mode: 'Markdown',
            reply_markup: keyboard
          });
          
        } catch (error) {
          console.error('Error refreshing token:', error);
          await safeEditMessage('❌ Error refreshing token data. Please try again.', {
            chat_id: chatId,
            message_id: message.message_id,
            reply_markup: { inline_keyboard: [[{ text: '🔁 Try Again', callback_data: `refresh_${tokenAddress}` }]] }
          });
        }
        
      } else if (data.startsWith('retry_')) {
        const tokenAddress = data.replace('retry_', '');
        await botInstance.bot.sendMessage(chatId, tokenAddress);
      } else if (data.startsWith('buy_')) {
        const parts = data.split('_');
        const tokenAddress = parts[1];
        let amount = parseInt(parts[2]) || 100;
        let buyType = parts[3] || 'coins'; // 'coins', 'caaqil', or 'percent'
        let percentage = null;

        // Deduplicate rapid clicks: allow only one active buy per user+token
        const buyKey = `${userId}:${tokenAddress}`;
        if (isBuyLocked(buyKey)) {
          await botInstance.bot.answerCallbackQuery(callbackQuery.id, { 
            text: '❌ Duplicate buy blocked. You cannot buy this token again right now. Sell all, then buy again.' 
          });
          return;
        }
        lockBuy(buyKey);
        try {
        
        // Handle percentage-based buying
        if (parts[3] === 'percent') {
          buyType = 'percent';
          percentage = parseInt(parts[2]);
        }
        
        // Before proceeding, block buys if user already owns token and hasn't sold all
        try {
          const portfolio = await botInstance.tradingService.getPortfolio(userId);
          if (portfolio && portfolio.positions && portfolio.positions[tokenAddress] && (portfolio.positions[tokenAddress].totalAmount || 0) > 0) {
            await botInstance.bot.answerCallbackQuery(callbackQuery.id, { 
              text: '❌ You already own this token. Sell all before buying again.' 
            });
            return;
          }
        } catch (e) {
          // if portfolio fetch fails, continue; lock still protects duplicates
        }

        // Get current price
        const tokenData = await botInstance.tradingService.getMarketData(tokenAddress);
        if (!tokenData || !tokenData.pools || !tokenData.pools[0]) {
          botInstance.bot.answerCallbackQuery(callbackQuery.id, { 
            text: '❌ Unable to get current price. Please try again.' 
          });
          return;
        }
        
        const currentPrice = tokenData.pools[0].price.usd;
        let result;
        
        // Determine rank-based risk limits
        const user = await botInstance.tradingService.db.getUser(userId);
        const rankInfo = await botInstance.tradingService.db.getUserRankInfo(userId);
        const rankRiskPercent = rankInfo && typeof rankInfo.riskPercent === 'number' ? rankInfo.riskPercent : 1;
        const maxCoinsPerTradeByRisk = Math.floor((user.coins || 0) * (rankRiskPercent / 100));

        if (buyType === 'caaqil') {
          // Buy with CAAQIL coins - calculate how many tokens we can buy
          const availableCoins = user.coins;
          const coinsToSpend = Math.min(amount, availableCoins, maxCoinsPerTradeByRisk);
          const tokensToBuy = Math.floor(coinsToSpend / (currentPrice * 1000)); // 1000 CAAQIL coins per $1
          
          if (tokensToBuy <= 0) {
            botInstance.bot.answerCallbackQuery(callbackQuery.id, { 
              text: '❌ Insufficient CAAQIL coins for this purchase.' 
            });
            return;
          }
          
          result = await botInstance.tradingService.buyToken(userId, tokenAddress, tokensToBuy, currentPrice);
        } else if (buyType === 'percent') {
          // Buy with percentage of CAAQIL coins
          const availableCoins = user.coins;
          // Enforce rank risk limit on percentage
          const effectivePercent = Math.min(percentage, rankRiskPercent);
          const coinsToSpend = Math.min(
            Math.floor((availableCoins * effectivePercent) / 100),
            maxCoinsPerTradeByRisk
          );
          
          if (coinsToSpend <= 0) {
            botInstance.bot.answerCallbackQuery(callbackQuery.id, { 
              text: `❌ Insufficient CAAQIL coins within your ${rankRiskPercent}% rank limit.` 
            });
            return;
          }
          
          const tokensToBuy = Math.floor(coinsToSpend / (currentPrice * 1000)); // 1000 CAAQIL coins per $1
          
          if (tokensToBuy <= 0) {
            botInstance.bot.answerCallbackQuery(callbackQuery.id, { 
              text: `❌ Not enough coins to buy tokens with ${percentage}% of your balance.` 
            });
            return;
          }
          
          result = await botInstance.tradingService.buyToken(userId, tokenAddress, tokensToBuy, currentPrice);
        } else {
          // Buy with token amount (original behavior)
          result = await botInstance.tradingService.buyToken(userId, tokenAddress, amount, currentPrice);
        }
        
        if (result.success) {
          // Short callback response
          let actualAmount;
          let responseText;
          
          if (buyType === 'caaqil') {
            actualAmount = Math.floor(amount / (currentPrice * 1000));
            responseText = `✅ Bought ${actualAmount} tokens! Check details below.`;
          } else if (buyType === 'percent') {
            // Note: actual amount already applied rank cap above; recompute from coinsToSpend would need ref, so show generic success.
            responseText = `✅ Bought tokens using your rank-limited budget (${rankRiskPercent}% max). Check details below.`;
          } else {
            actualAmount = amount;
            responseText = `✅ Bought ${actualAmount} tokens! Check details below.`;
          }
          
          await botInstance.bot.answerCallbackQuery(callbackQuery.id, { 
            text: responseText
          });
          
          // Create keyboard with back to main menu button
          const keyboard = {
            inline_keyboard: [
              [
                { text: '🏠 Back to Main Menu', callback_data: 'main_menu' }
              ]
            ]
          };
          
          // Send detailed message with back button
          await botInstance.bot.sendMessage(chatId, result.message, { 
            parse_mode: 'Markdown',
            reply_markup: keyboard
          });
          
          // Re-send the analysis message to update P&L and buttons
          await botInstance.bot.deleteMessage(chatId, callbackQuery.message.message_id);
          await botInstance.bot.sendMessage(chatId, tokenAddress); // Trigger re-analysis
        } else {
          botInstance.bot.answerCallbackQuery(callbackQuery.id, { 
            text: result.error 
          });
        }
        } finally {
          // Always release buy lock after processing
          releaseBuy(buyKey);
        }
        
      } else if (data.startsWith('sell_')) {
        const parts = data.split('_');
        const tokenAddress = parts[1];
        let amount = parseInt(parts[2]) || 100;
        let sellPercentage = null;
        
        // Handle "sell all" case
        if (parts[2] === 'all') {
          const portfolio = await botInstance.tradingService.getPortfolio(userId);
          const position = portfolio.positions[tokenAddress];
          if (!position) {
            botInstance.bot.answerCallbackQuery(callbackQuery.id, { 
              text: '❌ You don\'t own any of this token.' 
            });
            return;
          }
          amount = position.totalAmount;
        }
        // Handle percentage-based selling (25%, 50%)
        else if (parts[2] === '25' || parts[2] === '50') {
          const portfolio = await botInstance.tradingService.getPortfolio(userId);
          const position = portfolio.positions[tokenAddress];
          if (!position) {
            botInstance.bot.answerCallbackQuery(callbackQuery.id, { 
              text: '❌ You don\'t own any of this token.' 
            });
            return;
          }
          const percentage = parseInt(parts[2]);
          // Calculate amount based on current value including P&L gains
          const currentValue = position.currentValue || (position.totalAmount * position.currentPrice);
          const sellValue = currentValue * (percentage / 100);
          amount = sellValue / position.currentPrice; // Convert back to token amount
          sellPercentage = percentage; // Store the percentage for the message
        }
        
        // Get current price
        const tokenData = await botInstance.tradingService.getMarketData(tokenAddress);
        if (!tokenData || !tokenData.pools || !tokenData.pools[0]) {
          botInstance.bot.answerCallbackQuery(callbackQuery.id, { 
            text: '❌ Unable to get current price. Please try again.' 
          });
          return;
        }
        
        const currentPrice = tokenData.pools[0].price.usd;
        const result = await botInstance.tradingService.sellToken(userId, tokenAddress, amount, currentPrice, sellPercentage);
        
        if (result.success) {
          // Short callback response
          let callbackText = `✅ Sold ${amount.toFixed(2)} tokens!`;
          if (sellPercentage) {
            callbackText = `✅ Sold ${sellPercentage}% (${amount.toFixed(2)} tokens)!`;
          }
          await botInstance.bot.answerCallbackQuery(callbackQuery.id, { 
            text: callbackText
          });
          
          // Create keyboard with back to main menu button
          const keyboard = {
            inline_keyboard: [
              [
                { text: '🏠 Back to Main Menu', callback_data: 'main_menu' }
              ]
            ]
          };
          
          // Send detailed message with back button
          await botInstance.bot.sendMessage(chatId, result.message, { 
            parse_mode: 'Markdown',
            reply_markup: keyboard
          });
          
          // Re-send the analysis message to update P&L and buttons
          await botInstance.bot.deleteMessage(chatId, callbackQuery.message.message_id);
          await botInstance.bot.sendMessage(chatId, tokenAddress); // Trigger re-analysis
        } else {
          botInstance.bot.answerCallbackQuery(callbackQuery.id, { 
            text: result.error 
          });
        }
      }
      
    } catch (error) {
      if (error.response && error.response.body && error.response.body.description && 
          error.response.body.description.includes('query is too old')) {
        console.log('Callback query expired, skipping response');
      } else {
        console.error('Error handling callback:', error);
        try {
          await botInstance.bot.answerCallbackQuery(callbackQuery.id, { 
            text: '❌ An error occurred. Please try again.' 
          });
        } catch (answerError) {
          console.log('Could not answer callback query:', answerError.message);
        }
      }
    }
  };
};

