# Meme Coin Trading Bot - Structured Version

## 🏗️ Project Structure

```
src/
├── bot/
│   ├── main_bot.js              # Main bot class and initialization
│   └── handlers/
│       ├── start_handler.js     # /start command handler
│       ├── message_handler.js   # Auto-analyze token addresses
│       ├── portfolio_handler.js # /portfolio command
│       ├── trades_handler.js    # /trades command
│       ├── leaderboard_handler.js # /leaderboard command
│       ├── stats_handler.js     # /stats command
│       ├── commands_handler.js  # /commands help
│       ├── tokens_handler.js    # /tokens command
│       ├── recommend_handler.js # /recommend command
│       ├── admin_handler.js     # /givecoins admin command
│       ├── request_handler.js   # /requestcoins command
│       └── callback_handler.js  # All button interactions
├── services/
│   ├── solanatracker.js         # Solana data API
│   ├── rugcheck.js             # RugCheck API
│   ├── trading_service.js      # Trading business logic
│   └── solana_subgraph.js      # Multi-source data aggregation
├── database/
│   └── trading_db.js           # Database operations
├── utils/
│   ├── formatters.js           # Data formatting utilities
│   ├── logger.js              # Logging utilities
│   └── validators.js          # Input validation
├── config/
│   └── config.js              # Configuration settings
└── index.js                   # Entry point
```

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start the bot
npm start

# Development mode with auto-restart
npm run dev
```

## 📁 File Descriptions

### Bot Core
- **`main_bot.js`** - Main bot class that initializes all services and sets up event handlers
- **`index.js`** - Entry point that starts the bot

### Command Handlers
- **`start_handler.js`** - Handles `/start` command and shows main menu
- **`message_handler.js`** - Auto-analyzes token addresses sent as messages
- **`portfolio_handler.js`** - Shows user's portfolio with sell buttons
- **`trades_handler.js`** - Displays trade history
- **`leaderboard_handler.js`** - Shows top traders
- **`stats_handler.js`** - User's trading statistics
- **`commands_handler.js`** - Help and command list
- **`tokens_handler.js`** - Token holdings list
- **`recommend_handler.js`** - AI-powered buy/sell recommendations
- **`admin_handler.js`** - Admin commands for giving coins
- **`request_handler.js`** - User coin request system
- **`callback_handler.js`** - Handles all button interactions and navigation

### Services
- **`solanatracker.js`** - Solana token data API integration
- **`rugcheck.js`** - RugCheck API for risk assessment
- **`trading_service.js`** - Core trading business logic
- **`solana_subgraph.js`** - Multi-source data aggregation

### Database
- **`trading_db.js`** - User data, trades, and portfolio management

### Utils
- **`formatters.js`** - Data formatting and display utilities
- **`logger.js`** - Logging system
- **`validators.js`** - Input validation helpers

## 🔧 Configuration

All configuration is centralized in `src/config/config.js`:
- Bot token
- Admin user ID
- API endpoints
- Database paths

## 🎯 Features

- **Real-time Token Analysis** - Live market data from multiple sources
- **AI Buy/Sell Recommendations** - Intelligent scoring system
- **Portfolio Management** - Track positions and P&L
- **Interactive Navigation** - Main menu and button-based navigation
- **CAAQIL Coin System** - Gamified trading experience
- **Risk Assessment** - Comprehensive safety analysis
- **Trade History** - Complete trading records
- **Leaderboard** - Competitive rankings

## 📱 Bot Commands

| Command | Description |
|---------|-------------|
| `/start` | Start the bot and show main menu |
| **Send token address** | Auto-analyze any token |
| `/portfolio` | View your portfolio |
| `/trades` | View trade history |
| `/leaderboard` | View rankings |
| `/stats` | Your trading stats |
| `/tokens` | Your token holdings |
| `/recommend <address>` | Get AI recommendation |
| `/requestcoins <amount>` | Request CAAQIL coins |
| `/commands` | Show all commands |

## 🎮 Interactive Features

- **Main Menu Navigation** - Easy access to all features
- **Refresh Buttons** - Update data in real-time
- **Sell Buttons** - Quick percentage-based selling
- **Portfolio Management** - Visual position tracking
- **Real-time P&L** - Live profit/loss calculations

## 🔄 Migration from simple_bot.js

The structured version maintains all functionality from `simple_bot.js` but with:
- Better code organization
- Easier maintenance
- Modular architecture
- Cleaner separation of concerns
- Better error handling
- Improved scalability

## 🚀 Running the Bot

```bash
# Stop any running instances
taskkill /f /im node.exe

# Start the structured bot
npm start
```

The bot will start and show the same functionality as before, but with a much cleaner and more maintainable codebase!

