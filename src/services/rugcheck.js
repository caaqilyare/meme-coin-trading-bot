const axios = require('axios');

class RugCheckAPI {
  constructor() {
    this.baseURL = 'https://api.rugcheck.xyz/v1/tokens';
  }

  async getTokenReport(tokenAddress) {
    try {
      const response = await axios.get(`${this.baseURL}/${tokenAddress}/report`);
      return response.data;
    } catch (error) {
      console.error('Error fetching token report:', error.message);
      return null;
    }
  }

  formatTokenInfo(tokenData) {
    if (!tokenData) {
      return "❌ Unable to fetch token information";
    }

    const { tokenMeta, token, topHolders, markets, price, rugged, score, totalHolders } = tokenData;
    
    let message = `🔍 **Token Analysis Report**\n\n`;
    
    // Basic Info
    message += `📊 **Basic Information**\n`;
    message += `• Name: ${tokenMeta.name}\n`;
    message += `• Symbol: ${tokenMeta.symbol}\n`;
    message += `• Price: $${price ? price.toFixed(8) : 'N/A'}\n`;
    message += `• Supply: ${token.supply ? (token.supply / Math.pow(10, token.decimals)).toLocaleString() : 'N/A'}\n`;
    message += `• Holders: ${totalHolders || 'N/A'}\n\n`;

    // Risk Assessment
    message += `⚠️ **Risk Assessment**\n`;
    message += `• RugCheck Score: ${score}/10\n`;
    message += `• Rugged: ${rugged ? '🚨 YES' : '✅ NO'}\n`;
    message += `• Mint Authority: ${token.mintAuthority ? '🚨 YES' : '✅ NO'}\n`;
    message += `• Freeze Authority: ${token.freezeAuthority ? '🚨 YES' : '✅ NO'}\n\n`;

    // Top Holders
    if (topHolders && topHolders.length > 0) {
      message += `👥 **Top Holders**\n`;
      topHolders.slice(0, 5).forEach((holder, index) => {
        const percentage = holder.pct ? holder.pct.toFixed(2) : '0.00';
        const isInsider = holder.insider ? '🔴' : '🟢';
        message += `${index + 1}. ${isInsider} ${percentage}% (${holder.uiAmountString})\n`;
      });
      message += `\n`;
    }

    // Market Info
    if (markets && markets.length > 0) {
      const market = markets[0];
      message += `💱 **Market Information**\n`;
      message += `• Liquidity: $${market.lp ? market.lp.lpLockedUSD.toFixed(2) : 'N/A'}\n`;
      message += `• Market Type: ${market.marketType || 'N/A'}\n`;
      if (market.lp) {
        message += `• Base Price: $${market.lp.basePrice ? market.lp.basePrice.toFixed(8) : 'N/A'}\n`;
        message += `• Quote Price: $${market.lp.quotePrice ? market.lp.quotePrice.toFixed(2) : 'N/A'}\n`;
      }
      message += `\n`;
    }

    // Risk Warnings
    const warnings = [];
    if (rugged) warnings.push("🚨 Token has been rugged!");
    if (token.mintAuthority) warnings.push("🚨 Mint authority still exists!");
    if (token.freezeAuthority) warnings.push("🚨 Freeze authority exists!");
    if (score < 3) warnings.push("⚠️ Very low RugCheck score!");
    if (topHolders && topHolders.length > 0) {
      const topHolderPercentage = topHolders[0].pct || 0;
      if (topHolderPercentage > 50) warnings.push("⚠️ Top holder owns more than 50%!");
    }

    if (warnings.length > 0) {
      message += `⚠️ **Warnings**\n`;
      warnings.forEach(warning => message += `${warning}\n`);
    } else {
      message += `✅ **No major risks detected**\n`;
    }

    return message;
  }

  getRiskLevel(tokenData) {
    if (!tokenData) return 'UNKNOWN';
    
    const { rugged, score, token } = tokenData;
    let riskScore = 0;
    
    if (rugged) riskScore += 4;
    if (token.mintAuthority) riskScore += 2;
    if (token.freezeAuthority) riskScore += 2;
    if (score < 3) riskScore += 3;
    else if (score < 5) riskScore += 2;
    else if (score < 7) riskScore += 1;
    
    if (tokenData.topHolders && tokenData.topHolders.length > 0) {
      const topHolderPercentage = tokenData.topHolders[0].pct || 0;
      if (topHolderPercentage > 50) riskScore += 2;
      else if (topHolderPercentage > 30) riskScore += 1;
    }
    
    if (riskScore >= 6) return 'HIGH';
    if (riskScore >= 3) return 'MEDIUM';
    return 'LOW';
  }
}

module.exports = RugCheckAPI;
