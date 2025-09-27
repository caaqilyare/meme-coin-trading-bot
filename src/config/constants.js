// Bot Constants and Configuration
module.exports = {
  // Bot Settings
  BOT: {
    MAX_TRADES_PER_USER: 10,
    POINTS_PER_TRADE: 100,
    POINTS_PER_WIN: 50,
    POINTS_PER_LOSS: -25,
    MAX_POINTS_REQUEST: 1000,
    TRADE_TIMEOUT: 300000, // 5 minutes
    RATE_LIMIT_WINDOW: 60000, // 1 minute
    RATE_LIMIT_MAX: 100
  },

  // API Endpoints
  API: {
    RUGCHECK: 'https://api.rugcheck.xyz/v1/tokens',
    JUPITER: 'https://price.jup.ag/v4/price',
    COINGECKO: 'https://api.coingecko.com/api/v3',
    SOLANA_RPC: 'https://api.mainnet-beta.solana.com',
    SOLANA_WS: 'wss://api.mainnet-beta.solana.com'
  },

  // Subgraph Endpoints
  SUBGRAPHS: [
    'https://api.thegraph.com/subgraphs/name/solana-labs/token-metadata',
    'https://api.thegraph.com/subgraphs/name/solana-labs/token-accounts',
    'https://api.thegraph.com/subgraphs/name/solana-labs/solana-program-library'
  ],

  // Risk Levels
  RISK_LEVELS: {
    LOW: { min: 7, max: 10, emoji: '🟢', color: 'green' },
    MEDIUM: { min: 4, max: 6, emoji: '🟡', color: 'yellow' },
    HIGH: { min: 0, max: 3, emoji: '🔴', color: 'red' }
  },

  // Recommendation Scores
  RECOMMENDATIONS: {
    STRONG_BUY: { min: 8, max: 10, emoji: '🟢🟢🟢' },
    BUY: { min: 5, max: 7, emoji: '🟢🟢' },
    WEAK_BUY: { min: 2, max: 4, emoji: '🟡🟢' },
    HOLD: { min: -2, max: 1, emoji: '🟡' },
    WEAK_SELL: { min: -5, max: -3, emoji: '🟡🔴' },
    SELL: { min: -10, max: -6, emoji: '🔴🔴' }
  },

  // User Ranks
  RANKS: [
    { name: 'Newcomer', minPoints: 0, maxPoints: 99, emoji: '🌱' },
    { name: 'Trader', minPoints: 100, maxPoints: 499, emoji: '📈' },
    { name: 'Investor', minPoints: 500, maxPoints: 999, emoji: '💰' },
    { name: 'Expert', minPoints: 1000, maxPoints: 2499, emoji: '🎯' },
    { name: 'Master', minPoints: 2500, maxPoints: 4999, emoji: '👑' },
    { name: 'Legend', minPoints: 5000, maxPoints: 9999, emoji: '🏆' },
    { name: 'Mythic', minPoints: 10000, maxPoints: Infinity, emoji: '⚡' }
  ],

  // Message Templates
  MESSAGES: {
    WELCOME: '🚀 Welcome to Meme Coin Trading Bot! 🚀\n\nI\'m here to help you trade meme coins with real-time analysis and AI recommendations.\n\nUse /menu to get started!',
    ERROR: '❌ An error occurred. Please try again later.',
    UNAUTHORIZED: '🚫 You don\'t have permission to use this command.',
    INVALID_TOKEN: '❌ Invalid token address. Please check and try again.',
    NO_POSITION: '❌ No active position found for this token.',
    INSUFFICIENT_POINTS: '❌ Insufficient points. You need {points} points to perform this action.',
    TRADE_SUCCESS: '✅ Trade executed successfully!',
    TRADE_FAILED: '❌ Trade failed. Please try again.'
  },

  // Database Paths
  DATABASE_PATHS: {
    MAIN: './data/database.json',
    WALLETS: './data/wallets.json',
    TRADES: './data/trades.json',
    STATS: './data/statistics.json',
    REQUESTS: './data/requests.json',
    POINT_REQUESTS: './data/point_requests.json'
  },

  // Logging Levels
  LOG_LEVELS: {
    ERROR: 'error',
    WARN: 'warn',
    INFO: 'info',
    DEBUG: 'debug'
  },

  // Timeouts
  TIMEOUTS: {
    API_CALL: 10000,
    TRADE_PROCESSING: 30000,
    USER_INPUT: 300000
  }
};
