'use server';

import { z } from 'zod';
import { appendSheetData, getSheetData, updateSheetData } from '@/lib/googleSheets';
import bcrypt from 'bcryptjs';
import type { UserProfile } from '@/types/user';
import { cookies } from 'next/headers';
import { generateUniqueReferralCode, isValidReferralCode } from '@/lib/referralUtils';

const NewUserSchema = z.object({
  email: z.string().email(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  gender: z.string().optional(),
  city: z.string().optional(),
  province: z.string().optional(),
  phoneNumber: z.string().optional(),
  referralCode: z.string().optional().refine(val => !val || isValidReferralCode(val), {
    message: "Invalid referral code format",
  }),
  password: z.string(),
});

const LoginUserSchema = z.object({
    email: z.string().email(),
    password: z.string(),
});

const UpdateUserSchema = z.object({
    email: z.string().email(),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    gender: z.string().optional(),
    city: z.string().optional(),
    province: z.string().optional(),
    phoneNumber: z.string().optional(),
});

const ForgotPasswordSchema = z.object({
    email: z.string().email(),
});

export const createUserProfile = async (userData: z.infer<typeof NewUserSchema>) => {
  try {
    // Handle Google Sheets data
    const sheetData = await getSheetData("'Users Sheet (For user accounts)'!A:M");
    let existingCodes = new Set<string>();
    let referrerCode: string | undefined;

    if (sheetData) {
        const users = sheetData.slice(1);
        const existingUser = users.find((row: any[]) => row[2] === userData.email);
        if (existingUser) {
            return { success: false, message: "An account with this email already exists." };
        }

        // Collect existing referral codes
        users.forEach((row: any[]) => {
          if (row[8] && row[8] !== '') {
            existingCodes.add(row[8]);
          }
        });

        // Validate referrer code if provided
        if (userData.referralCode) {
          const referrer = users.find((row: any[]) => row[8] === userData.referralCode);
          if (!referrer) {
            return { success: false, message: "Invalid referral code." };
          }
          referrerCode = userData.referralCode;
        }
    }

    // Generate unique referral code
    const referralCode = generateUniqueReferralCode(userData.firstName || 'User', existingCodes);

    // Hash password for Google Sheets
    const hashedPassword = await bcrypt.hash(userData.password, 10);

    const userRow = [
      userData.firstName || '',
      userData.lastName || '',
      userData.email,
      hashedPassword,
      userData.phoneNumber || '',
      userData.province || '',
      userData.city || '',
      userData.gender || '',
      referralCode,
      0, // Initial coins
      new Date().toISOString(),
      new Date().toISOString(),
      referrerCode || '',
    ];
    await appendSheetData("'Users Sheet (For user accounts)'!A:M", [userRow]);

    await setUserCookie(userData.email);

    return { success: true, message: "User profile created successfully!" };
  } catch (error: any) {
    console.error("Error creating user profile:", error);
    return { success: false, message: "Failed to create user profile." };
  }
};

export const assignReferralCode = async (email: string) => {
  try {
    const sheetData = await getSheetData("'Users Sheet (For user accounts)'!A:M");
    if (!sheetData) {
      return { success: false, message: "Could not fetch user data." };
    }

    const users = sheetData.slice(1);
    const userIndex = users.findIndex((row: any[]) => row[2] === email);

    if (userIndex === -1) {
      return { success: false, message: 'User not found.' };
    }

    const userRow = users[userIndex];
    if (userRow[8] && userRow[8] !== '') {
      return { success: true, referralCode: userRow[8] };
    }

    const existingCodes = new Set<string>();
    users.forEach((row: any[]) => {
      if (row[8] && row[8] !== '') {
        existingCodes.add(row[8]);
      }
    });

    const newReferralCode = generateUniqueReferralCode(userRow[0] || 'User', existingCodes);
    const rowIndex = userIndex + 2;

    await updateSheetData(`'Users Sheet (For user accounts)'!I${rowIndex}`, [[newReferralCode]]);

    return { success: true, referralCode: newReferralCode };
  } catch (error) {
    console.error("Error assigning referral code:", error);
    return { success: false, message: 'Failed to assign referral code.' };
  }
};

export const loginUser = async (credentials: z.infer<typeof LoginUserSchema>) => {
    try {
        const sheetData = await getSheetData("'Users Sheet (For user accounts)'!A:M");
        if (!sheetData) {
            return { success: false, message: "Could not fetch user data." };
        }

        const users = sheetData.slice(1); // Remove header row
        const userRow = users.find((row: any[]) => row[2] === credentials.email);

        if (!userRow) {
            return { success: false, message: "Invalid email or password." };
        }

        const hashedPassword = userRow[3];
        if (!hashedPassword) {
            return { success: false, message: "User data is corrupted (missing password)." };
        }

        const isPasswordValid = await bcrypt.compare(credentials.password, hashedPassword);

        if (!isPasswordValid) {
            return { success: false, message: "Invalid email or password." };
        }

        const userIndex = users.findIndex((row: any[]) => row[2] === credentials.email);
        const rowIndex = userIndex + 2; // 1 for header, 1 for 0-based index
        const newLastLogin = new Date().toISOString();

        // Update last login
        await updateSheetData(`'Users Sheet (For user accounts)'!L${rowIndex}`, [[newLastLogin]]);
        
        const coins = parseInt(userRow[9], 10);
        const userProfile: UserProfile = {
            uid: credentials.email, // Using email as UID
            email: userRow[2],
            firstName: userRow[0],
            lastName: userRow[1],
            phoneNumber: userRow[4],
            province: userRow[5],
            city: userRow[6],
            gender: userRow[7],
            referralCode: userRow[8] || '',
            referrerCode: userRow[12] || undefined,
            coins: isNaN(coins) ? 0 : coins,
            joinDate: userRow[10],
            lastLogin: newLastLogin,
            status: 'Active'
        };

        await setUserCookie(credentials.email);

        return { success: true, data: userProfile, message: "Login successful!" };
    } catch (error) {
        console.error("Error logging in user:", error);
        return { success: false, message: "An error occurred during login." };
    }
}

export async function getUserProfileByEmail(email: string): Promise<{ success: boolean; data?: UserProfile; message: string }> {
    if (!email) {
        return { success: false, message: 'Email is required.' };
    }

    try {
        const sheetData = await getSheetData("'Users Sheet (For user accounts)'!A:M");
        if (!sheetData) {
            return { success: false, message: "Could not fetch user data." };
        }

        const users = sheetData.slice(1); // Remove header row
        const userRow = users.find((row: any[]) => row[2] === email);

        if (userRow) {
            const coins = parseInt(userRow[9], 10);
            const profile: UserProfile = {
                uid: email,
                email: userRow[2],
                coins: isNaN(coins) ? 0 : coins,
                firstName: userRow[0],
                lastName: userRow[1],
                gender: userRow[7],
                phoneNumber: userRow[4],
                city: userRow[6],
                province: userRow[5],
                referralCode: userRow[8] || '',
                referrerCode: userRow[12] || undefined,
                joinDate: userRow[10],
                lastLogin: userRow[11],
                status: 'Active',
            };
            return { success: true, data: profile, message: 'User data fetched.' };
        } else {
            return { success: false, message: 'User profile not found.' };
        }
    } catch (error) {
        console.error("Error fetching user profile:", error);
        return { success: false, message: 'Failed to fetch user data.' };
    }
}

export async function updateUserCoins(email: string, newCoinBalance: number): Promise<{ success: boolean; message: string }> {
    if (!email) {
        return { success: false, message: 'Email is required.' };
    }

    try {
        const sheetData = await getSheetData("'Users Sheet (For user accounts)'!A:M");
        if (!sheetData) {
            return { success: false, message: "Could not fetch user data." };
        }

        const users = sheetData.slice(1);
        const userIndex = users.findIndex((row: any[]) => row[2] === email);

        if (userIndex === -1) {
            return { success: false, message: 'User not found.' };
        }

        const userRow = users[userIndex];
        const oldCoinBalance = parseInt(userRow[9], 10) || 0;
        const rowIndex = userIndex + 2; // 1 for header, 1 for 0-based index

        // Update user's coin balance
        await updateSheetData(`'Users Sheet (For user accounts)'!J${rowIndex}`, [[newCoinBalance]]);

        // Check for referral credit
        const referrerCode = userRow[12]; // Column M
        if (referrerCode && referrerCode !== '') {
            const referrerIndex = users.findIndex((row: any[]) => row[8] === referrerCode);
            if (referrerIndex !== -1) {
                const referrerRow = users[referrerIndex];
                const referrerOldCoins = parseInt(referrerRow[9], 10) || 0;
                const coinDifference = newCoinBalance - oldCoinBalance;
                if (coinDifference > 0) {
                    const referralCredit = Math.floor(coinDifference * 0.2); // 20% credit
                    if (referralCredit > 0) {
                        const newReferrerCoins = referrerOldCoins + referralCredit;
                        const referrerRowIndex = referrerIndex + 2;
                        await updateSheetData(`'Users Sheet (For user accounts)'!J${referrerRowIndex}`, [[newReferrerCoins]]);
                        console.log(`Referral credit: ${referralCredit} coins added to referrer ${referrerCode}`);
                    }
                }
            }
        }

        return { success: true, message: 'Coin balance updated successfully.' };
    } catch (error) {
        console.error("Error updating coins:", error);
        return { success: false, message: 'Failed to update coins.' };
    }
}

export const updateUserProfile = async (userData: z.infer<typeof UpdateUserSchema>) => {
    try {
        const sheetData = await getSheetData("'Users Sheet (For user accounts)'!A:M");
        if (!sheetData) {
            return { success: false, message: "Could not fetch user data." };
        }

        const users = sheetData.slice(1);
        const userIndex = users.findIndex((row: any[]) => row[2] === userData.email);

        if (userIndex === -1) {
            return { success: false, message: 'User not found.' };
        }

        const rowIndex = userIndex + 2; // 1 for header, 1 for 0-based index
        const userRow = users[userIndex];

        const updatedRow = [
            userData.firstName !== undefined ? userData.firstName : userRow[0],
            userData.lastName !== undefined ? userData.lastName : userRow[1],
            userRow[2], // email not changed
            userRow[3], // password not changed
            userData.phoneNumber !== undefined ? userData.phoneNumber : userRow[4],
            userData.province !== undefined ? userData.province : userRow[5],
            userData.city !== undefined ? userData.city : userRow[6],
            userData.gender !== undefined ? userData.gender : userRow[7],
            userRow[8], // referral code not changed
            userRow[9], // coins not changed
            userRow[10], // join date not changed
            userRow[11], // last login not changed here
        ];

        await updateSheetData(`'Users Sheet (For user accounts)'!A${rowIndex}:L${rowIndex}`, [updatedRow]);

        return { success: true, message: 'User profile updated successfully.' };
    } catch (error) {
        console.error("Error updating user profile:", error);
        return { success: false, message: 'Failed to update user profile.' };
    }
};

export const forgotPassword = async (data: z.infer<typeof ForgotPasswordSchema>) => {
    try {
        const sheetData = await getSheetData("'Users Sheet (For user accounts)'!A:L");
        if (!sheetData) {
            return { success: false, message: "Could not fetch user data." };
        }

        const users = sheetData.slice(1); // Remove header row
        const userRow = users.find((row: any[]) => row[2] === data.email);

        if (!userRow) {
            // Don't reveal if user exists or not for security reasons
            return { success: true, message: "If an account with this email exists, a password reset link has been sent." };
        }
        
        console.log(`Password reset requested for ${data.email}. In a real app, an email would be sent.`);

        return { success: true, message: "If an account with this email exists, a password reset link has been sent." };

    } catch (error) {
        console.error("Error in forgotPassword:", error);
        return { success: false, message: "An error occurred." };
    }
};

export const setUserCookie = async (email: string) => {
  const cookieStore = await cookies();
  cookieStore.set('userEmail', email, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 7, // 1 week
    path: '/',
  });
};

