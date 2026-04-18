const mongoose = require('mongoose');
const Goal = require('../models/Goal');
const { getLocalGoals, addLocalGoal, deleteLocalGoal, clearLocalGoals } = require('../utils/storageHandler');

const isDbConnected = () => mongoose.connection.readyState === 1;

// @desc    Get all goals
// @route   GET /api/budgets/goals
// @access  Private
const getGoals = async (req, res) => {
  try {
    if (!isDbConnected()) {
      console.log('📡 [Local Mode] Fetching targets from local storage...');
      const goals = getLocalGoals();
      return res.status(200).json(goals);
    }

    const goals = await Goal.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.status(200).json(goals);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};

// @desc    Create a goal
// @route   POST /api/budgets/goals
// @access  Private
const createGoal = async (req, res) => {
  try {
    if (!isDbConnected()) {
      console.log('📡 [Local Mode] Saving new target to local storage...');
      const newGoal = addLocalGoal({
          ...req.body,
          user: req.user?._id || 'virtual_user_1'
      });
      return res.status(201).json(newGoal);
    }

    req.body.user = req.user.id;
    const goal = await Goal.create(req.body);
    res.status(201).json(goal);
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Delete a goal
// @route   DELETE /api/budgets/goals/:id
// @access  Private
const deleteGoal = async (req, res) => {
  try {
    if (!isDbConnected()) {
      console.log('📡 [Local Mode] Removing target from local storage...');
      deleteLocalGoal(req.params.id);
      return res.status(200).json({ success: true, message: 'Goal removed locally' });
    }

    const goal = await Goal.findById(req.params.id);

    if (!goal) {
      return res.status(404).json({ success: false, message: 'Goal not found' });
    }

    if (goal.user.toString() !== req.user.id) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }

    await goal.deleteOne();
    res.status(200).json({ success: true, message: 'Goal removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};

module.exports = {
  getGoals,
  createGoal,
  deleteGoal
};
