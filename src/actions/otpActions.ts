
'use server';

import * as fiveSim from '@/lib/5sim';
import { z } from 'zod';
import { getSheetData, appendSheetData, updateSheetData } from '@/lib/googleSheets';
import type { Service } from '@/types/service';
import type { CountryConfig } from '@/types/admin';

const GetNumberSchema = z.object({
  service: z.string().min(1, "Service is required."),
  country: z.string().min(1, "Country is required."),
  uid: z.string().min(1, "User ID is required."),
  provider: z.string().optional(),
});

// Helper function to get service details from Google Sheets
async function getServiceDetails(serviceName: string): Promise<Service | null> {
    try {
        const sheetData = await getSheetData("'Services'!A:J");
        if (!sheetData || sheetData.length <= 1) return null;

        const services = sheetData.slice(1); // Remove header row
        const serviceRow = services.find((row: any[]) => row[1] === serviceName && row[5] === true); // name and isActive

        if (!serviceRow) return null;

        return {
            id: serviceRow[0],
            name: serviceRow[1],
            apiProduct: serviceRow[2],
            price: parseFloat(serviceRow[3]),
            countries: serviceRow[4] ? serviceRow[4].split(',') : [],
            isActive: serviceRow[5],
            operators: serviceRow[6] ? serviceRow[6].split(',') : [],
            countryId: serviceRow[7],
            countryName: serviceRow[8],
        } as Service;
    } catch (error) {
        console.error("Error fetching service details:", error);
        return null;
    }
}

// Helper function to get country configuration by code
async function getCountryConfigByCode(countryCode: string): Promise<CountryConfig | null> {
    try {
        const sheetData = await getSheetData("'Countries'!A:F");
        if (!sheetData || sheetData.length <= 1) return null;

        const countries = sheetData.slice(1); // Remove header row
        const countryRow = countries.find((row: any[]) => row[2] === countryCode && row[5] === true); // code and isActive

        if (!countryRow) return null;

        return {
            id: countryRow[0],
            name: countryRow[1],
            code: countryRow[2],
            apiId: countryRow[3],
            apiName: countryRow[4],
            isActive: countryRow[5],
        } as CountryConfig;
    } catch (error) {
        console.error("Error fetching country config:", error);
        return null;
    }
}


export async function getNumberForService(formData: FormData) {
  const rawData = Object.fromEntries(formData.entries());
  const validatedFields = GetNumberSchema.safeParse(rawData);

  if (!validatedFields.success) {
    return { success: false, message: 'Invalid input.', errors: validatedFields.error.flatten().fieldErrors };
  }

    const { service, country, uid } = validatedFields.data;

    const serviceConfig = await getServiceDetails(service);
    if (!serviceConfig) {
      return { success: false, message: 'Configuration for the selected service not found.' };
    }

    try {
      // Get user data from Google Sheets
      const userSheetData = await getSheetData("'Users Sheet (For user accounts)'!A:M");
      if (!userSheetData || userSheetData.length <= 1) {
        return { success: false, message: "User data not available." };
      }

      const users = userSheetData.slice(1); // Remove header row
      const userRow = users.find((row: any[]) => row[2] === uid); // email as uid

      if (!userRow) {
          return { success: false, message: "User not found." };
      }

      const userData = {
        email: userRow[2],
        coins: parseInt(userRow[9], 10) || 0,
      };
      const numberCost = serviceConfig.price;

      if (userData.coins < numberCost) {
          return { success: false, message: `Not enough coins. You need ${numberCost} coins.` };
      }

      // Use provider from formData if provided, else fallback to 'any'
      const operator = validatedFields.data.provider && validatedFields.data.provider !== 'random'
        ? validatedFields.data.provider
        : 'any';

      // Get API ID from country configuration
      const countryConfig = await getCountryConfigByCode(country);
      const apiId = countryConfig?.apiId;

      const buyResult = await fiveSim.buyNumber(country, serviceConfig.apiProduct, operator, apiId);

      if (!buyResult.success || !buyResult.data) {
        return { success: false, message: `Could not get a number: ${buyResult.message}.` };
      }

      // Deduct coins from user
      const userIndex = users.findIndex((row: any[]) => row[2] === uid);
      const rowIndex = userIndex + 2; // 1 for header, 1 for 0-based index
      const newCoinBalance = userData.coins - numberCost;
      await updateSheetData(`'Users Sheet (For user accounts)'!J${rowIndex}`, [[newCoinBalance]]);

      const orderData = buyResult.data;

      // Log the OTP request to Google Sheets
      const otpLogRow = [
        uid,
        userData.email,
        orderData.id,
        service,
        country,
        orderData.phone,
        numberCost,
        'PENDING',
        new Date().toISOString(),
        '', // smsCode
        '', // receivedTimestamp
        '', // cancelledTimestamp
        operator,
        apiId || '',
      ];
      await appendSheetData("'OTP Logs (Admin)'!A:N", [otpLogRow]);

      return {
        success: true,
        message: 'Number acquired successfully!',
        order: {
          id: orderData.id,
          number: orderData.phone,
          cost: numberCost,
        },
        newCoinBalance,
      };
    } catch (error) {
       const errorMessage = error instanceof Error ? error.message : "An unknown server error occurred while getting number.";
       return { success: false, message: errorMessage };
    }
}

const CheckSmsSchema = z.object({
    orderId: z.coerce.number().min(1),
});

