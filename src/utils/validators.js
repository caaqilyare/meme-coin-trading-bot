class Validators {
  // Validate Solana token address
  static isValidTokenAddress(address) {
    if (!address || typeof address !== 'string') {
      return false;
    }
    
    // Solana addresses are base58 encoded and typically 32-44 characters
    const base58Regex = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
    return base58Regex.test(address);
  }

  // Validate SOL amount
  static isValidSolAmount(amount) {
    const num = parseFloat(amount);
    return !isNaN(num) && num > 0 && num <= 1000; // Max 1000 SOL
  }

  // Validate token amount
  static isValidTokenAmount(amount) {
    const num = parseFloat(amount);
    return !isNaN(num) && num > 0;
  }

  // Validate price
  static isValidPrice(price) {
    const num = parseFloat(price);
    return !isNaN(num) && num >= 0;
  }

  // Validate user ID
  static isValidUserId(userId) {
    return userId && typeof userId === 'number' && userId > 0;
  }

  // Validate chat ID
  static isValidChatId(chatId) {
    return chatId && typeof chatId === 'number';
  }

  // Validate points amount
  static isValidPointsAmount(amount) {
    const num = parseInt(amount);
    return !isNaN(num) && num > 0 && num <= 10000; // Max 10000 points
  }

  // Validate trade action
  static isValidTradeAction(action) {
    const validActions = ['buy', 'sell', 'hold'];
    return validActions.includes(action.toLowerCase());
  }

  // Validate risk level
  static isValidRiskLevel(level) {
    const validLevels = ['low', 'medium', 'high'];
    return validLevels.includes(level.toLowerCase());
  }

  // Validate recommendation
  static isValidRecommendation(rec) {
    const validRecs = ['STRONG_BUY', 'BUY', 'WEAK_BUY', 'HOLD', 'WEAK_SELL', 'SELL'];
    return validRecs.includes(rec);
  }

  // Sanitize string input
  static sanitizeString(input) {
    if (typeof input !== 'string') {
      return '';
    }
    
    return input
      .trim()
      .replace(/[<>]/g, '') // Remove potential HTML tags
      .substring(0, 1000); // Limit length
  }

  // Validate email format
  static isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  // Validate URL format
  static isValidUrl(url) {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  // Validate JSON string
  static isValidJson(str) {
    try {
      JSON.parse(str);
      return true;
    } catch {
      return false;
    }
  }

  // Validate date string
  static isValidDate(dateString) {
    const date = new Date(dateString);
    return date instanceof Date && !isNaN(date);
  }

  // Validate numeric range
  static isInRange(value, min, max) {
    const num = parseFloat(value);
    return !isNaN(num) && num >= min && num <= max;
  }

  // Validate percentage
  static isValidPercentage(value) {
    const num = parseFloat(value);
    return !isNaN(num) && num >= 0 && num <= 100;
  }

  // Validate market cap
  static isValidMarketCap(marketCap) {
    const num = parseFloat(marketCap);
    return !isNaN(num) && num >= 0 && num <= 1000000000000; // Max 1 trillion
  }

  // Validate trading volume
  static isValidVolume(volume) {
    const num = parseFloat(volume);
    return !isNaN(num) && num >= 0;
  }

  // Validate holder count
  static isValidHolderCount(count) {
    const num = parseInt(count);
    return !isNaN(num) && num >= 0 && num <= 10000000; // Max 10 million holders
  }

  // Validate risk score
  static isValidRiskScore(score) {
    const num = parseInt(score);
    return !isNaN(num) && num >= 0 && num <= 10;
  }

  // Validate recommendation score
  static isValidRecommendationScore(score) {
    const num = parseInt(score);
    return !isNaN(num) && num >= -10 && num <= 10;
  }

  // Validate wallet address
  static isValidWalletAddress(address) {
    if (!address || typeof address !== 'string') {
      return false;
    }
    
    // Solana wallet addresses are base58 encoded
    const base58Regex = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
    return base58Regex.test(address);
  }

  // Validate transaction hash
  static isValidTransactionHash(hash) {
    if (!hash || typeof hash !== 'string') {
      return false;
    }
    
    // Solana transaction hashes are base58 encoded
    const base58Regex = /^[1-9A-HJ-NP-Za-km-z]{80,90}$/;
    return base58Regex.test(hash);
  }

  // Validate API response
  static isValidApiResponse(response) {
    return response && 
           typeof response === 'object' && 
           response !== null && 
           !Array.isArray(response);
  }

  // Validate token data structure
  static isValidTokenData(tokenData) {
    return tokenData && 
           tokenData.token && 
           typeof tokenData.token === 'object' &&
           tokenData.token.name &&
           tokenData.token.symbol;
  }

  // Validate pool data structure
  static isValidPoolData(poolData) {
    return poolData && 
           typeof poolData === 'object' &&
           poolData.price &&
           typeof poolData.price === 'object' &&
           poolData.price.usd !== undefined;
  }

  // Validate risk data structure
  static isValidRiskData(riskData) {
    return riskData && 
           typeof riskData === 'object' &&
           typeof riskData.score === 'number' &&
           typeof riskData.rugged === 'boolean';
  }
}

module.exports = Validators;
