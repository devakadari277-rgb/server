const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const { 
  getLocalTransactions, 
  addLocalTransaction, 
  getLocalSummary,
  deleteLocalTransaction,
  updateLocalTransaction,
  clearLocalHistory
} = require('../utils/storageHandler');

const isDbConnected = () => mongoose.connection.readyState === 1;

// @desc    Get all transactions
// @route   GET /api/transactions
// @access  Private
const getTransactions = async (req, res) => {
  try {
    if (!isDbConnected()) {
      console.log('📡 [Local Mode] Fetching transactions from local storage...');
      const localData = getLocalTransactions(req.query);
      return res.status(200).json({
        success: true,
        count: localData.length,
        data: localData,
        isLocal: true
      });
    }

    const { type, category, startDate, endDate, sort = '-date' } = req.query;

    const query = { user: req.user.id };

    if (type) query.type = type.toLowerCase();
    if (category) query.category = category;
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const transactions = await Transaction.find(query).sort(sort);

    res.status(200).json({
      success: true,
      count: transactions.length,
      data: transactions
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};

// @desc    Add transaction
// @route   POST /api/transactions
// @access  Private
const addTransaction = async (req, res) => {
  try {
    const { type, amount, category, description, date } = req.body;

    if (!type || !amount || !category) {
      return res.status(400).json({ success: false, message: 'Please provide type, amount and category' });
    }

    if (!isDbConnected()) {
      console.log('📡 [Local Mode] Saving transaction to local storage...');
      const localEntry = addLocalTransaction({
          type: type.toLowerCase(),
          amount,
          category,
          description,
          date: date || new Date().toISOString(),
          user: req.user.id
      });
      return res.status(201).json({
          success: true,
          data: localEntry,
          isLocal: true
      });
    }

    const transaction = await Transaction.create({
      type: type.toLowerCase(),
      amount,
      category,
      description,
      date: date || Date.now(),
      user: req.user.id
    });

    res.status(201).json({
      success: true,
      data: transaction
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Update transaction
// @route   PUT /api/transactions/:id
// @access  Private
const updateTransaction = async (req, res) => {
  try {
    if (!isDbConnected()) {
      console.log('📡 [Local Mode] Updating transaction in local storage...');
      const updated = updateLocalTransaction(req.params.id, req.body);
      if (!updated) return res.status(404).json({ success: false, message: 'Local transaction not found' });
      return res.status(200).json({ success: true, data: updated, isLocal: true });
    }

    // Handle Local ID in DB Mode or Invalid ID
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      console.log('📡 [Guard] Invalid ID detected in DB Mode. Attempting local storage fallback...');
      const updated = updateLocalTransaction(req.params.id, req.body);
      if (updated) return res.status(200).json({ success: true, data: updated, isLocal: true });
      return res.status(400).json({ success: false, message: 'Invalid Transaction ID' });
    }

    let transaction = await Transaction.findById(req.params.id);

    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    // Make sure user owns transaction
    if (transaction.user.toString() !== req.user.id) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }

    if (req.body.type) req.body.type = req.body.type.toLowerCase();

    transaction = await Transaction.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      success: true,
      data: transaction
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};

// @desc    Delete transaction
// @route   DELETE /api/transactions/:id
// @access  Private
const deleteTransaction = async (req, res) => {
  try {
    if (!isDbConnected()) {
      console.log('📡 [Local Mode] Removing transaction from local storage...');
      const deleted = deleteLocalTransaction(req.params.id);
      if (!deleted) return res.status(404).json({ success: false, message: 'Local transaction not found' });
      return res.status(200).json({ success: true, message: 'Transaction removed from local storage', isLocal: true });
    }

    // Handle Local ID in DB Mode or Invalid ID
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      console.log('📡 [Guard] Invalid ID detected in DB Mode. Attempting local storage rollback...');
      const deleted = deleteLocalTransaction(req.params.id);
      if (deleted) return res.status(200).json({ success: true, message: 'Transaction removed from local storage', isLocal: true });
      return res.status(400).json({ success: false, message: 'Invalid Transaction ID' });
    }

    const transaction = await Transaction.findById(req.params.id);

    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    // Make sure user owns transaction
    if (transaction.user.toString() !== req.user.id) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }

    await transaction.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Transaction removed'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};

// @desc    Get summary (Income, Expense, Balance)
// @route   GET /api/transactions/summary
// @access  Private
const getSummary = async (req, res) => {
  try {
    if (!isDbConnected()) {
      console.log('📡 [Local Mode] Calculating summary from local storage...');
      const localSummary = getLocalSummary(req.user.id);
      return res.status(200).json({
        success: true,
        data: localSummary,
        isLocal: true
      });
    }

    const summary = await Transaction.aggregate([
      { $match: { user: new mongoose.Types.ObjectId(req.user.id) } },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' }
        }
      }
    ]);


    const formattedSummary = {
      income: 0,
      expense: 0,
      savings: 0,
      balance: 0
    };

    summary.forEach(item => {
      if (item._id === 'income') formattedSummary.income = item.total;
      if (item._id === 'expense') formattedSummary.expense = item.total;
      if (item._id === 'savings') formattedSummary.savings = item.total;
    });

    // Match the model formula: Savings = Income - Expense + Logged Savings
    // And balance is usually what's left after expense
    formattedSummary.balance = formattedSummary.income - formattedSummary.expense;
    // Total savings displayed on cards usually includes the manual 'savings' entries
    formattedSummary.total_savings_aggregate = formattedSummary.balance + formattedSummary.savings;

    res.status(200).json({
      success: true,
      data: formattedSummary
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get category breakdown
// @route   GET /api/transactions/analytics/category-breakdown
// @access  Private
const getCategoryBreakdown = async (req, res) => {
  try {
    if (!isDbConnected()) {
      console.log('📡 [Local Mode] Calculating local category breakdown...');
      const { getLocalCategoryBreakdown } = require('../utils/storageHandler');
      const breakdown = getLocalCategoryBreakdown(req.query.year || new Date().getFullYear());
      return res.status(200).json({ success: true, ...breakdown });
    }

    const match = { user: new mongoose.Types.ObjectId(req.user.id), type: 'expense' };
    if (req.query.year) {
        match.date = {
            $gte: new Date(`${req.query.year}-01-01`),
            $lte: new Date(`${req.query.year}-12-31`)
        };
    }

    const breakdown = await Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$category',
          total: { $sum: '$amount' }
        }
      }
    ]);

    res.status(200).json({
      success: true,
      labels: breakdown.map(item => item._id),
      data: breakdown.map(item => item.total)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get spending trend (last 6-12 months)
// @route   GET /api/transactions/analytics/spending-trend
// @access  Private
const getSpendingTrend = async (req, res) => {
  try {
    if (!isDbConnected()) {
      console.log('📡 [Local Mode] Calculating local spending trends...');
      const { getLocalSpendingTrend } = require('../utils/storageHandler');
      const trend = getLocalSpendingTrend(req.query.year || new Date().getFullYear());
      return res.status(200).json({ success: true, ...trend });
    }

    const match = { user: new mongoose.Types.ObjectId(req.user.id) };
    if (req.query.year) {
        match.date = {
            $gte: new Date(`${req.query.year}-01-01`),
            $lte: new Date(`${req.query.year}-12-31`)
        };
    }

    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    
    const trend = await Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            month: { $month: "$date" },
            type: "$type"
          },
          total: { $sum: "$amount" }
        }
      },
      { $sort: { "_id.month": 1 } }
    ]);

    const result = {
      labels: months,
      income: new Array(12).fill(0),
      expense: new Array(12).fill(0),
      savings: new Array(12).fill(0)
    };

    trend.forEach(item => {
      const monthIdx = item._id.month - 1;
      if (item._id.type === 'income') result.income[monthIdx] = item.total;
      if (item._id.type === 'expense') result.expense[monthIdx] = item.total;
      if (item._id.type === 'savings') result.savings[monthIdx] = item.total;
    });

    res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Clear all transactions for a user
// @route   DELETE /api/transactions/actions/clear-all
// @access  Private
const clearAllTransactions = async (req, res) => {
  try {
    if (!isDbConnected()) {
      console.log('📡 [Local Mode] Clearing all local transaction history...');
      const { clearLocalHistory } = require('../utils/storageHandler');
      clearLocalHistory();
      return res.status(200).json({
        success: true,
        message: 'All local transaction history cleared',
        isLocal: true
      });
    }

    await Transaction.deleteMany({ user: req.user.id });
    res.status(200).json({
      success: true,
      message: 'All transaction history cleared'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to clear history' });
  }
};

module.exports = {
  getTransactions,
  addTransaction,
  updateTransaction,
  deleteTransaction,
  getSummary,
  getCategoryBreakdown,
  getSpendingTrend,
  clearAllTransactions
};
