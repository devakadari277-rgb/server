const express = require('express');
const router = express.Router();
const { getGoals, createGoal, deleteGoal } = require('../controllers/budgetController');
const { protect } = require('../middleware/auth');

// Apply protection to all budget routes
router.use(protect);

router.route('/goals')
  .get(getGoals)
  .post(createGoal);

router.route('/goals/:id')
  .delete(deleteGoal);

module.exports = router;