export const clearUserCookie = async () => {
  const cookieStore = await cookies();
  cookieStore.set('userEmail', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: 0, // Expire immediately
    path: '/',
  });
};

export async function getReferralStats(email: string): Promise<{ referralsCount: number; totalEarned: number; success: boolean; message: string }> {
  if (!email) {
    return { referralsCount: 0, totalEarned: 0, success: false, message: 'Email is required.' };
  }

  try {
    const sheetData = await getSheetData("'Users Sheet (For user accounts)'!A:M");
    if (!sheetData) {
      return { referralsCount: 0, totalEarned: 0, success: false, message: "Could not fetch user data." };
    }

    const users = sheetData.slice(1);

    // Find user's referral code
    const userRow = users.find((row: any[]) => row[2] === email);
    if (!userRow) {
      return { referralsCount: 0, totalEarned: 0, success: false, message: 'User not found.' };
    }

    const userReferralCode = userRow[8];
    if (!userReferralCode) {
      return { referralsCount: 0, totalEarned: 0, success: true, message: 'No referral code found.' };
    }

    // Count referrals
    const referrals = users.filter((row: any[]) => row[12] === userReferralCode);
    const referralsCount = referrals.length;

    // For now, totalEarned is 0 since we don't track individual earnings yet
    // In a real implementation, you'd have a separate table for referral earnings
    const totalEarned = 0;

    return { referralsCount, totalEarned, success: true, message: 'Referral stats fetched.' };
  } catch (error) {
    console.error("Error fetching referral stats:", error);
    return { referralsCount: 0, totalEarned: 0, success: false, message: 'Failed to fetch referral stats.' };
  }
}

export const submitPaymentForVerification = async (formData: FormData) => {
  const rawData = {
    uid: formData.get('uid'),
    userEmail: formData.get('userEmail'),
    amount: formData.get('amount'),
    paymentMethod: formData.get('paymentMethod'),
  };

  // You can add validation here with Zod if you like

  try {
    const sheetName = "'Payment Verifications'";
    const range = `${sheetName}!A:F`;
    
    const newRow = [
      new Date().toISOString(),
      rawData.uid,
      rawData.userEmail,
      rawData.amount,
      rawData.paymentMethod,
      'PENDING', // Initial status
    ];

    await appendSheetData(range, [newRow]);

    return { success: true, message: 'Payment verification submitted successfully.' };
  } catch (error) {
    console.error("Error submitting payment verification:", error);
    return { success: false, message: 'Failed to submit payment verification.' };
  }
};
