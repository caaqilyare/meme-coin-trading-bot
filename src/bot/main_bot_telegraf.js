const { Telegraf } = require('telegraf');
const dns = require('dns');
const { promisify } = require('util');
const lookup = promisify(dns.lookup);

const SolanaTrackerAPI = require('../services/solanatracker');
const RugCheckAPI = require('../services/rugcheck');
const TradingService = require('../services/trading_service');
const config = require('../config/config');

// Configuration
const BOT_TOKEN = config.TELEGRAM_BOT_TOKEN;
const ADMIN_USER_ID = config.ADMIN_USER_ID;

class MemeCoinTradingBotTelegraf {
  constructor() {
    this.tg = new Telegraf(BOT_TOKEN, { handlerTimeout: 30_000 });

    // expose a node-telegram-bot-api-like adapter used by existing handlers
    this.bot = {
      sendMessage: async (chatId, text, options) => this.tg.telegram.sendMessage(chatId, text, options),
      stopPolling: async () => this.tg.stop('manual'),
      startPolling: async () => this.tg.launch({ dropPendingUpdates: false }),
      deleteWebHook: async (opts = {}) => this.tg.telegram.deleteWebhook(opts),
      getMe: async () => this.tg.telegram.getMe(),
      // answerCallbackQuery(id, options)
      answerCallbackQuery: async (id, options = {}) => {
        const text = options.text || undefined;
        const extra = {};
        if (typeof options.show_alert !== 'undefined') extra.show_alert = options.show_alert;
        if (typeof options.cache_time !== 'undefined') extra.cache_time = options.cache_time;
        if (typeof options.url !== 'undefined') extra.url = options.url;
        return this.tg.telegram.answerCbQuery(id, text, extra);
      },
      // editMessageText(text, { chat_id, message_id, parse_mode, reply_markup })
      editMessageText: async (text, options = {}) => {
        const { chat_id, message_id, inline_message_id, parse_mode, reply_markup, disable_web_page_preview } = options;
        const extra = {};
        if (parse_mode) extra.parse_mode = parse_mode;
        if (reply_markup) extra.reply_markup = reply_markup;
        if (typeof disable_web_page_preview !== 'undefined') extra.disable_web_page_preview = disable_web_page_preview;
        return this.tg.telegram.editMessageText(chat_id, message_id, inline_message_id, text, extra);
      },
      // editMessageReplyMarkup({ chat_id, message_id, reply_markup })
      editMessageReplyMarkup: async (options = {}) => {
        const { chat_id, message_id, inline_message_id, reply_markup } = options;
        return this.tg.telegram.editMessageReplyMarkup(chat_id, message_id, inline_message_id, reply_markup);
      },
      // deleteMessage(chat_id, message_id)
      deleteMessage: async (chatId, messageId) => this.tg.telegram.deleteMessage(chatId, messageId),
    };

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
    this.autoRestart = !(['0','false','False','FALSE'].includes(String(process.env.BOT_AUTO_RESTART || '').trim()));

    this.solanatracker = new SolanaTrackerAPI();
    this.rugCheck = new RugCheckAPI();
    this.tradingService = new TradingService();

    this.setupEventHandlers();
  }

