const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        // Correct options for modern Mongoose 7/8+
        const conn = await mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 5000, // Fail fast if no local DB found
        });
        
        // DISABLE BUFFER COMMANDS: This is critical for 100% Correct Working.
        // It prevents the "findOne() buffering timed out" error by making 
        // queries fail immediately if the connection is not established.
        mongoose.set('bufferCommands', false);

        console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    } catch (error) {
        console.error(`❌ MongoDB Connection Error: ${error.message}`);
        console.warn('⚠️ PRO TIP: Ensure MongoDB is running locally (mongodb://localhost:27017)');
    }
};

module.exports = connectDB;
