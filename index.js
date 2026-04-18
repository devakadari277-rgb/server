require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

// GLOBAL MONGOOSE SETTINGS: Pre-emptively disable buffering for "100% Correct Executed" mode.
mongoose.set('bufferCommands', false);

const User = require('./models/User');
const connectDB = require('./config/db');
const keepAlive = require('./utils/keepAlive');

// Ensure Demo User exists for "Zero Login" experience
const seedDemoUser = async () => {
    try {
        if (mongoose.connection.readyState !== 1) {
            console.warn('📡 [Local Mode] Database not connected. Skipping DB seeding.');
            return;
        }
        const demoEmail = 'devakumar@example.com';
        const userExists = await User.findOne({ email: demoEmail });
        
        if (!userExists) {
            console.log('🌱 Seeding Demo User...');
            await User.create({
                name: 'Devakumar',
                email: demoEmail,
                password: 'demo_password_123',
                isDemo: true
            });
            console.log('✅ Demo User seeded successfully.');
        }
    } catch (err) {
        console.error('❌ Error seeding demo user:', err.message);
    }
};

const startServer = async () => {
    try {
        // Connect to MongoDB (Awaiting here ensures connection is ready before queries)
        await connectDB();
        
        // Seed Demo User after connection
        await seedDemoUser();

        // Initialize Keep-Alive for OnRender
        keepAlive();

        const app = express();
        
        // Middleware
        app.use(express.json());
        app.use(cors());
        
        // Database status middleware (Allows Local Mode Fallback)
        app.use((req, res, next) => {
            const dbStatus = mongoose.connection.readyState;
            if (dbStatus !== 1 && req.path.startsWith('/api')) {
                console.warn(`📡 [SYSTEM NOTICE] Database Status: ${dbStatus}. Engaging Local Storage Fallback for ${req.path}`);
            }
            next();
        });

        // Mount Routes
        app.use('/api/auth', require('./routes/authRoutes'));
        app.use('/api/transactions', require('./routes/transactionRoutes'));
        app.use('/api/budgets', require('./routes/budgetRoutes'));

        // Root route
        app.get('/', (req, res) => {
            res.send('API is running...');
        });

        // Error handling middleware
        app.use((err, req, res, next) => {
            const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
            res.status(statusCode);
            res.json({
                message: err.message,
                stack: process.env.NODE_ENV === 'production' ? null : err.stack,
            });
        });

        const PORT = process.env.PORT || 5001;

        app.listen(PORT, () => {
            console.log(`🚀 Server running on port ${PORT}`);
        });

    } catch (err) {
        console.error('❌ Server failed to start:', err.message);
    }
};

startServer();

// Handle unhandled promise rejections
process.on('unhandledRejection', (err, promise) => {
    console.error(`❌ Unhandled Rejection: ${err.message}`);
});
