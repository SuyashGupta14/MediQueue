/**
 * One-time migration: Fix stale IN_PROGRESS tokens from previous days
 * 
 * This script marks all IN_PROGRESS tokens from days other than today as CANCELLED
 * This resolves the issue where doctors can't start consultations due to stale tokens
 * 
 * Usage: node src/scripts/fixStaleInProgressTokens.js
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Token, { TOKEN_STATUS } from '../models/tokenModel.js';

dotenv.config();

const fixStaleTokens = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/mediqueue');
    console.log('✅ Connected to MongoDB');

    // Get today's date boundaries
    const today = new Date();
    const tokenDateStart = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );
    const tokenDateEnd = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + 1
    );

    // Find all IN_PROGRESS tokens that are NOT from today
    const staleTokens = await Token.find({
      status: TOKEN_STATUS.IN_PROGRESS,
      tokenDate: {
        $not: {
          $gte: tokenDateStart,
          $lt: tokenDateEnd,
        },
      },
    });

    if (staleTokens.length === 0) {
      console.log('✅ No stale IN_PROGRESS tokens found. Database is clean!');
      await mongoose.connection.close();
      return;
    }

    console.log(`⚠️  Found ${staleTokens.length} stale IN_PROGRESS token(s) from previous days:`);
    staleTokens.forEach((token, index) => {
      console.log(
        `   ${index + 1}. Token #${token.tokenNumber} (${token.tokenDate.toLocaleDateString()}) - Doctor: ${token.doctorId}`
      );
    });

    // Update stale tokens to CANCELLED status
    const result = await Token.updateMany(
      {
        status: TOKEN_STATUS.IN_PROGRESS,
        tokenDate: {
          $not: {
            $gte: tokenDateStart,
            $lt: tokenDateEnd,
          },
        },
      },
      {
        $set: { status: TOKEN_STATUS.CANCELLED },
      }
    );

    console.log(
      `\n✅ Fixed ${result.modifiedCount} stale token(s) - marked as CANCELLED`
    );
    console.log('✅ Doctors can now start new consultations without conflicts!');

    await mongoose.connection.close();
  } catch (error) {
    console.error('❌ Error fixing stale tokens:', error.message);
    process.exit(1);
  }
};

fixStaleTokens();
