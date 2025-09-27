# 🚀 Meme Coin Trading Bot

<div align="center">

![Bot Status](https://img.shields.io/badge/Status-Active-brightgreen)
![Node Version](https://img.shields.io/badge/Node.js-16+-blue)
![License](https://img.shields.io/badge/License-MIT-yellow)
![Telegram](https://img.shields.io/badge/Platform-Telegram-blue)

**A sophisticated Telegram bot for meme coin trading with real-time analysis, AI-powered recommendations, and comprehensive market data integration.**

[🚀 Quick Start](#-quick-start) • [📊 Features](#-features) • [⚙️ Setup](#️-setup) • [📱 Commands](#-commands) • [🛡️ Security](#️-security)

</div>

---

## ✨ Features

### 🎯 **Core Trading Features**
- **🔍 Real-time Token Analysis** - Live market data from multiple sources
- **🤖 AI Buy/Sell Recommendations** - Intelligent scoring system with risk assessment
- **💼 Portfolio Management** - Track positions, P&L, and performance metrics
- **📊 Percentage-Based Trading** - Buy with 1%, 2%, 5%, 10%, 25%, or 50% of your CAAQIL coins
- **🏆 Rank System** - Gamified trading experience with levels and achievements
- **⚡ Interactive Buttons** - Refresh data and execute trades instantly
- **📈 Trade History** - Complete trading records and performance analytics

### 📊 **Data Sources & APIs**
- **Solana Tracker** - Primary market data and token information
- **Price API** - Real-time price feeds and liquidity data
- **Market API** - Price validation and market metrics
- **Security API** - Advanced security analysis and scam detection
- **GraphQL Subgraphs** - Decentralized data from multiple sources

### 🛡️ **Security & Risk Management**
- **Multi-layer Fallbacks** - Redundant data sources for reliability
- **Risk Scoring System** - Automated safety assessment (1-10 scale)
- **Holder Analysis** - Concentration risk detection and warnings
- **Rug Detection** - Advanced scam prevention and contract analysis
- **Input Validation** - Comprehensive security checks and sanitization

---

## 🚀 Quick Start

### Prerequisites
- **Node.js 16+** 
- **Telegram Bot Token** (from [@BotFather](https://t.me/botfather))
- **Basic understanding of Solana tokens**

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/caaqilyare/meme-coin-trading-bot.git
cd meme-coin-trading-bot
```

2. **Install dependencies**
```bash
npm install
```

3. **Configure environment**
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. **Start the bot**
```bash
npm start
```

5. **Test the bot**
- Send `/start` to your bot on Telegram
- Send any token address: `9zFU5vR7YNBzZU8HwJLUKjoDEonpgvHUdLbMgBa7pump`
- Use the interactive buttons to refresh data and trade

---

## ⚙️ Setup

### Environment Configuration

Create a `.env` file with the following variables:

```env
# 🤖 Telegram Bot Configuration
TELEGRAM_BOT_TOKEN=your_bot_token_here
ADMIN_USER_ID=your_telegram_user_id

# 🌐 Website Configuration (Optional)
WEBSITE_URL=https://your-website.com
WEBSITE_NAME=Meme Coin Trading Bot

# 📊 API Configuration
RUGCHECK_API_URL=https://your-rugcheck-api.com/api
JUPITER_API_URL=https://your-jupiter-api.com/api
COINGECKO_API_URL=https://your-coingecko-api.com/api

# 💾 Database Configuration
DATABASE_PATH=./data/database.json
WALLETS_PATH=./data/wallets.json
TRADES_PATH=./data/trades.json
STATS_PATH=./data/statistics.json

# 📝 Logging Configuration
LOG_LEVEL=info
LOG_FILE=./logs/bot.log
```

### Bot Commands

| Command | Description | Example |
|---------|-------------|---------|
| `/comands` | Alias of `/commands` | `/comands` |
| `/requestcoins <amount>` | Request CAAQIL coins from admin | `/requestcoins 500` |
| `/requestcoins <amount>` | Alias of `/requestcoins` | `/requestcoins 500` |

#### Admin-only Commands

> Requires `ADMIN_USER_ID` to match your Telegram user ID. Use `/whoami` to find your ID.

| Command | Description | Example |
|---------|-------------|---------|
| `/givecoins <user_id> <amount>` | Give coins to a user | `/givecoins 123456 1000` |
| `/takecoins <user_id> <amount>` | Take coins from a user (min 0) | `/takecoins 123456 500` |
| `/clearalldata` | Shows warning with confirm instructions | `/clearalldata` |
| `/clearalldata CONFIRM` | Wipes all users, trades, portfolio, leaderboard, tokens | `/clearalldata CONFIRM` |
| `/stop` | Stop polling (admin-only) | `/stop` |
| `/startpoll` | Start polling (admin-only) | `/startpoll` |
| `/status` | Show bot status (polling/network/retries) | `/status` |

---

## Admin Tips

- Use `/whoami` to get your Telegram `User ID`.
- Set `ADMIN_USER_ID` in `.env` (or `src/config/config.js`) to your `User ID` so admin commands work.
- After changing admin or token values, restart polling: `/stop` then `/startpoll`.

---

## Troubleshooting

### Common Issues

- **Bot not responding** - Check your bot token and internet connection
- **Token analysis fails** - Verify the token address is valid
- **Database errors** - Ensure write permissions in `/data` folder
- **API rate limits** - Wait a few minutes and try again

### Advanced Troubleshooting

- **Check bot logs** - Look for errors in `logs/bot.log`
- **Verify Telegram bot token** - Check your bot token and internet connection
- **Check database integrity** - Verify the database is not corrupted
- **Check API rate limits** - Verify you are not hitting rate limits
- **Check for updates** - Verify you are running the latest version of the bot

---

## Development

### Running in Development Mode

```bash
# Start the bot
npm start

# Run with auto-restart
npm run dev

# Run tests
npm test

# Format code
npm run format

# Lint code
npm run lint
```
4. **Add tests** for your feature
5. **Update documentation**

---

## 📊 Features in Detail

### 🔍 **Real-time Analysis**
- **Live Price Tracking** - Multiple data sources for accuracy
- **Market Cap Calculations** - Real-time market valuation
- **Trading Volume Analysis** - 24h volume and activity metrics
- **Holder Distribution** - Token concentration analysis
- **Risk Assessment Scoring** - Comprehensive safety evaluation

### 🤖 **AI Recommendations**
- **Multi-factor Scoring** - Market cap, liquidity, activity, risk
- **Market Cap Analysis** - Growth potential assessment
- **Liquidity Assessment** - Slippage risk evaluation
- **Trading Activity Evaluation** - Interest and momentum analysis
- **Risk Factor Weighting** - Safety-first approach

### 💼 **Portfolio Management**
- **Position Tracking** - Real-time holdings monitoring
- **P&L Calculations** - Profit/loss with market cap changes
- **Performance Metrics** - Win rate, total volume, ROI
- **Trade History** - Complete transaction records
- **Risk Monitoring** - Portfolio risk assessment

### 🏆 **Rank System**
- **Level Progression** - 10,000 coins per level
- **Rank Tiers** - Bronze, Silver, Gold, Platinum, Diamond, Master, Legend
- **Trading Restrictions** - Rank-based trade limits
- **Special Benefits** - Advanced features for higher ranks
- **Leaderboard** - Competitive rankings

---

## 🛡️ Security

### **Built-in Security Features**
- ✅ **Input Validation** - Comprehensive sanitization
- ✅ **Rate Limiting** - API call protection
- ✅ **Error Handling** - Graceful failure management
- ✅ **Secure Data Storage** - Encrypted sensitive data
- ✅ **Admin Access Controls** - Role-based permissions
- ✅ **RugCheck Integration** - Advanced scam detection
- ✅ **Contract Verification** - Smart contract analysis

### **Risk Management**
- **Multi-source Data** - Redundant price feeds
- **Holder Analysis** - Concentration risk detection
- **Liquidity Checks** - Slippage risk assessment
- **Authority Detection** - Freeze/mint authority warnings
- **Honeypot Detection** - Scam token identification

---

## 🤝 Contributing

We welcome contributions! Here's how you can help:

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature/amazing-feature`
3. **Make your changes** and add tests
4. **Commit your changes**: `git commit -m 'Add amazing feature'`
5. **Push to the branch**: `git push origin feature/amazing-feature`
6. **Open a Pull Request**

### **Contribution Guidelines**
- Follow the existing code style
- Add tests for new features
- Update documentation
- Ensure all tests pass
- Be respectful and constructive

---

## 📝 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.

---

## 🆘 Support

### **Getting Help**
- 📖 **Documentation** - Check this README and `/docs` folder
- 🐛 **Bug Reports** - Create an issue on GitHub
- 💬 **Discussions** - Use GitHub Discussions for questions
- 📧 **Contact** - Reach out to the development team

### **Common Issues**
- **Bot not responding** - Check your bot token and internet connection
- **Token analysis fails** - Verify the token address is valid
- **Database errors** - Ensure write permissions in `/data` folder
- **API rate limits** - Wait a few minutes and try again

---

## 🔄 Updates & Roadmap

### **Version 2.0.0 (Current)**
- ✅ **Real-time Token Analysis** - Live market data integration
- ✅ **AI-powered Recommendations** - Intelligent buy/sell suggestions
- ✅ **Portfolio Management** - Complete trading system
- ✅ **Rank System** - Gamified progression system
- ✅ **Percentage Trading** - Flexible investment options
- ✅ **Risk Assessment** - Comprehensive safety analysis
- ✅ **Interactive UI** - Modern button-based interface

### **Coming Soon**
- 🔄 **Advanced Analytics** - More detailed market insights
- 🔄 **Social Features** - Community trading and sharing
- 🔄 **Mobile App** - Native mobile application
- 🔄 **API Access** - Public API for developers
- 🔄 **More Exchanges** - Support for additional DEXs

---

## ⚠️ Disclaimer

**This bot is for educational and simulation purposes only.**

- 🚨 **Not Financial Advice** - Always do your own research
- 💰 **Invest Responsibly** - Never invest more than you can afford to lose
- ⚖️ **Trading Risks** - Cryptocurrency trading involves significant risk
- 🔍 **Verify Everything** - Double-check all information before trading
- 🛡️ **Use at Your Own Risk** - The developers are not responsible for any losses

---

<div align="center">

**Made with ❤️ by the Munasar Abuukar**

[⭐ Star this repo](https://github.com/caaqilyare/meme-coin-trading-bot) • [🐛 Report Bug](https://github.com/caaqilyare/meme-coin-trading-bot/issues) • [💡 Request Feature](https://github.com/caaqilyare/meme-coin-trading-bot/issues)

</div>