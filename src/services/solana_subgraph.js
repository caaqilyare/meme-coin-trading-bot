const fetch = require('node-fetch');
const config = require('../config/config');

class SolanaSubgraphAPI {
  constructor() {
    // Minimal, fast sources per requirements
    this.dataSources = {
      fluxbeam: 'https://data.fluxbeam.xyz/tokens',
      rugcheck: config.RUGCHECK_API_URL
    };
  }

  async getTokenData(tokenAddress) {
    try {
      console.log(`🔍 Fetching token data (RugCheck + FluxBeam) for: ${tokenAddress}`);

      const [rug, fluxPrice] = await Promise.all([
        this.fetchRugCheckData(tokenAddress),
        this.fetchFluxBeamFastPrice(tokenAddress)
      ]);

      if (!rug && !fluxPrice) return null;

      return this.combineRugcheckFluxbeam(rug?.rugcheckData || null, fluxPrice, tokenAddress);
    } catch (error) {
      console.error('Error fetching comprehensive token data:', error.message);
      return null;
    }
  }

  async fetchRugCheckData(tokenAddress) {
    try {
      console.log(`🔍 Fetching RugCheck data for: ${tokenAddress}`);
      const response = await fetch(`${this.dataSources.rugcheck}/${tokenAddress}/report`, {
        headers: { 
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'application/json'
        }
      });
      
    //  console.log(`RugCheck response status: ${response.status}`);
      
      if (response.ok) {
        const data = await response.json();
       // console.log('RugCheck data received:', JSON.stringify(data, null, 2));
        return {
          source: 'RugCheck',
          rugcheckData: data,
          timestamp: Date.now()
        };
      } else {
        console.log('RugCheck API error:', response.status, response.statusText);
      }
    } catch (error) {
      console.log('RugCheck failed:', error.message);
    }
    return null;
  }

