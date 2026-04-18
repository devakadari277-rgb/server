const fs = require('fs');
const path = require('path');

const STORAGE_PATH = path.join(__dirname, '../data/local_storage.json');
const GOALS_PATH = path.join(__dirname, '../data/local_goals.json'); // Separate file for goals stability

// Ensure data directory exists
if (!fs.existsSync(path.join(__dirname, '../data'))) {
    fs.mkdirSync(path.join(__dirname, '../data'), { recursive: true });
}

const readStorage = (filePath = STORAGE_PATH) => {
    try {
        if (!fs.existsSync(filePath)) return [];
        const data = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        console.error(`Error reading from ${filePath}:`, err.message);
        return [];
    }
};

const writeStorage = (data, filePath = STORAGE_PATH) => {
    try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
        return true;
    } catch (err) {
        console.error(`Error writing to ${filePath}:`, err.message);
        return false;
    }
};

const getLocalTransactions = (filters = {}) => {
    let data = readStorage();
    if (filters.type) {
        data = data.filter(t => t.type === filters.type.toLowerCase());
    }
    if (filters.category) {
        data = data.filter(t => t.category === filters.category);
    }
    // Simple sort by date descend by default
    return data.sort((a, b) => new Date(b.date) - new Date(a.date));
};

const addLocalTransaction = (tx) => {
    const data = readStorage();
    const newTx = {
        ...tx,
        _id: `local_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        createdAt: new Date().toISOString(),
        isLocal: true
    };
    data.push(newTx);
    writeStorage(data);
    return newTx;
};

const deleteLocalTransaction = (id) => {
    const data = readStorage();
    const filtered = data.filter(t => t._id !== id);
    return writeStorage(filtered);
};

const updateLocalTransaction = (id, updates) => {
    const data = readStorage();
    const index = data.findIndex(t => t._id === id);
    if (index === -1) return null;
    
    data[index] = { ...data[index], ...updates, updatedAt: new Date().toISOString() };
    writeStorage(data);
    return data[index];
};

const getLocalSummary = (userId) => {
    const txs = readStorage();
    const totals = txs.reduce((acc, t) => {
        const amount = parseFloat(t.amount);
        if (t.type === 'income') acc.income += amount;
        else if (t.type === 'expense') acc.expense += amount;
        else if (t.type === 'savings') acc.balance += amount; // Handled as balance/savings
        return acc;
    }, { income: 0, expense: 0, balance: 0 });
    
    return {
        income: totals.income,
        expense: totals.expense,
        balance: totals.income - totals.expense + totals.balance
    };
};

// --- GOAL ACTIONS ---

const getLocalGoals = () => {
    return readStorage(GOALS_PATH);
};

const getLocalCategoryBreakdown = (year) => {
    const txs = readStorage().filter(t => {
        const d = new Date(t.date);
        return d.getFullYear().toString() === year.toString() && t.type === 'expense';
    });
    
    const cats = {};
    txs.forEach(t => {
        cats[t.category] = (cats[t.category] || 0) + parseFloat(t.amount);
    });
    
    return {
        labels: Object.keys(cats),
        data: Object.values(cats)
    };
};

const getLocalSpendingTrend = (year) => {
    const txs = readStorage().filter(t => {
        const d = new Date(t.date);
        return d.getFullYear().toString() === year.toString();
    });

    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const result = {
        labels: months,
        income: new Array(12).fill(0),
        expense: new Array(12).fill(0),
        savings: new Array(12).fill(0)
    };

    txs.forEach(t => {
        const monthIdx = new Date(t.date).getMonth();
        const amount = parseFloat(t.amount);
        if (t.type === 'income') result.income[monthIdx] += amount;
        else if (t.type === 'expense') result.expense[monthIdx] += amount;
        else if (t.type === 'savings') result.savings[monthIdx] += amount;
    });

    return result;
};

const addLocalGoal = (goalData) => {
    const goals = readStorage(GOALS_PATH);
    const newGoal = {
        _id: `goal_${Date.now()}`,
        ...goalData,
        current_amount: parseFloat(goalData.current_amount || 0),
        target_amount: parseFloat(goalData.target_amount),
        createdAt: new Date().toISOString()
    };
    goals.push(newGoal);
    writeStorage(goals, GOALS_PATH);
    return newGoal;
};

const deleteLocalGoal = (id) => {
    const goals = readStorage(GOALS_PATH);
    const filtered = goals.filter(g => g._id !== id);
    return writeStorage(filtered, GOALS_PATH);
};

const clearLocalGoals = () => {
    return writeStorage([], GOALS_PATH);
};

module.exports = {
    getLocalTransactions,
    addLocalTransaction,
    deleteLocalTransaction,
    updateLocalTransaction,
    getLocalSummary,
    getLocalGoals,
    getLocalCategoryBreakdown,
    getLocalSpendingTrend,
    addLocalGoal,
    deleteLocalGoal,
    clearLocalGoals
};
