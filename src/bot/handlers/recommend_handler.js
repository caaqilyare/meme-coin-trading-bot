module.exports = (botInstance) => {
  return async (msg, match) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const tokenAddress = match[1];
    
    try {
      // Get token data from Solana Tracker
      const tokenData = await botInstance.solanatracker.getTokenData(tokenAddress);
      
      if (!tokenData) {
        botInstance.bot.sendMessage(chatId, '❌ Unable to fetch token data. Please check the address and try again.');
        return;
      }
      
      // Get RugCheck data as fallback
      const rugCheckData = await botInstance.rugCheck.getTokenReport(tokenAddress);
      
      // Convert RugCheck data to expected format if Solana Tracker fails
      if (!tokenData && rugCheckData) {
        const convertedData = {
          token: {
            name: rugCheckData.name || 'Unknown',
            symbol: rugCheckData.symbol || 'Unknown',
            mint: tokenAddress,
            decimals: 6,
            supply: 1000000000
          },
          pools: [{
            price: { usd: rugCheckData.price || 0.00001 },
            marketCap: { usd: rugCheckData.marketCap || 0 },
            liquidity: { usd: rugCheckData.liquidity || 0 }
          }],
          holders: rugCheckData.holders || 0,
          risk: {
            score: rugCheckData.riskScore || 5,
            rugged: rugCheckData.isRug || false,
            top10: rugCheckData.top10Holders || 50
          }
        };
        
        // Use converted data
        Object.assign(tokenData, convertedData);
      }
      
      // Recommendation logic
      let recommendation = 'HOLD';
      let confidence = 'Medium';
      let reason = '';
      
      const marketCap = tokenData.pools[0].marketCap.usd;
      const liquidity = tokenData.pools[0].liquidity.usd;
      const riskScore = tokenData.risk.score;
      
      if (marketCap > 1000000 && liquidity > 100000 && riskScore < 3) {
        recommendation = 'BUY';
        confidence = 'High';
        reason = 'Strong fundamentals, good liquidity, low risk';
      } else if (marketCap > 500000 && liquidity > 50000 && riskScore < 5) {
        recommendation = 'BUY';
        confidence = 'Medium';
        reason = 'Decent fundamentals, moderate risk';
      } else if (riskScore > 7 || tokenData.risk.rugged) {
        recommendation = 'SELL';
        confidence = 'High';
        reason = 'High risk or potential rug pull';
      } else if (marketCap < 100000 || liquidity < 10000) {
        recommendation = 'AVOID';
        confidence = 'High';
        reason = 'Low market cap and liquidity';
      }
      
      const emoji = recommendation === 'BUY' ? '🟢' : recommendation === 'SELL' ? '🔴' : recommendation === 'AVOID' ? '🚫' : '🟡';
      
      const message = `🎯 **AI Recommendation**\n\n` +
        `${emoji} **${recommendation}** (${confidence} Confidence)\n\n` +
        `📊 **Analysis**\n` +
        `• Market Cap: $${marketCap.toLocaleString()}\n` +
        `• Liquidity: $${liquidity.toLocaleString()}\n` +
        `• Risk Score: ${riskScore}/10\n` +
        `• Holders: ${tokenData.holders}\n\n` +
        `💡 **Reason**: ${reason}\n\n` +
        `⚠️ **Disclaimer**: This is not financial advice. Always do your own research!`;
      
      botInstance.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Error getting recommendation:', error);
      botInstance.bot.sendMessage(chatId, '❌ Error getting recommendation. Please try again.');
    }
  };
};