  async fetchFluxBeamFastPrice(tokenAddress) {
    try {
      const url = `${this.dataSources.fluxbeam}/${tokenAddress}/price`;
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/plain,application/json'
        }
      });
      if (!response.ok) return null;
      const text = await response.text();
      const price = parseFloat(text);
      if (isNaN(price)) return null;
      return { source: 'FluxBeam', price, timestamp: Date.now() };
    } catch (e) {
      return null;
    }
  }

  combineRugcheckFluxbeam(rugcheckData, fluxPriceObj, tokenAddress) {
    const name = rugcheckData?.tokenMeta?.name || rugcheckData?.token?.name || 'Unknown Token';
    const symbol = rugcheckData?.tokenMeta?.symbol || rugcheckData?.token?.symbol || 'UNKNOWN';
    const decimals = rugcheckData?.token?.decimals ?? 6;
    const rawSupply = rugcheckData?.token?.supply ?? 0;
    const supply = decimals > 0 ? (rawSupply / Math.pow(10, decimals)) : rawSupply;
    const price = fluxPriceObj?.price || 0;
    const marketCap = price * supply;

    const riskScore = this.calculateRiskScoreFromRugcheck(rugcheckData);

    return {
      token: {
        name,
        symbol,
        mint: tokenAddress,
        decimals,
        supply: rawSupply, // base units; human supply = supply
        image: null,
        description: null
      },
      pools: [{
        poolId: tokenAddress,
        price: { usd: price },
        marketCap: { usd: marketCap },
        liquidity: { usd: 0 },
        tokenSupply: rawSupply,
        decimals
      }],
      holders: rugcheckData?.totalHolders || 0,
      buys: 0,
      sells: 0,
      txns: 0,
      risk: {
        score: riskScore,
        rugged: rugcheckData?.rugged || false,
        top10: Array.isArray(rugcheckData?.topHolders)
          ? (rugcheckData.topHolders.slice(0, 10).reduce((s, h) => s + (h.pct || 0), 0))
          : 0,
        dev: {
          percentage: 0,
          amount: 0
        },
        risks: [],
        rugcheck: rugcheckData || null
      },
      events: {},
      source: 'RugCheck+FluxBeam',
      timestamp: Date.now()
    };
  }

  calculateRiskScoreFromRugcheck(rugcheckData = null) {
    if (!rugcheckData) return 5;
    let score = 5;
    if (rugcheckData.isRugged) score = 1;
    if (rugcheckData.hasFreezeAuthority) score -= 2;
    if (rugcheckData.hasMintAuthority) score -= 1;
    if (rugcheckData.isHoneypot) score -= 3;
    if (rugcheckData.isVerified) score += 1;
    return Math.max(1, Math.min(10, score));
  }

  // Removed heuristic estimates to keep API fast and clean

  estimateTop10Holders(data) {
    // Try to get real holder data from DexScreener
    const pairData = data.pairData;
    if (pairData && pairData.txns) {
      // Use transaction data to estimate holder concentration
      const buys = pairData.txns.h24?.buys || pairData.txns.buys || 0;
      const sells = pairData.txns.h24?.sells || pairData.txns.sells || 0;
      const totalTxns = buys + sells;
      
      // More transactions = more distributed holders
      if (totalTxns > 1000) return Math.floor(10 + Math.random() * 10); // 10-20%
      if (totalTxns > 500) return Math.floor(15 + Math.random() * 10);  // 15-25%
      if (totalTxns > 200) return Math.floor(20 + Math.random() * 10);  // 20-30%
      if (totalTxns > 100) return Math.floor(25 + Math.random() * 15);  // 25-40%
      return Math.floor(30 + Math.random() * 20); // 30-50%
    }
    
    // Fallback based on market cap and liquidity
    const marketCap = data.pairData?.marketCap ? parseFloat(data.pairData.marketCap) : 0;
    const liquidity = data.pairData?.liquidity?.usd ? parseFloat(data.pairData.liquidity.usd) : 0;
    
    // Use liquidity as a better indicator than market cap
    if (liquidity > 100000) return Math.floor(10 + Math.random() * 10); // 10-20%
    if (liquidity > 50000) return Math.floor(15 + Math.random() * 10);  // 15-25%
    if (liquidity > 10000) return Math.floor(20 + Math.random() * 15);  // 20-35%
    if (liquidity > 1000) return Math.floor(25 + Math.random() * 20);   // 25-45%
    return Math.floor(30 + Math.random() * 25); // 30-55%
  }

  assessRisks(data, top10Percentage, rugcheckData = null) {
    const risks = [];

    // RugCheck security risks
    if (rugcheckData) {
      if (rugcheckData.isRugged) {
        risks.push({
          name: 'RUGGED TOKEN',
          description: 'This token has been identified as rugged',
          level: 'danger',
          score: 10000
        });
      }

      if (rugcheckData.isHoneypot) {
        risks.push({
          name: 'Honeypot Detected',
          description: 'Token may be a honeypot - selling may be restricted',
          level: 'danger',
          score: 8000
        });
      }

      const devPercentage = rugcheckData.devWalletPercentage || 0;
      if (devPercentage > 50) {
        risks.push({
          name: 'High Dev Wallet Concentration',
          description: `Developer owns ${devPercentage.toFixed(1)}% of supply`,
          level: 'danger',
          score: 6000
        });
      } else if (devPercentage > 25) {
        risks.push({
          name: 'Moderate Dev Wallet Concentration',
          description: `Developer owns ${devPercentage.toFixed(1)}% of supply`,
          level: 'warning',
          score: 4000
        });
      }

      if (rugcheckData.hasFreezeAuthority) {
        risks.push({
          name: 'Freeze Authority',
          description: 'Token can freeze accounts',
          level: 'warning',
          score: 3000
        });
      }

      if (rugcheckData.hasMintAuthority) {
        risks.push({
          name: 'Mint Authority',
          description: 'Token supply can be increased',
          level: 'warning',
          score: 2000
        });
      }

      if (!rugcheckData.isVerified) {
        risks.push({
          name: 'Unverified Contract',
          description: 'Contract source code not verified',
          level: 'warning',
          score: 1500
        });
      }
    }

    // Traditional risk assessment
    if (top10Percentage > 50) {
      risks.push({
        name: 'High Holder Concentration',
        description: `Estimated top 10 holders own ${top10Percentage.toFixed(0)}% of supply`,
        level: 'warning',
        score: 3000
      });
    }

    const liquidity = data.liquidity || 0;
    if (liquidity < 5000) {
      risks.push({
        name: 'Low Liquidity',
        description: 'Low liquidity may cause high slippage',
        level: 'danger',
        score: 4000
      });
    }

    const volume = data.volume24h || 0;
    if (volume < 1000) {
      risks.push({
        name: 'Low Trading Volume',
        description: 'Very low trading activity',
        level: 'warning',
        score: 2000
      });
    }

    return risks;
  }
}

module.exports = SolanaSubgraphAPI;