  // Network checks
  async checkNetworkConnectivity() {
    try {
      await lookup('api.telegram.org');
      return true;
    } catch (error) {
      this.error(error, 'DNS resolution failed for api.telegram.org');
      const originalServers = dns.getServers();
      try {
        dns.setServers(['8.8.8.8', '8.8.4.4']);
        await lookup('api.telegram.org');
        this.info('✅ Network connectivity restored using Google DNS');
        return true;
      } catch (_) {
        try {
          dns.setServers(['1.1.1.1', '1.0.0.1']);
          await lookup('api.telegram.org');
          this.info('✅ Network connectivity restored using Cloudflare DNS');
          return true;
        } catch (_) {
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
      if (await this.checkNetworkConnectivity()) return true;
      const waitTime = Math.min(5000 * attempt, 15000);
      await new Promise((r) => setTimeout(r, waitTime));
      attempt++;
    }
    this.error('❌ Network connectivity timeout reached');
    return false;
  }

  setupEventHandlers() {
    // Log all incoming messages to confirm updates are received
    this.tg.on('message', (ctx, next) => {
      try {
        const from = ctx.from?.id;
        const chat = ctx.chat?.id;
        const text = ctx.message?.text;
        this.info(`🛰️ Update received | chat=${chat} from=${from} text=${JSON.stringify(text)}`);
      } catch (_) {}
      return next();
    });

    // Wire legacy handlers by passing ctx.update.message
    const startHandler = require('./handlers/start_handler')(this);
    const messageHandler = require('./handlers/message_handler')(this);
    const recommendHandler = require('./handlers/recommend_handler')(this);
    const portfolioHandler = require('./handlers/portfolio_handler')(this);
    const tradesHandler = require('./handlers/trades_handler')(this);
    const leaderboardHandler = require('./handlers/leaderboard_handler')(this);
    const ranksHandler = require('./handlers/ranks_handler')(this);
    const statsHandler = require('./handlers/stats_handler')(this);
    const commandsHandler = require('./handlers/commands_handler')(this);
    const tokensHandler = require('./handlers/tokens_handler')(this);
    const adminHandler = require('./handlers/admin_handler')(this);
    const requestHandler = require('./handlers/request_handler')(this);
    const callbackHandler = require('./handlers/callback_handler')(this);

    this.tg.start((ctx) => startHandler(ctx.update.message));
    this.tg.on('callback_query', (ctx) => callbackHandler(ctx.update.callback_query));

    // General message routing (non-commands go to analyzer)
    this.tg.on('message', (ctx) => messageHandler(ctx.update.message));

    // Command equivalents
    this.tg.hears(/^\/recommend\s+(.+)/, (ctx) => recommendHandler(ctx.update.message));
    this.tg.command('portfolio', (ctx) => portfolioHandler(ctx.update.message));
    this.tg.command('trades', (ctx) => tradesHandler(ctx.update.message));
    this.tg.command('leaderboard', (ctx) => leaderboardHandler(ctx.update.message));
    this.tg.command('ranks', (ctx) => ranksHandler(ctx.update.message));
    this.tg.command('stats', (ctx) => statsHandler(ctx.update.message));
    this.tg.command('commands', (ctx) => commandsHandler(ctx.update.message));
    this.tg.command('tokens', (ctx) => tokensHandler(ctx.update.message));

    // Ping
    this.tg.hears(/^\/ping(?:@\w+)?$/, (ctx) => ctx.reply('🏓 Pong'));

    // Whoami
    this.tg.command('whoami', async (ctx) => {
      const userId = ctx.from?.id;
      const chatId = ctx.chat?.id;
      const username = ctx.from?.username ? `@${ctx.from.username}` : '(no username)';
      const firstName = ctx.from?.first_name || '';
      const lastName = ctx.from?.last_name || '';
      const name = `${firstName} ${lastName}`.trim();
      const lines = [
        '🪪 Identity',
        `👤 User: ${name || 'Unknown'} ${username}`,
        `🆔 User ID: ${userId}`,
        `💬 Chat ID: ${chatId}`,
      ];
      await ctx.reply(lines.join('\n'));
    });

    // Status (admin only)
    this.tg.hears(/^\/status(?:@\w+)?$/, async (ctx) => {
      if (String(ctx.from.id) !== String(ADMIN_USER_ID)) {
        return ctx.reply('⛔ Unauthorized: Admin only');
      }
      const networkStatus = await this.checkNetworkConnectivity();
      const statusMessage = `\n🤖 **Bot Status**\n📡 Polling: ${this.isPolling ? '✅ Active' : '❌ Inactive'}\n🔄 Restarting: ${this.isRestarting ? '⚠️ Yes' : '✅ No'}\n🌐 Network: ${networkStatus ? '✅ Connected' : '❌ Disconnected'}\n🔁 Restart Attempts: ${this.restartAttempts}/${this.maxRestartAttempts}\n⏱️ Retry Delay: ${this.retryDelayMs/1000}s\n${this.cooldownUntil > Date.now() ? `🕒 Cooldown: ${Math.ceil((this.cooldownUntil - Date.now())/1000)}s remaining` : ''}`.trim();
      await ctx.reply(statusMessage, { parse_mode: 'Markdown' });
    });

    // Stop (admin only)
    this.tg.hears(/^\/stop(?:@\w+)?$/, async (ctx) => {
      if (String(ctx.from.id) !== String(ADMIN_USER_ID)) return ctx.reply('⛔ Unauthorized: Admin only');
      try {
        this.info('🛑 Stopping polling...');
        try { await this.tg.stop('manual'); } catch (e) { this.warn(`Stop warning: ${e.message}`); }
        this.isPolling = false;
        this.isRestarting = false;
        this.restartScheduled = false;
        clearTimeout(this.restartTimer);
        this.restartTimer = null;
        this.restartAttempts = 0;
        this.retryDelayMs = 5000;
        this.cooldownUntil = 0;
        await ctx.reply('⏹️ Polling stopped successfully.');
      } catch (e) {
        this.error(e, 'Failed to stop polling');
        await ctx.reply(`❌ Error stopping polling: ${e.message}`);
      }
    });

    // Start polling (admin only)
    this.tg.hears(/^\/startpoll(?:@\w+)?$/, async (ctx) => {
      if (String(ctx.from.id) !== String(ADMIN_USER_ID)) return ctx.reply('⛔ Unauthorized: Admin only');
      if (this.isPolling) return ctx.reply('ℹ️ Polling already active.');
      try {
        await ctx.reply('🔍 Checking network connectivity...');
        if (!(await this.waitForNetworkConnectivity(30000))) {
          return ctx.reply('❌ Network connectivity check failed. Cannot start polling.');
        }
        await ctx.reply('⚙️ Starting polling...');
        this.isRestarting = false;
        this.restartScheduled = false;
        clearTimeout(this.restartTimer);
        this.restartTimer = null;
        this.restartAttempts = 0;
        this.retryDelayMs = 5000;
        this.cooldownUntil = 0;
        try { await this.tg.telegram.deleteWebhook({ drop_pending_updates: false }); } catch (_) {}
        let startAttempts = 0;
        const maxStartAttempts = 3;
        while (startAttempts < maxStartAttempts) {
          try {
            await this.tg.launch({ dropPendingUpdates: false });
            this.isPolling = true;
            const me = await this.tg.telegram.getMe();
            await ctx.reply('✅ Polling started successfully.');
            this.info(`✅ Polling started and verified as @${me?.username || 'unknown'} (id=${me?.id || 'n/a'})`);
            return;
          } catch (e) {
            startAttempts++;
            this.error(e, `Failed to start polling (attempt ${startAttempts}/${maxStartAttempts})`);
            if (startAttempts < maxStartAttempts) {
              await ctx.reply(`⚠️ Start attempt ${startAttempts} failed, retrying...`);
              await new Promise((r) => setTimeout(r, 2000));
            }
          }
        }
        await ctx.reply('❌ Failed to start polling after multiple attempts. Check network connection and bot token.');
      } catch (e) {
        this.error(e, 'Failed to start polling');
        await ctx.reply(`❌ Failed to start polling: ${e.message}`);
      }
    });

    // Global error catcher
    this.tg.catch(async (err, ctx) => {
      this.error(err, 'Telegraf error');
      const msg = String(err?.message || '');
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
          try { await this.tg.stop('error'); } catch (_) {}
          this.isPolling = false;
          this.warn('Auto-restart disabled. Polling stopped due to network error.');
        }
      }
    });
  }

