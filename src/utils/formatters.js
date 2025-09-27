const moment = require('moment');

class MessageFormatters {
  // Format token analysis message
  static formatTokenAnalysis(tokenData) {
    if (!tokenData || !tokenData.token) {
      return "❌ Unable to fetch token information";
    }

    const { token, pools, events, risk, buys, sells, txns, holders } = tokenData;
    const pool = pools && pools.length > 0 ? pools[0] : null;
    
    let message = `🔍 **Token Analysis Report**\n\n`;
    
    // Basic Token Info
    message += `📊 **Token Information**\n`;
    message += `• Name: ${token.name}\n`;
    message += `• Symbol: ${token.symbol}\n`;
    message += `• Mint: \`${token.mint}\`\n`;
    message += `• Decimals: ${token.decimals}\n`;
    message += `• Created: ${token.creation ? new Date(token.creation.created_time * 1000).toLocaleString() : 'N/A'}\n`;
    message += `• Creator: \`${token.creation ? token.creation.creator : 'N/A'}\`\n\n`;

    // Market Data
    if (pool) {
      message += `💰 **Market Data**\n`;
      message += `• Price: $${pool.price ? pool.price.usd.toFixed(8) : 'N/A'}\n`;
      message += `• Market Cap: $${pool.marketCap ? pool.marketCap.usd.toLocaleString() : 'N/A'}\n`;
      message += `• Liquidity: $${pool.liquidity ? pool.liquidity.usd.toLocaleString() : 'N/A'}\n`;
      message += `• Token Supply: ${pool.tokenSupply ? pool.tokenSupply.toLocaleString() : 'N/A'}\n`;
      message += `• LP Burn: ${pool.lpBurn}%\n`;
      message += `• Curve %: ${pool.curvePercentage ? pool.curvePercentage.toFixed(2) : 'N/A'}%\n\n`;
    }

    // Trading Activity
    message += `📈 **Trading Activity**\n`;
    message += `• Total Buys: ${buys || 0}\n`;
    message += `• Total Sells: ${sells || 0}\n`;
    message += `• Total Transactions: ${txns || 0}\n`;
    message += `• Holders: ${holders || 0}\n`;
    if (pool && pool.txns) {
      message += `• 24h Volume: $${pool.txns.volume24h ? pool.txns.volume24h.toLocaleString() : 'N/A'}\n`;
    }
    message += `\n`;

    // Price Performance
    if (events) {
      message += `📊 **Price Performance**\n`;
      const timeframes = ['1m', '5m', '15m', '30m', '1h', '2h', '3h', '4h', '5h', '6h', '12h', '24h'];
      timeframes.forEach(tf => {
        if (events[tf] && events[tf].priceChangePercentage !== undefined) {
          const change = events[tf].priceChangePercentage;
          const emoji = change >= 0 ? '🟢' : '🔴';
          message += `• ${tf}: ${emoji} ${change.toFixed(2)}%\n`;
        }
      });
      message += `\n`;
    }

    // Risk Analysis
    if (risk) {
      message += `⚠️ **Risk Analysis**\n`;
      message += `• Risk Score: ${risk.score}/10\n`;
      message += `• Rugged: ${risk.rugged ? '🚨 YES' : '✅ NO'}\n`;
      message += `• Top 10 Holders: ${risk.top10 ? risk.top10.toFixed(2) + '%' : 'N/A'}\n`;
      message += `• Dev Holdings: ${risk.dev ? risk.dev.percentage.toFixed(2) + '%' : '0%'}\n`;
      
      if (risk.risks && risk.risks.length > 0) {
        message += `\n🚨 **Risk Warnings:**\n`;
        risk.risks.forEach(riskItem => {
          const emoji = riskItem.level === 'danger' ? '🔴' : riskItem.level === 'warning' ? '🟡' : '🟢';
          message += `${emoji} ${riskItem.name}: ${riskItem.description}\n`;
        });
      }
      message += `\n`;
    }

    return message;
  }

  // Format buy recommendation
  static formatRecommendation(recommendation) {
    const { recommendation: rec, score, reasons, warnings } = recommendation;
    
    let message = `🎯 **BUY RECOMMENDATION**\n\n`;
    
    // Recommendation with emoji
    const emojiMap = {
      'STRONG_BUY': '🟢🟢🟢',
      'BUY': '🟢🟢',
      'WEAK_BUY': '🟡🟢',
      'HOLD': '🟡',
      'WEAK_SELL': '🟡🔴',
      'SELL': '🔴🔴',
      'UNKNOWN': '❓'
    };
    
    message += `${emojiMap[rec] || '❓'} **${rec.replace('_', ' ')}** (Score: ${score})\n\n`;
    
    if (reasons.length > 0) {
      message += `✅ **Positive Factors:**\n`;
      reasons.forEach(reason => message += `• ${reason}\n`);
      message += `\n`;
    }
    
    if (warnings.length > 0) {
      message += `⚠️ **Risk Factors:**\n`;
      warnings.forEach(warning => message += `• ${warning}\n`);
      message += `\n`;
    }
    
    // Overall assessment
    if (rec === 'STRONG_BUY' || rec === 'BUY') {
      message += `💡 **Recommendation:** Consider buying this token. The analysis shows positive indicators.\n`;
    } else if (rec === 'WEAK_BUY') {
      message += `💡 **Recommendation:** Cautious buy. Monitor closely and consider position sizing.\n`;
    } else if (rec === 'HOLD') {
      message += `💡 **Recommendation:** Hold if you already own, avoid new positions.\n`;
    } else if (rec === 'WEAK_SELL' || rec === 'SELL') {
      message += `💡 **Recommendation:** Avoid this token. Consider selling if you hold it.\n`;
    } else {
      message += `💡 **Recommendation:** Unable to provide recommendation due to insufficient data.\n`;
    }
    
    return message;
  }

