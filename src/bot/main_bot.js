const TelegramBot = require('node-telegram-bot-api');
const SolanaTrackerAPI = require('../services/solanatracker');
const RugCheckAPI = require('../services/rugcheck');
const TradingService = require('../services/trading_service');
const config = require('../config/config');
const dns = require('dns');
const { promisify } = require('util');
const lookup = promisify(dns.lookup);

// Configuration
const BOT_TOKEN = config.TELEGRAM_BOT_TOKEN;
const ADMIN_USER_ID = config.ADMIN_USER_ID;

class MemeCoinTradingBot {
  constructor() {
    this.bot = new TelegramBot(BOT_TOKEN, { 
      polling: {
        interval: 1000,
        autoStart: false,
        params: {
          timeout: 10,
          allowed_updates: ['message','edited_message','callback_query']
        }
      }
    });
    this.isPolling = false;
    this.isRestarting = false;
    this.retryDelayMs = 5000;
    this.maxRetryDelayMs = 60000;
    this.restartAttempts = 0;
    this.maxRestartAttempts = 5;
    this.cooldownUntil = 0;
    this.cooldownMs = 300000; // 5 minutes
    this.restartScheduled = false;
    this.restartTimer = null;
    // Heartbeat to keep process alive even if polling is temporarily stopped
    this.heartbeat = setInterval(() => {}, 60000);

    // Quiet mode for logs
    this.quiet = process.env.BOT_QUIET === '1';
    this.info = (msg) => { if (!this.quiet) console.log(msg); };
    this.warn = (msg) => { if (!this.quiet) console.warn(msg); };
    this.error = (err, prefix = '') => {
      if (this.quiet) {
        const msg = typeof err === 'string' ? err : (err?.message || 'Error');
        console.error(prefix ? `${prefix}: ${msg}` : msg);
      } else {
        if (prefix) console.error(prefix, err); else console.error(err);
      }
    };
    // Control auto-restart behavior via env (default on). Set BOT_AUTO_RESTART=0 to disable
    this.autoRestart = !(['0','false','False','FALSE'].includes(String(process.env.BOT_AUTO_RESTART || '').trim()));

    this.solanatracker = new SolanaTrackerAPI();
    this.rugCheck = new RugCheckAPI();
    this.tradingService = new TradingService();
    
    this.setupEventHandlers();
  }

  async checkNetworkConnectivity() {
    try {
      // Try to resolve api.telegram.org
      await lookup('api.telegram.org');
      return true;
    } catch (error) {
      this.error(error, 'DNS resolution failed for api.telegram.org');
      
      // Try alternative DNS servers
      const originalServers = dns.getServers();
      try {
        // Try Google DNS
        dns.setServers(['8.8.8.8', '8.8.4.4']);
        await lookup('api.telegram.org');
        this.info('✅ Network connectivity restored using Google DNS');
        return true;
      } catch (googleDnsError) {
        try {
          // Try Cloudflare DNS
          dns.setServers(['1.1.1.1', '1.0.0.1']);
          await lookup('api.telegram.org');
          this.info('✅ Network connectivity restored using Cloudflare DNS');
          return true;
        } catch (cloudflareDnsError) {
          // Restore original DNS servers
          dns.setServers(originalServers);
          this.error('❌ Network connectivity check failed with all DNS servers');
          return false;
        }
      }
    }
  }

