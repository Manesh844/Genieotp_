
'use server';

import { z } from 'zod';
import { getSheetData } from '@/lib/googleSheets';
import type { User } from '@/types/user';

const AdminLoginSchema = z.object({
  email: z.string().email(),
  username: z.string(),
  password: z.string(),
});

// This is a server action. The environment variables are only accessible on the server,
// ensuring they are never exposed to the client-side browser.
export async function handleAdminLogin(formData: FormData) {
  const validatedFields = AdminLoginSchema.safeParse(Object.fromEntries(formData.entries()));

  if (!validatedFields.success) {
    return { success: false, message: 'Invalid input.' };
  }

  const { email, username, password } = validatedFields.data;

  // As requested, hardcoding the admin credentials for now.
  // In a production environment, these should come from environment variables.
  const adminEmail = "genieotp@gmail.com";
  const adminUsername = "Genieotp";
  const adminPassword = "Genieotp(12)";

  const isEmailValid = email === adminEmail;
  const isUsernameValid = username === adminUsername;
  const isPasswordValid = password === adminPassword;

  if (isEmailValid && isUsernameValid && isPasswordValid) {
    // In a real-world scenario, you would create a secure, encrypted session cookie here.
    return { success: true, message: 'Login successful' };
  } else {
    // Generic error message to prevent leaking information about which field was incorrect.
    return { success: false, message: 'Invalid credentials. Please try again.' };
  }
}

export async function getUsers(): Promise<User[]> {
  try {
    const sheetData = await getSheetData("'Users Sheet (For user accounts)'!A:M");
    if (!sheetData || sheetData.length <= 1) return [];

    const users = sheetData.slice(1); // Remove header row

    return users.map((row: any[]) => ({
      uid: row[2] || '', // email as uid
      email: row[2] || '',
      firstName: row[0] || '',
      lastName: row[1] || '',
      gender: row[7] || '',
      province: row[5] || '',
      city: row[6] || '',
      phoneNumber: row[4] || '',
      referralCode: row[8] || '',
      referrerCode: row[12] || '',
      coins: parseInt(row[9], 10) || 0,
      joinDate: row[10] || '',
      lastLogin: row[11] || '',
      status: 'Active' as const, // Default status since not in sheet
    } as User)).sort((a, b) => new Date(b.joinDate).getTime() - new Date(a.joinDate).getTime());
  } catch (error) {
    console.error("Error fetching users:", error);
    return [];
  }
}

export async function getTransactions(): Promise<any[]> {
  try {
    const sheetData = await getSheetData("'Transactions'!A:H");
    if (!sheetData || sheetData.length <= 1) return [];

    const transactions = sheetData.slice(1); // Remove header row

    return transactions.slice(0, 10).map((row: any[]) => ({
      id: row[0] || '',
      uid: row[1] || '',
      userEmail: row[2] || '',
      type: row[3] || '',
      amount: parseFloat(row[4]) || 0,
      description: row[5] || '',
      date: row[6] || '',
      status: row[7] || '',
    })).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  } catch (error) {
    console.error("Error fetching transactions:", error);
    return [];
  }
}

export async function getDashboardStats() {
  try {
    const [usersSheet, transactionsSheet, apiConfigsSheet, countriesSheet, servicesSheet] = await Promise.all([
      getSheetData("'Users Sheet (For user accounts)'!A:M"),
      getSheetData("'Transactions'!A:H"),
      getSheetData("'API Configs'!A:G"),
      getSheetData("'Countries'!A:F"),
      getSheetData("'Services'!A:J"),
    ]);

    return {
      totalUsers: usersSheet ? usersSheet.length - 1 : 0,
      totalTransactions: transactionsSheet ? transactionsSheet.length - 1 : 0,
      totalApiConfigs: apiConfigsSheet ? apiConfigsSheet.length - 1 : 0,
      totalCountries: countriesSheet ? countriesSheet.length - 1 : 0,
      totalServices: servicesSheet ? servicesSheet.length - 1 : 0,
    };
  } catch (error) {
    console.error("Error fetching dashboard stats:", error);
    return {
      totalUsers: 0,
      totalTransactions: 0,
      totalApiConfigs: 0,
      totalCountries: 0,
      totalServices: 0,
    };
  }
}
