require('dotenv').config();

module.exports = {
  // Telegram Bot Configuration
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || '8341985575',
  
  // RugCheck API (optional - for token analysis)
  RUGCHECK_API_URL: process.env.RUGCHECK_API_URL || 'https://api.rugcheck.xyz/v1/tokens',
  
  // Bot Settings
  ADMIN_USER_ID: parseInt(process.env.ADMIN_USER_ID) || 7735732293,
  
  // Database file paths
  DATABASE_PATH: process.env.DATABASE_PATH || './data/database.json',
  WALLETS_PATH: process.env.WALLETS_PATH || './data/wallets.json',
  TRADES_PATH: process.env.TRADES_PATH || './data/trades.json',
  STATS_PATH: process.env.STATS_PATH || './data/statistics.json'
};