export async function checkSms(formData: FormData) {
    const rawData = Object.fromEntries(formData.entries());
    const validatedFields = CheckSmsSchema.safeParse(rawData);
    if (!validatedFields.success) {
        return { success: false, message: 'Invalid order ID.' };
    }
    const { orderId } = validatedFields.data;

    try {
        // Get order details from Google Sheets
        const otpLogsData = await getSheetData("'OTP Logs (Admin)'!A:N");
        if (!otpLogsData || otpLogsData.length <= 1) {
            return { success: false, message: 'Order logs not available.' };
        }

        const logs = otpLogsData.slice(1); // Remove header row
        const orderRow = logs.find((row: any[]) => parseInt(row[2], 10) === orderId); // orderId

        if (!orderRow) {
            return { success: false, message: 'Order not found.' };
        }

        const countryConfig = await getCountryConfigByCode(orderRow[4]); // country
        const apiId = countryConfig?.apiId;

        const result = await fiveSim.checkOrder(orderId, apiId);
        if (!result.success || !result.data) {
            return { success: false, message: result.message || 'Failed to check order status.' };
        }

        const orderStatus = result.data;
        if (orderStatus.status === 'RECEIVED' && orderStatus.sms && orderStatus.sms.length > 0) {
            const smsCode = orderStatus.sms[0].code;

            // Update the OTP log in Google Sheets
            const orderIndex = logs.findIndex((row: any[]) => parseInt(row[2], 10) === orderId);
            const rowIndex = orderIndex + 2; // 1 for header, 1 for 0-based index

            await updateSheetData(`'OTP Logs (Admin)'!H${rowIndex}`, [['RECEIVED']]); // status
            await updateSheetData(`'OTP Logs (Admin)'!J${rowIndex}`, [[smsCode]]); // smsCode
            await updateSheetData(`'OTP Logs (Admin)'!K${rowIndex}`, [[new Date().toISOString()]]); // receivedTimestamp

            return { success: true, status: 'RECEIVED', code: smsCode };
        }

        return { success: true, status: orderStatus.status, code: null };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown server error occurred while checking SMS.";
        return { success: false, message: errorMessage };
    }
}

const CancelOrderSchema = z.object({
  orderId: z.coerce.number().min(1),
  uid: z.string().min(1),
  cost: z.coerce.number().min(0),
});

export async function cancelOrder(formData: FormData) {
    const rawData = Object.fromEntries(formData.entries());
    const validatedFields = CancelOrderSchema.safeParse(rawData);
    if (!validatedFields.success) {
        return { success: false, message: 'Invalid input.' };
    }
    const { orderId, uid, cost } = validatedFields.data;

    try {
        // Get order details from Google Sheets
        const otpLogsData = await getSheetData("'OTP Logs (Admin)'!A:N");
        if (!otpLogsData || otpLogsData.length <= 1) {
            return { success: false, message: 'Order logs not available.' };
        }

        const logs = otpLogsData.slice(1); // Remove header row
        const orderRow = logs.find((row: any[]) => parseInt(row[2], 10) === orderId); // orderId

        if (!orderRow) {
            return { success: false, message: 'Order not found.' };
        }

        const cancelCountryConfig = await getCountryConfigByCode(orderRow[4]); // country
        const cancelApiId = cancelCountryConfig?.apiId;

        const cancelResult = await fiveSim.cancelOrder(orderId, cancelApiId);
        if (!cancelResult.success) {
            return { success: false, message: `Cancellation failed: ${cancelResult.message}` };
        }

        // Refund coins to user
        const userSheetData = await getSheetData("'Users Sheet (For user accounts)'!A:M");
        if (userSheetData && userSheetData.length > 1) {
            const users = userSheetData.slice(1);
            const userIndex = users.findIndex((row: any[]) => row[2] === uid); // email
            if (userIndex !== -1) {
                const rowIndex = userIndex + 2;
                const currentCoins = parseInt(users[userIndex][9], 10) || 0;
                const newCoinBalance = currentCoins + cost;
                await updateSheetData(`'Users Sheet (For user accounts)'!J${rowIndex}`, [[newCoinBalance]]);
            }
        }

        // Update the OTP log status
        const orderIndex = logs.findIndex((row: any[]) => parseInt(row[2], 10) === orderId);
        const rowIndex = orderIndex + 2;

        await updateSheetData(`'OTP Logs (Admin)'!H${rowIndex}`, [['CANCELLED']]); // status
        await updateSheetData(`'OTP Logs (Admin)'!L${rowIndex}`, [[new Date().toISOString()]]); // cancelledTimestamp

        return {
            success: true,
            message: `Order cancelled successfully. ${cost} coins refunded.`,
            newCoinBalance: undefined, // We don't return this for simplicity
        };
    } catch(error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown server error occurred while cancelling order.";
        return { success: false, message: errorMessage };
    }
}

export async function getServices() {
  try {
    const sheetData = await getSheetData("'Services'!A:J");
    if (!sheetData || sheetData.length <= 1) return [];

    const services = sheetData.slice(1); // Remove header row
    const activeServices = services.filter((row: any[]) => row[5] === true); // isActive

    return activeServices.map((row: any[]) => ({
      id: row[0],
      name: row[1],
      apiProduct: row[2],
      price: parseFloat(row[3]),
      countries: row[4] ? row[4].split(',') : [],
      isActive: row[5],
      operators: row[6] ? row[6].split(',') : [],
      countryId: row[7],
      countryName: row[8],
    } as Service)).sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    console.error("Error fetching services:", error);
    return [];
  }
}
