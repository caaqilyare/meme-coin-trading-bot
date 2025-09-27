module.exports = (botInstance) => {
  return async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const text = msg.text;
    
    // Fallback routing for commands in case onText regex misses
    if (text && text.startsWith('/')) {
      const t = String(text).trim();
      try {
        // Help commands
        if (/^\/commands(?:@\w+)?(?:\s+.*)?$/i.test(t) || /^\/comands(?:@\w+)?(?:\s+.*)?$/i.test(t)) {
          const handler = require('./commands_handler')(botInstance);
          await handler(msg);
          return;
        }
        // Request coins (with or without amount)
        let m;
        if ((m = t.match(/^\/requestcoins(?:@\w+)?(?:\s+(.+))?$/i))) {
          const handler = require('./request_handler')(botInstance);
          await handler(msg, m);
          return;
        }
        if ((m = t.match(/^\/request\s+coins(?:@\w+)?(?:\s+(.+))?$/i))) {
          const handler = require('./request_handler')(botInstance);
          await handler(msg, m);
          return;
        }
        // Admin commands fallback
        if ((m = t.match(/^\/givecoins(?:@\w+)?\s+(.+)/i)) || (m = t.match(/^\/takecoins(?:@\w+)?\s+(.+)/i)) || (m = t.match(/^\/clearalldata(?:@\w+)?(?:\s+(.+))?$/i))) {
          const handler = require('./admin_handler')(botInstance);
          await handler(msg, m);
          return;
        }
      } catch (_) {
        // ignore and fall through
      }
      // If it's some other command, skip token analysis
      return;
    }
    
    // Check if it's a valid token address
    const tokenAddressRegex = /^[A-Za-z0-9]{32,44}$/;
    if (!text || !tokenAddressRegex.test(text)) {
      return;
    }
    
    console.log(`User ${userId} analyzing token: ${text}`);
    
    try {
      // Get token data from Solana Tracker
      const tokenData = await botInstance.solanatracker.getTokenData(text);
      
      if (!tokenData) {
        botInstance.bot.sendMessage(chatId, '❌ Unable to fetch token data. Please try again.', {
          reply_markup: {
            inline_keyboard: [[{ text: '🔁 Try Again', callback_data: `retry_${text}` }]]
          }
        });
        return;
      }
      
      console.log('Solana Tracker result: Success');
      console.log('Using token data:', JSON.stringify(tokenData, null, 2));
      
      // Check if user owns this token and calculate P&L
      let userPosition = null;
      let pnlDisplay = '';
      try {
        console.log(`Checking portfolio for user ${userId} and token ${text}`);
        const portfolio = await botInstance.tradingService.getPortfolio(userId);
        console.log('Portfolio retrieved:', JSON.stringify(portfolio, null, 2));
        
        if (portfolio && portfolio.positions && portfolio.positions[text]) {
          userPosition = portfolio.positions[text];
          console.log('User position found:', JSON.stringify(userPosition, null, 2));
          
          const currentPrice = tokenData.pools && tokenData.pools[0] ? tokenData.pools[0].price.usd : 0;
          const pnl = userPosition.pnl || 0;
          const pnlPercentage = userPosition.pnlPercentage || 0;
          const pnlEmoji = pnl >= 0 ? '🟢' : '🔴';
          
          pnlDisplay = `\n💼 **Your Position**\n`;
          pnlDisplay += `• Amount: ${(userPosition.totalAmount || 0).toFixed(2)} ${tokenData.token.symbol || 'tokens'}\n`;
          pnlDisplay += `• Avg Price: $${(userPosition.averagePrice || 0).toFixed(8)}\n`;
          pnlDisplay += `• Current Price: $${currentPrice.toFixed(8)}\n`;
          pnlDisplay += `• Current Value: $${(userPosition.currentValue || 0).toFixed(2)}\n`;
          const coinsInvested = Math.max(0, Math.floor((userPosition.totalInvested || 0) * 1000));
          pnlDisplay += `• CAAQIL Coins Invested: ${coinsInvested.toLocaleString()}\n`;
          pnlDisplay += `• P&L: ${pnlEmoji} $${pnl.toFixed(2)} (${pnlPercentage.toFixed(2)}%)\n`;
          
          console.log('P&L display created:', pnlDisplay);
        } else {
          console.log('No position found for this token');
        }
      } catch (error) {
        console.log('Error checking user position:', error.message);
        console.error('Full error:', error);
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
      analysisMessage += `📍 **Address:** \`${text}\`\n`;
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
      
      // Add P&L display if user owns the token
      analysisMessage += pnlDisplay;

      // Add user rank risk and max buy info
      try {
        const user = await botInstance.tradingService.db.getUser(userId);
        const rankInfo = await botInstance.tradingService.db.getUserRankInfo(userId);
        const rankRiskPercent = rankInfo && typeof rankInfo.riskPercent === 'number' ? rankInfo.riskPercent : 1;
        const maxCoinsPerTradeByRisk = Math.floor((user.coins || 0) * (rankRiskPercent / 100));
        analysisMessage += `\n👤 **Your Limits**\n`;
        analysisMessage += `• Rank: ${user.rank}\n`;
        analysisMessage += `• Coins: ${user.coins.toFixed(2)}\n`;
        analysisMessage += `• Risk % (Rank): ${rankRiskPercent}%\n`;
        analysisMessage += `• Max Buy (Risk-limited): ${maxCoinsPerTradeByRisk.toLocaleString()} coins This time\n`;
      } catch (e) {
        // silent
      }
      
      // Create dynamic keyboard based on whether user owns the token
      let keyboard;
      // Compute rank-based allowed buy percents
      const userForButtons = await botInstance.tradingService.db.getUser(userId);
      const rankInfoForButtons = await botInstance.tradingService.db.getUserRankInfo(userId);
      const rankRiskPercentForButtons = rankInfoForButtons && typeof rankInfoForButtons.riskPercent === 'number' ? rankInfoForButtons.riskPercent : 1;
      const availablePercents = [1, 2, 5, 10, 25, 50].filter(p => p <= rankRiskPercentForButtons);
      const tokenAddrForButtons = text;

      if (userPosition) {
        // User owns this token - hide buy buttons, show only sell options
        const totalAmount = userPosition.totalAmount || 0;
        const currentValue = userPosition.currentValue || (totalAmount * userPosition.currentPrice);
        const sell25Value = currentValue * 0.25;
        const sell50Value = currentValue * 0.5;
        const sell25Amount = (sell25Value / userPosition.currentPrice).toFixed(0);
        const sell50Amount = (sell50Value / userPosition.currentPrice).toFixed(0);

        keyboard = {
          inline_keyboard: [
            [
              { text: '🔄 Refresh', callback_data: `refresh_${text}` }
            ],
            [
              { text: `💸 Sell 25% (${sell25Amount})`, callback_data: `sell_${text}_25` },
              { text: `💸 Sell 50% (${sell50Amount})`, callback_data: `sell_${text}_50` },
              { text: `💸 Sell All (${totalAmount.toFixed(0)})`, callback_data: `sell_${text}_all` }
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
        const buyRows = [];
        if (availablePercents.length > 0) {
          const row1 = availablePercents.slice(0, 3).map(p => ({ text: `📊 Buy ${p}%`, callback_data: `buy_${tokenAddrForButtons}_${p}_percent` }));
          const row2 = availablePercents.slice(3, 6).map(p => ({ text: `📊 Buy ${p}%`, callback_data: `buy_${tokenAddrForButtons}_${p}_percent` }));
          if (row1.length) buyRows.push(row1);
          if (row2.length) buyRows.push(row2);
        }
        // Always include a Buy Risk Limit button
        buyRows.push([{ text: `🛡️ Buy Risk Limit (${rankRiskPercentForButtons}%)`, callback_data: `buy_${tokenAddrForButtons}_${rankRiskPercentForButtons}_percent` }]);

        keyboard = {
          inline_keyboard: [
            [
              { text: '🔄 Refresh', callback_data: `refresh_${text}` }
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
      
      botInstance.bot.sendMessage(chatId, analysisMessage, { 
        parse_mode: 'Markdown',
        reply_markup: keyboard
      });
      
    } catch (error) {
      console.error('Error analyzing token:', error);
      botInstance.bot.sendMessage(chatId, '❌ Error analyzing token. Please try again.');
    }
  };
};

