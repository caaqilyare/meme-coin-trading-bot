class Trade {
  constructor(data = {}) {
    this.id = data.id || this.generateId();
    this.userId = data.userId || null;
    this.tokenAddress = data.tokenAddress || null;
    this.tokenSymbol = data.tokenSymbol || 'Unknown';
    this.tokenName = data.tokenName || 'Unknown';
    this.action = data.action || 'buy'; // buy, sell, hold
    this.amount = data.amount || 0;
    this.price = data.price || 0;
    this.solAmount = data.solAmount || 0;
    this.pnl = data.pnl || 0;
    this.status = data.status || 'active'; // active, closed, cancelled
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = data.updatedAt || new Date().toISOString();
    this.closedAt = data.closedAt || null;
    this.notes = data.notes || '';
  }

  generateId() {
    return 'trade_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  toJSON() {
    return {
      id: this.id,
      userId: this.userId,
      tokenAddress: this.tokenAddress,
      tokenSymbol: this.tokenSymbol,
      tokenName: this.tokenName,
      action: this.action,
      amount: this.amount,
      price: this.price,
      solAmount: this.solAmount,
      pnl: this.pnl,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      closedAt: this.closedAt,
      notes: this.notes
    };
  }

  updatePnl(currentPrice) {
    if (this.action === 'buy') {
      this.pnl = (currentPrice - this.price) * this.amount;
    } else if (this.action === 'sell') {
      this.pnl = (this.price - currentPrice) * this.amount;
    }
    this.updatedAt = new Date().toISOString();
  }

  close() {
    this.status = 'closed';
    this.closedAt = new Date().toISOString();
    this.updatedAt = new Date().toISOString();
  }

  cancel() {
    this.status = 'cancelled';
    this.closedAt = new Date().toISOString();
    this.updatedAt = new Date().toISOString();
  }

  isActive() {
    return this.status === 'active';
  }

  isClosed() {
    return this.status === 'closed';
  }

  isCancelled() {
    return this.status === 'cancelled';
  }

  getValue(currentPrice) {
    return this.amount * currentPrice;
  }

  getPnlPercentage() {
    if (this.price === 0) return 0;
    return (this.pnl / (this.price * this.amount)) * 100;
  }

  isProfitable() {
    return this.pnl > 0;
  }

  isLoss() {
    return this.pnl < 0;
  }

  isBreakEven() {
    return this.pnl === 0;
  }

  getDuration() {
    const start = new Date(this.createdAt);
    const end = this.closedAt ? new Date(this.closedAt) : new Date();
    return end - start;
  }

  getDurationInHours() {
    return this.getDuration() / (1000 * 60 * 60);
  }

  getDurationInDays() {
    return this.getDuration() / (1000 * 60 * 60 * 24);
  }

  addNote(note) {
    this.notes += (this.notes ? '\n' : '') + note;
    this.updatedAt = new Date().toISOString();
  }

  updateAmount(newAmount) {
    this.amount = newAmount;
    this.updatedAt = new Date().toISOString();
  }

  updatePrice(newPrice) {
    this.price = newPrice;
    this.updatedAt = new Date().toISOString();
  }
}

module.exports = Trade;
