const express = require('express');
const router = express.Router();
const { 
  getTransactions, 
  addTransaction, 
  updateTransaction, 
  deleteTransaction, 
  getSummary,
  getCategoryBreakdown,
  getSpendingTrend,
  clearAllTransactions
} = require('../controllers/transactionController');
const { protect } = require('../middleware/auth');

// Apply protection to all routes below
router.use(protect);

router.delete('/actions/clear-all', clearAllTransactions);

router.route('/')
  .get(getTransactions)
  .post(addTransaction);

router.route('/:id')
  .put(updateTransaction)
  .delete(deleteTransaction);

router.get('/summary', getSummary);
router.get('/analytics/category-breakdown', getCategoryBreakdown);
router.get('/analytics/spending-trend', getSpendingTrend);

module.exports = router;