  async start() {
    this.info('🚀 Starting Telegraf-based Meme Coin Trading Bot...');
    if (!this.isPolling) {
      try {
        this.info('🔍 Checking network connectivity...');
        if (!(await this.waitForNetworkConnectivity(60000))) {
          this.error('❌ Network connectivity check failed during startup');
          if (this.autoRestart) await this.scheduleRestart('network connectivity failure');
          return;
        }
        try { await this.tg.telegram.deleteWebhook({ drop_pending_updates: false }); } catch (_) {}
        await this.tg.launch({ dropPendingUpdates: false });
        this.isPolling = true;
        try {
          const me = await this.tg.telegram.getMe();
          this.info(`✅ Polling started and verified as @${me?.username || 'unknown'} (id=${me?.id || 'n/a'})`);
          if (ADMIN_USER_ID) {
            try { await this.tg.telegram.sendMessage(ADMIN_USER_ID, `✅ Bot @${me?.username || 'unknown'} started and is polling.`); } catch (_) {}
          }
        } catch (verifyError) {
          this.error(verifyError, 'Failed to verify bot connection');
          throw verifyError;
        }
      } catch (e) {
        this.error(e, 'Failed to start polling');
        this.isPolling = false;
        if (this.autoRestart) await this.scheduleRestart('start failure');
      }
    } else {
      this.info('ℹ️ Polling already active');
    }
    if (this.isPolling) this.info('✅ Bot is running and listening for messages...');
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
      try { await this.tg.stop('max-retries'); } catch (_) {}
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
        this.info('🔍 Checking network connectivity before restart...');
        if (!(await this.waitForNetworkConnectivity(30000))) {
          this.error('❌ Network connectivity check failed during restart');
          throw new Error('Network connectivity check failed');
        }
        try { await this.tg.stop('restart'); } catch (_) {}
        try { await this.tg.telegram.deleteWebhook({ drop_pending_updates: false }); } catch (_) {}
        await this.tg.launch({ dropPendingUpdates: false });
        // verify
        await this.tg.telegram.getMe();
        this.isPolling = true;
        this.info(`[${new Date().toISOString()}] Polling verified and active`);
        this.retryDelayMs = 5000;
        this.restartAttempts = 0;
        this.cooldownUntil = 0;
      } catch (e) {
        this.error(e, 'Failed to restart polling');
        this.isPolling = false;
        this.retryDelayMs = Math.min(this.retryDelayMs * 2, this.maxRetryDelayMs);
      } finally {
        this.isRestarting = false;
        this.restartScheduled = false;
      }
    }, delay);
  }
}

module.exports = MemeCoinTradingBotTelegraf;
