
'use server';

import { getSheetData, updateSheetData } from '@/lib/googleSheets';
import { revalidatePath } from 'next/cache';

export async function updateUserCoins(email: string, amount: number) {
    if (!email) {
        return { success: false, message: "Email missing." };
    }
    if (isNaN(amount) || amount === 0) {
        return { success: false, message: "Invalid amount provided." };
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
        const currentCoins = parseInt(userRow[9], 10) || 0;
        const newCoins = currentCoins + amount;

        const rowIndex = userIndex + 2;
        await updateSheetData(`'Users Sheet (For user accounts)'!J${rowIndex}`, [[newCoins]]);

        // Revalidate the admin users page to show the updated coin balance
        revalidatePath('/mayyan-admin/users');
        // Also revalidate the user-facing dashboard so they see their new balance
        revalidatePath('/dashboard');

        return { success: true, message: `Successfully updated coins by ${amount} for user ${email}.` };

    } catch (error) {
        console.error("Error updating coins:", error);
        return { success: false, message: "Failed to update coins." };
    }
}