  // Format trade success message
  static formatTradeSuccess(trade, user, newRank) {
    const pnlEmoji = trade.pnl > 0 ? '🟢' : trade.pnl < 0 ? '🔴' : '⚪';
    const pnlSign = trade.pnl > 0 ? '+' : '';
    
    return `╔══════════════════════════════════════╗\n` +
      `║  🎉 TRADE EXECUTED! 🎉              ║\n` +
      `╚══════════════════════════════════════╝\n\n` +
      `┌─────────────────────────────────────┐\n` +
      `│  🚀 **${trade.tokenSymbol}** - ${trade.tokenName.padEnd(15)} │\n` +
      `└─────────────────────────────────────┘\n\n` +
      `┌─────────────────────────────────────┐\n` +
      `│  💰 **TRADE DETAILS** 💰           │\n` +
      `├─────────────────────────────────────┤\n` +
      `│  💵 Investment: ${trade.solAmount} SOL ($${(trade.solAmount * 200).toFixed(2)})${' '.repeat(8)} │\n` +
      `│  🪙 Tokens: ${trade.amount.toFixed(6).padEnd(20)} │\n` +
      `│  📈 Entry Price: $${trade.price.toFixed(8).padEnd(15)} │\n` +
      `│  💰 Position Value: $${(trade.amount * trade.price).toFixed(2).padEnd(12)} │\n` +
      `└─────────────────────────────────────┘\n\n` +
      `┌─────────────────────────────────────┐\n` +
      `│  🏆 **POINTS & RANKING** 🏆        │\n` +
      `├─────────────────────────────────────┤\n` +
      `│  💎 Points Earned: -100 points!${' '.repeat(8)} │\n` +
      `│  🎯 New Rank: ${newRank.name.padEnd(18)} │\n` +
      `│  📊 Progress: ${newRank.progress}% to next rank${' '.repeat(5)} │\n` +
      `└─────────────────────────────────────┘\n\n` +
      `💡 **Simulation Mode** - No real money involved!\n` +
      `🎮 Use /listtokens to view all your positions!`;
  }

  // Format list tokens message
  static formatListTokens(activeTrades, tokenDataMap) {
    if (activeTrades.length === 0) {
      return `🔄 **Active Trades**\n\n` +
        `No active trades found.\n\n` +
        `Use /starttrade to start a new trade!`;
    }

    let message = `╔══════════════════════════════════════╗\n` +
      `║  🔄 ACTIVE TRADES 🔄                ║\n` +
      `╚══════════════════════════════════════╝\n\n`;
    
    activeTrades.forEach((trade, index) => {
      const tokenData = tokenDataMap[trade.tokenAddress];
      const currentPrice = tokenData?.pools?.[0]?.price?.usd || 0;
      const currentPnl = (currentPrice - trade.price) * trade.amount;
      const currentPnlPercent = trade.price > 0 ? ((currentPrice - trade.price) / trade.price) * 100 : 0;
      
      const pnlEmoji = currentPnl > 0 ? '🟢' : currentPnl < 0 ? '🔴' : '⚪';
      const pnlSign = currentPnl > 0 ? '+' : '';
      
      const currentMarketCap = tokenData?.pools?.[0]?.marketCap?.usd || 0;
      const entryMarketCap = (tokenData?.pools?.[0]?.tokenSupply ? 
        tokenData.pools[0].tokenSupply / Math.pow(10, tokenData.pools[0].decimals || 6) : 0) * trade.price;
      
      message += `┌─────────────────────────────────────┐\n`;
      message += `│  ${index + 1}. ${pnlEmoji} **${trade.tokenSymbol}** ${' '.repeat(20 - trade.tokenSymbol.length)} │\n`;
      message += `├─────────────────────────────────────┤\n`;
      message += `│  📊 Action: ${trade.action.toUpperCase().padEnd(20)} │\n`;
      message += `│  🪙 Amount: ${trade.amount.toFixed(6).padEnd(18)} tokens │\n`;
      message += `│  📊 Entry Market Cap: $${entryMarketCap.toLocaleString().padEnd(10)} │\n`;
      message += `│  📊 Current Market Cap: $${currentMarketCap.toLocaleString().padEnd(8)} │\n`;
      message += `│  ${pnlEmoji} P&L: ${pnlSign}$${currentPnl.toFixed(2).padEnd(16)} (${pnlSign}${currentPnlPercent.toFixed(1)}%) │\n`;
      message += `│  💰 Value: $${(trade.amount * currentPrice).toFixed(2).padEnd(18)} │\n`;
      message += `│  🕐 Started: ${moment(trade.createdAt).format('MMM DD, HH:mm').padEnd(15)} │\n`;
      message += `└─────────────────────────────────────┘\n\n`;
    });

    return message;
  }

  // Format user stats
  static formatUserStats(user) {
    const winRate = user.totalTrades > 0 ? 
      (user.totalWins / user.totalTrades * 100).toFixed(1) : 0;

    return `👤 **User Statistics**\n\n` +
      `📊 **Trading Stats**\n` +
      `• Total Trades: ${user.totalTrades || 0}\n` +
      `• Wins: ${user.totalWins || 0}\n` +
      `• Losses: ${user.totalLosses || 0}\n` +
      `• Win Rate: ${winRate}%\n` +
      `• Total P&L: $${(user.totalPnL || 0).toFixed(2)}\n\n` +
      `🏆 **Ranking**\n` +
      `• Current Rank: ${user.rank || 'Newcomer'}\n` +
      `• Points: ${user.points || 0}\n` +
      `• Next Rank: ${user.nextRank || 'N/A'}\n`;
  }
}

module.exports = MessageFormatters;