  async waitForNetworkConnectivity(maxWaitTime = 60000) {
    const startTime = Date.now();
    let attempt = 1;
    
    while (Date.now() - startTime < maxWaitTime) {
      this.info(`🔍 Checking network connectivity (attempt ${attempt})...`);
      
      if (await this.checkNetworkConnectivity()) {
        this.info('✅ Network connectivity confirmed');
        return true;
      }
      
      const waitTime = Math.min(5000 * attempt, 15000); // Exponential backoff up to 15s
      this.info(`⏳ Waiting ${waitTime/1000}s before next connectivity check...`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
      attempt++;
    }
    
    this.error('❌ Network connectivity timeout reached');
    return false;
  }

  setupEventHandlers() {
    // Start command
    this.bot.onText(/\/start/, require('./handlers/start_handler')(this));
    
    // Lightweight update logger to help diagnose missing responses
    this.bot.on('message', (msg) => {
      try {
        const from = msg?.from?.id;
        const chat = msg?.chat?.id;
        const text = msg?.text;
        this.info(`🛰️ Update received | chat=${chat} from=${from} text=${JSON.stringify(text)}`);
      } catch (_) {}
    });

    // Auto-analyze token addresses
    this.bot.on('message', require('./handlers/message_handler')(this));
    
    // Command handlers
    this.bot.onText(/\/recommend (.+)/, require('./handlers/recommend_handler')(this));
    this.bot.onText(/\/portfolio/, require('./handlers/portfolio_handler')(this));
    this.bot.onText(/\/trades/, require('./handlers/trades_handler')(this));
    this.bot.onText(/\/leaderboard/, require('./handlers/leaderboard_handler')(this));
    this.bot.onText(/\/ranks/, require('./handlers/ranks_handler')(this));
    this.bot.onText(/\/stats/, require('./handlers/stats_handler')(this));
    // Support both /commands and common misspelling /comands, with optional @mention and optional trailing text
    this.bot.onText(/^\/commands(?:@\w+)?(?:\s+.*)?$/, require('./handlers/commands_handler')(this));
    this.bot.onText(/^\/comands(?:@\w+)?(?:\s+.*)?$/, require('./handlers/commands_handler')(this));
    this.bot.onText(/\/tokens/, require('./handlers/tokens_handler')(this));
    this.bot.onText(/^\/ping(?:@\w+)?$/, async (msg) => {
      try { await this.bot.sendMessage(msg.chat.id, '🏓 Pong'); } catch (_) {}
    });
    
    // Diagnostic command to help users discover their Telegram user ID and chat ID
    this.bot.onText(/\/whoami$/, async (msg) => {
      const userId = msg?.from?.id;
      const chatId = msg?.chat?.id;
      const username = msg?.from?.username ? `@${msg.from.username}` : '(no username)';
      const firstName = msg?.from?.first_name || '';
      const lastName = msg?.from?.last_name || '';
      const name = `${firstName} ${lastName}`.trim();
      const lines = [
        '🪪 Identity',
        `👤 User: ${name || 'Unknown'} ${username}`,
        `🆔 User ID: ${userId}`,
        `💬 Chat ID: ${chatId}`,
      ];
      try {
        await this.bot.sendMessage(chatId, lines.join('\n'));
      } catch (e) {
        this.error(e, 'Failed to send whoami');
      }
    });
    
    this.bot.onText(/^\/status(?:@\w+)?$/, async (msg) => {
      if (String(msg.from.id) !== String(ADMIN_USER_ID)) {
        try { await this.bot.sendMessage(msg.chat.id, '⛔ Unauthorized: Admin only'); } catch (_) {}
        return;
      }
      try {
        const networkStatus = await this.checkNetworkConnectivity();
        const statusMessage = `
🤖 **Bot Status**
📡 Polling: ${this.isPolling ? '✅ Active' : '❌ Inactive'}
🔄 Restarting: ${this.isRestarting ? '⚠️ Yes' : '✅ No'}
🌐 Network: ${networkStatus ? '✅ Connected' : '❌ Disconnected'}
🔁 Restart Attempts: ${this.restartAttempts}/${this.maxRestartAttempts}
⏱️ Retry Delay: ${this.retryDelayMs/1000}s
${this.cooldownUntil > Date.now() ? `🕒 Cooldown: ${Math.ceil((this.cooldownUntil - Date.now())/1000)}s remaining` : ''}
        `.trim();
        
        await this.bot.sendMessage(msg.chat.id, statusMessage, { parse_mode: 'Markdown' });
      } catch (e) {
        this.error(e, 'Failed to send status');
        try {
          await this.bot.sendMessage(msg.chat.id, '❌ Failed to get status information');
        } catch (_) {}
      }
    });
    
    // Admin commands
    this.bot.onText(/^\/givecoins(?:@\w+)?\s+(.+)/, require('./handlers/admin_handler')(this));
    this.bot.onText(/^\/takecoins(?:@\w+)?\s+(.+)/, require('./handlers/admin_handler')(this));
    // Destructive admin command with optional confirmation text and optional @mention
    this.bot.onText(/^\/clearalldata(?:@\w+)?(?:\s+(.+))?$/, require('./handlers/admin_handler')(this));

    // Coin request by users (support both \/requestcoins and spaced alias \/request coins, with optional @mention and optional amount)
    this.bot.onText(/^\/requestcoins(?:@\w+)?(?:\s+(.+))?$/, require('./handlers/request_handler')(this));
    this.bot.onText(/^\/request\s+coins(?:@\w+)?(?:\s+(.+))?$/, require('./handlers/request_handler')(this));
    this.bot.onText(/^\/stop(?:@\w+)?$/, async (msg) => {
      if (String(msg.from.id) !== String(ADMIN_USER_ID)) {
        try { await this.bot.sendMessage(msg.chat.id, '⛔ Unauthorized: Admin only'); } catch (_) {}
        return;
      }
      
      try {
        this.info('🛑 Stopping polling...');
        
        // Stop polling
        try {
          await this.bot.stopPolling();
          this.info('✅ Polling stopped');
        } catch (stopError) {
          this.warn('Warning during polling stop:', stopError.message);
        }
        
        this.isPolling = false;
        
        // Reset restart state
        this.isRestarting = false;
        this.restartScheduled = false;
        clearTimeout(this.restartTimer);
        this.restartTimer = null;
        this.restartAttempts = 0;
        this.retryDelayMs = 5000;
        this.cooldownUntil = 0;
        
        try {
          await this.bot.sendMessage(msg.chat.id, '⏹️ Polling stopped successfully.');
        } catch (sendError) {
          this.error(sendError, 'Failed to send stop confirmation message');
        }
        
      } catch (e) {
        this.error(e, 'Failed to stop polling');
        try {
          await this.bot.sendMessage(msg.chat.id, `❌ Error stopping polling: ${e.message}`);
        } catch (sendError) {
          this.error(sendError, 'Failed to send error message');
        }
      }
    });
    this.bot.onText(/^\/startpoll(?:@\w+)?$/, async (msg) => {
      if (String(msg.from.id) !== String(ADMIN_USER_ID)) {
        try { await this.bot.sendMessage(msg.chat.id, '⛔ Unauthorized: Admin only'); } catch (_) {}
        return;
      }
      if (this.isPolling) {
        try {
          await this.bot.sendMessage(msg.chat.id, 'ℹ️ Polling already active.');
        } catch (e) {
          this.error(e, 'Failed to send polling status message');
        }
        return;
      }
      
      try {
        await this.bot.sendMessage(msg.chat.id, '🔍 Checking network connectivity...');
        
        // Check network connectivity first
        if (!(await this.waitForNetworkConnectivity(30000))) {
          await this.bot.sendMessage(msg.chat.id, '❌ Network connectivity check failed. Cannot start polling.');
          return;
        }
        
        await this.bot.sendMessage(msg.chat.id, '⚙️ Starting polling...');
        
        // ensure clean state before starting
        this.isRestarting = false;
        this.restartScheduled = false;
        clearTimeout(this.restartTimer);
        this.restartTimer = null;
        this.restartAttempts = 0;
        this.retryDelayMs = 5000;
        this.cooldownUntil = 0;
        
        // Stop any existing polling
        try { await this.bot.stopPolling(); } catch (_) {}
        await new Promise(r => setTimeout(r, 500));
        
        // Clear webhook
        try { 
          await this.bot.deleteWebHook({ drop_pending_updates: false }); 
          this.info('✅ Webhook cleared');
        } catch (e) {
          this.warn('Warning: Could not clear webhook:', e.message);
        }
        
        // Start polling with retry logic
        let startAttempts = 0;
        const maxStartAttempts = 3;
        
        while (startAttempts < maxStartAttempts) {
          try {
            await this.bot.startPolling();
            this.isPolling = true;
            
            // Verify connection
            await this.bot.getMe();
            await this.bot.sendMessage(msg.chat.id, '✅ Polling started successfully.');
            this.info('✅ Polling started and verified');
            return;
            
          } catch (e) {
            startAttempts++;
            this.error(e, `Failed to start polling (attempt ${startAttempts}/${maxStartAttempts})`);
            
            if (startAttempts < maxStartAttempts) {
              await this.bot.sendMessage(msg.chat.id, `⚠️ Start attempt ${startAttempts} failed, retrying...`);
              await new Promise(r => setTimeout(r, 2000));
            }
          }
        }
        
        // If we get here, all attempts failed
        await this.bot.sendMessage(msg.chat.id, '❌ Failed to start polling after multiple attempts. Check network connection and bot token.');
        
      } catch (e) {
        this.error(e, 'Failed to start polling');
        try {
          await this.bot.sendMessage(msg.chat.id, `❌ Failed to start polling: ${e.message}`);
        } catch (sendError) {
          this.error(sendError, 'Failed to send error message');
        }
      }
    });
    
    // Callback query handlers
    this.bot.on('callback_query', require('./handlers/callback_handler')(this));
    
    // Error handling (network-aware)
    this.bot.on('error', async (error) => {
      this.error(error, 'Bot error');
      const msg = String(error?.message || '');
      if (
        msg.includes('EAI_AGAIN') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT') ||
        msg.includes('ENOTFOUND') ||
        msg.includes('EHOSTUNREACH')
      ) {
        if (this.autoRestart) {
          await this.scheduleRestart('network error');
        } else {
          try { await this.bot.stopPolling(); } catch (_) {}
          this.isPolling = false;
          this.warn('Auto-restart disabled. Polling stopped due to network error.');
        }
      }
    });
    
    // Polling error handling with 409 guard and restart throttle
    this.bot.on('polling_error', async (error) => {
      this.error(error, 'Polling error');
      const description = error?.response?.body?.description || '';
      const status = error?.response?.statusCode || error?.response?.status || null;
      // If another instance is polling, do not loop restarts; stop and warn
      if (status === 409 || description.includes('terminated by other getUpdates')) {
        this.error('Another bot instance is polling. Stopping this instance to avoid conflicts.');
        try { await this.bot.stopPolling(); } catch (_) {}
        this.isPolling = false;
        return;
      }
      const msg = String(error?.message || '');
      if (
        msg.includes('EAI_AGAIN') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT') ||
        msg.includes('socket hang up') ||
        msg.includes('ENOTFOUND') ||
        msg.includes('EHOSTUNREACH')
      ) {
        if (this.autoRestart) {
          await this.scheduleRestart('polling network error');
        } else {
          try { await this.bot.stopPolling(); } catch (_) {}
          this.isPolling = false;
          this.warn('Auto-restart disabled. Polling stopped due to network error.');
        }
        return;
      }
      if (this.autoRestart) {
        await this.scheduleRestart('generic polling error');
      } else {
        try { await this.bot.stopPolling(); } catch (_) {}
        this.isPolling = false;
        this.warn('Auto-restart disabled. Polling stopped due to error.');
      }
    });

    // Catch unhandled rejections to avoid crashes from transient network errors
    process.on('unhandledRejection', async (reason) => {
      const msg = String(reason?.message || reason || '');
      this.error(reason, 'Unhandled rejection');
      if (
        msg.includes('EAI_AGAIN') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT') ||
        msg.includes('socket hang up') ||
        msg.includes('ENOTFOUND') ||
        msg.includes('EHOSTUNREACH')
      ) {
        if (this.autoRestart) {
          await this.scheduleRestart('unhandled rejection');
        } else {
          try { await this.bot.stopPolling(); } catch (_) {}
          this.isPolling = false;
          this.warn('Auto-restart disabled. Polling stopped due to unhandled rejection.');
        }
      }
    });
  }

  async start() {
    this.info('🚀 Starting Simple Meme Coin Trading Bot...');
    this.info('✅ Services initialized');
    
    if (!this.isPolling) {
      try {
        // Check network connectivity first
        this.info('🔍 Checking network connectivity...');
        if (!(await this.waitForNetworkConnectivity(60000))) {
          this.error('❌ Network connectivity check failed during startup');
          if (this.autoRestart) {
            await this.scheduleRestart('network connectivity failure');
          }
          return;
        }
        
        // Clear webhook to ensure polling gets updates
        try { 
          await this.bot.deleteWebHook({ drop_pending_updates: false }); 
          this.info('✅ Webhook cleared');
        } catch (e) {
          this.warn('Warning: Could not clear webhook:', e.message);
        }
        
        await this.bot.startPolling();
        this.isPolling = true;
        
        // Verify connection
        try {
          const me = await this.bot.getMe();
          this.info(`✅ Polling started and verified as @${me?.username || 'unknown'} (id=${me?.id || 'n/a'})`);
          // Notify admin that the bot is up (best-effort)
          if (ADMIN_USER_ID) {
            try {
              await this.bot.sendMessage(ADMIN_USER_ID, `✅ Bot @${me?.username || 'unknown'} started and is polling.`);
            } catch (_) {}
          }
        } catch (verifyError) {
          this.error(verifyError, 'Failed to verify bot connection');
          throw verifyError;
        }
        
      } catch (e) {
        this.error(e, 'Failed to start polling');
        this.isPolling = false;
        if (this.autoRestart) {
          await this.scheduleRestart('start failure');
        }
      }
    } else {
      this.info('ℹ️ Polling already active');
    }
    
    // Final informative log; avoid misleading error if state changes concurrently
    if (this.isPolling) {
      this.info('✅ Bot is running and listening for messages...');
    }
  }

  async scheduleRestart(context) {
    if (this.isRestarting || this.restartScheduled) return;
    if (Date.now() < this.cooldownUntil) {
      this.warn('Restart cooldown active. Skipping restart scheduling.');
      return;
    }
    this.isRestarting = true;
    const delay = this.retryDelayMs;
    if (this.restartAttempts >= this.maxRestartAttempts) {
      this.error('Too many restart attempts. Pausing polling. Check network or token.');
      try { await this.bot.stopPolling(); } catch (_) {}
      this.isPolling = false;
      this.cooldownUntil = Date.now() + this.cooldownMs;
      this.isRestarting = false;
      return;
    }
    this.restartAttempts += 1;
    this.info(`Scheduling polling restart in ${Math.floor(delay/1000)}s due to ${context}... (attempt ${this.restartAttempts}/${this.maxRestartAttempts})`);
    this.restartScheduled = true;
    clearTimeout(this.restartTimer);
    this.restartTimer = setTimeout(async () => {
      try {
        // Check network connectivity before attempting restart
        this.info('🔍 Checking network connectivity before restart...');
        if (!(await this.waitForNetworkConnectivity(30000))) {
          this.error('❌ Network connectivity check failed during restart');
          throw new Error('Network connectivity check failed');
        }
        
        try { await this.bot.stopPolling(); } catch (_) {}
        this.info('Attempting to start polling...');
        
        // Clear webhook before starting
        try { 
          await this.bot.deleteWebHook({ drop_pending_updates: false }); 
        } catch (_) {}
        
        await this.bot.startPolling();
        
        // Verify connectivity with a lightweight call
        try {
          await this.bot.getMe();
        } catch (verifyErr) {
          throw verifyErr;
        }
        
        this.isPolling = true;
        this.info(`[${new Date().toISOString()}] Polling verified and active`);
        
        // reset backoff on success
        this.retryDelayMs = 5000;
        this.restartAttempts = 0;
        this.cooldownUntil = 0;
        
      } catch (e) {
        this.error(e, 'Failed to restart polling');
        this.isPolling = false;
        // exponential backoff up to max
        this.retryDelayMs = Math.min(this.retryDelayMs * 2, this.maxRetryDelayMs);
      } finally {
        this.isRestarting = false;
        this.restartScheduled = false;
      }
    }, delay);
  }
}

module.exports = MemeCoinTradingBot;

