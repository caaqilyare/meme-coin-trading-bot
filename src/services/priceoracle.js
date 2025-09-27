const fetch = require('node-fetch');
const logger = require('../utils/logger');

class PriceOracle {
  constructor() {
    this.oracles = [
      {
        name: 'Jupiter',
        url: 'https://price.jup.ag/v4/price',
        getPrice: this.getJupiterPrice.bind(this)
      },
      {
        name: 'CoinGecko',
        url: 'https://api.coingecko.com/api/v3/simple/token_price/solana',
        getPrice: this.getCoinGeckoPrice.bind(this)
      },
      {
        name: 'Birdeye',
        url: 'https://public-api.birdeye.so/public/v1/tokenlist',
        getPrice: this.getBirdeyePrice.bind(this)
      }
    ];
  }

  async getTokenPrice(tokenAddress) {
    for (const oracle of this.oracles) {
      try {
        const price = await oracle.getPrice(tokenAddress);
        if (price && price > 0) {
          logger.api(oracle.name, 'price', 'success', 0, { tokenAddress, price });
          return {
            price,
            source: oracle.name,
            timestamp: Date.now()
          };
        }
      } catch (error) {
        logger.warn(`Price oracle ${oracle.name} failed`, { tokenAddress, error: error.message });
        continue;
      }
    }
    
    logger.error('All price oracles failed', { tokenAddress });
    return null;
  }

  async getJupiterPrice(tokenAddress) {
    const response = await fetch(`https://price.jup.ag/v4/price?ids=${tokenAddress}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      timeout: 10000
    });
    
    if (!response.ok) {
      throw new Error(`Jupiter API error: ${response.status}`);
    }
    
    const data = await response.json();
    if (data.data && data.data[tokenAddress]) {
      return data.data[tokenAddress].price;
    }
    
    throw new Error('Token not found in Jupiter API');
  }

  async getCoinGeckoPrice(tokenAddress) {
    const response = await fetch(`https://api.coingecko.com/api/v3/simple/token_price/solana?contract_addresses=${tokenAddress}&vs_currencies=usd`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      timeout: 10000
    });
    
    if (!response.ok) {
      throw new Error(`CoinGecko API error: ${response.status}`);
    }
    
    const data = await response.json();
    if (data[tokenAddress] && data[tokenAddress].usd) {
      return data[tokenAddress].usd;
    }
    
    throw new Error('Token not found in CoinGecko API');
  }

  async getBirdeyePrice(tokenAddress) {
    const response = await fetch(`https://public-api.birdeye.so/public/v1/tokenlist?address=${tokenAddress}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      timeout: 10000
    });
    
    if (!response.ok) {
      throw new Error(`Birdeye API error: ${response.status}`);
    }
    
    const data = await response.json();
    if (data.data && data.data.items && data.data.items.length > 0) {
      return data.data.items[0].price;
    }
    
    throw new Error('Token not found in Birdeye API');
  }

  async getMultipleTokenPrices(tokenAddresses) {
    const prices = {};
    
    for (const address of tokenAddresses) {
      try {
        const priceData = await this.getTokenPrice(address);
        if (priceData) {
          prices[address] = priceData;
        }
      } catch (error) {
        logger.warn(`Failed to get price for ${address}`, { error: error.message });
      }
    }
    
    return prices;
  }

  async getPriceHistory(tokenAddress, days = 7) {
    try {
      const response = await fetch(`https://api.coingecko.com/api/v3/coins/solana/contract/${tokenAddress}/market_chart?vs_currency=usd&days=${days}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        timeout: 15000
      });
      
      if (!response.ok) {
        throw new Error(`CoinGecko history API error: ${response.status}`);
      }
      
      const data = await response.json();
      return {
        prices: data.prices || [],
        marketCaps: data.market_caps || [],
        volumes: data.total_volumes || []
      };
    } catch (error) {
      logger.warn('Failed to get price history', { tokenAddress, error: error.message });
      return null;
    }
  }

  async getMarketData(tokenAddress) {
    try {
      const response = await fetch(`https://api.coingecko.com/api/v3/coins/solana/contract/${tokenAddress}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        timeout: 15000
      });
      
      if (!response.ok) {
        throw new Error(`CoinGecko market data API error: ${response.status}`);
      }
      
      const data = await response.json();
      return {
        marketCap: data.market_data?.market_cap?.usd || 0,
        totalVolume: data.market_data?.total_volume?.usd || 0,
        priceChange24h: data.market_data?.price_change_percentage_24h || 0,
        priceChange7d: data.market_data?.price_change_percentage_7d || 0,
        priceChange30d: data.market_data?.price_change_percentage_30d || 0,
        circulatingSupply: data.market_data?.circulating_supply || 0,
        totalSupply: data.market_data?.total_supply || 0,
        maxSupply: data.market_data?.max_supply || 0
      };
    } catch (error) {
      logger.warn('Failed to get market data', { tokenAddress, error: error.message });
      return null;
    }
  }

  // Calculate price change percentage
  calculatePriceChange(currentPrice, previousPrice) {
    if (!previousPrice || previousPrice === 0) {
      return 0;
    }
    
    return ((currentPrice - previousPrice) / previousPrice) * 100;
  }

  // Calculate market cap
  calculateMarketCap(price, totalSupply, decimals = 6) {
    const adjustedSupply = totalSupply / Math.pow(10, decimals);
    return price * adjustedSupply;
  }

  // Calculate price volatility
  calculateVolatility(prices) {
    if (!prices || prices.length < 2) {
      return 0;
    }
    
    const returns = [];
    for (let i = 1; i < prices.length; i++) {
      const returnRate = (prices[i] - prices[i - 1]) / prices[i - 1];
      returns.push(returnRate);
    }
    
    const mean = returns.reduce((sum, ret) => sum + ret, 0) / returns.length;
    const variance = returns.reduce((sum, ret) => sum + Math.pow(ret - mean, 2), 0) / returns.length;
    
    return Math.sqrt(variance) * 100; // Return as percentage
  }
}

module.exports = PriceOracle;
