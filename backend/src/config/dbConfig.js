import mongoose from 'mongoose';

export const connectDB = async () => {
    try {
        // Set up event listeners before connecting
        mongoose.connection.on('error', (err) => {
            console.error('MongoDB connection error:', err);
        });

        // Connect to MongoDB
        await mongoose.connect(process.env.MONGO_URI);

        // Log success message immediately
        console.log('MongoDB connected successfully');
    } catch (error) {
        console.error('Error connecting to MongoDB:', error.message);
        process.exit(1);
    }
};