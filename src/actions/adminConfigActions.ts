
'use server';

import { z } from 'zod';
import { getSheetData, appendSheetData, updateSheetData } from '@/lib/googleSheets';
import { revalidatePath } from 'next/cache';
import type { ApiConfig, CountryConfig } from '@/types/admin';
import type { Service } from '@/types/service';

// Schema for adding a new API configuration
const ApiConfigSchema = z.object({
  name: z.string().min(1, 'API name is required.'),
  url: z.string().url('Invalid URL format.'),
  apiKey: z.string().min(1, 'API key is required.'),
  isActive: z.boolean().default(true),
});

export async function addApiConfig(formData: FormData) {
  const validatedFields = ApiConfigSchema.safeParse(Object.fromEntries(formData.entries()));

  if (!validatedFields.success) {
    return { success: false, message: 'Invalid input.', errors: validatedFields.error.flatten().fieldErrors };
  }

  try {
    await appendSheetData("'API Configs'!A:D", [[validatedFields.data.name, validatedFields.data.url, validatedFields.data.apiKey, true]]);
    revalidatePath('/mayyan-admin/api');
    return { success: true, message: 'API configuration added successfully.' };
  } catch (error) {
    console.error("Error adding API config:", error);
    return { success: false, message: 'Failed to add API configuration.' };
  }
}

export async function getApiConfigs(): Promise<ApiConfig[]> {
    try {
        const sheetData = await getSheetData("'API Configs'!A:D");
        if (!sheetData) return [];
        const rows = sheetData.slice(1); // Skip header
        return rows.map((row, index) => ({
            id: (index + 1).toString(),
            name: row[0],
            url: row[1],
            apiKey: row[2],
            isActive: row[3] === 'TRUE' || row[3] === true,
        } as ApiConfig));
    } catch (error) {
        console.error("Error fetching API configs:", error);
        return [];
    }
}


// Schema for adding a new Country configuration
const CountryConfigSchema = z.object({
    apiId: z.string().min(1),
    apiName: z.string().min(1),
    name: z.string().min(1, 'Country name is required.'),
    code: z.string().min(1, 'Country code is required.'),
    isActive: z.boolean().default(true),
});

export async function addCountryConfig(formData: FormData) {
    const validatedFields = CountryConfigSchema.safeParse(Object.fromEntries(formData.entries()));

    if (!validatedFields.success) {
        return { success: false, message: 'Invalid input.', errors: validatedFields.error.flatten().fieldErrors };
    }

    try {
        await appendSheetData("'Countries'!A:E", [[validatedFields.data.apiId, validatedFields.data.apiName, validatedFields.data.name, validatedFields.data.code, true]]);
        revalidatePath('/mayyan-admin/country');
        return { success: true, message: 'Country added successfully.' };
    } catch (error) {
        console.error("Error adding country:", error);
        return { success: false, message: 'Failed to add country.' };
    }
}

export async function getCountryConfigs(): Promise<CountryConfig[]> {
    try {
        const sheetData = await getSheetData("'Countries'!A:E");
        if (!sheetData) return [];
        const rows = sheetData.slice(1); // Skip header
        return rows.map((row, index) => ({
            id: (index + 1).toString(),
            apiId: row[0],
            apiName: row[1],
            name: row[2],
            code: row[3],
            isActive: row[4] === 'TRUE' || row[4] === true,
        } as CountryConfig));
    } catch (error) {
        console.error("Error fetching countries:", error);
        return [];
    }
}

// Schema for adding/updating a service
const ServiceSchema = z.object({
  name: z.string().min(1, 'Service name is required.'),
  apiProduct: z.string().min(1, 'API Product code is required.'),
  price: z.coerce.number().min(0, 'Price must be a positive number.'),
  countries: z.array(z.string()).min(1, 'At least one country must be selected.'),
  operators: z.array(z.string()).min(1, 'At least one operator/virtual must be selected.'),
  countryId: z.string().min(1, 'Country must be selected.'),
  countryName: z.string().min(1, 'Country name is required.'),
  isActive: z.boolean().default(true),
});

export async function addService(data: z.infer<typeof ServiceSchema>) {
    const validatedFields = ServiceSchema.safeParse(data);
    if (!validatedFields.success) {
        return { success: false, message: 'Invalid input.', errors: validatedFields.error.flatten().fieldErrors };
    }

    try {
        await appendSheetData("'Services'!A:H", [[validatedFields.data.name, validatedFields.data.apiProduct, validatedFields.data.price, validatedFields.data.countries.join(','), validatedFields.data.operators.join(','), validatedFields.data.countryId, validatedFields.data.countryName, true]]);
        revalidatePath('/mayyan-admin/social-media');
        return { success: true, message: 'Service added successfully.' };
    } catch (error) {
        console.error("Error adding service:", error);
        return { success: false, message: 'Failed to add service.' };
    }
}

export async function getServices(): Promise<Service[]> {
  try {
    const sheetData = await getSheetData("'Services'!A:H");
    if (!sheetData) return [];
    const rows = sheetData.slice(1); // Skip header
    return rows.map((row, index) => ({
      id: (index + 1).toString(),
      name: row[0],
      apiProduct: row[1],
      price: parseFloat(row[2]),
      countries: row[3].split(','),
      operators: row[4].split(','),
      countryId: row[5],
      countryName: row[6],
      isActive: row[7] === 'TRUE' || row[7] === true,
    } as Service));
  } catch (error) {
    console.error("Error fetching services:", error);
    return [];
  }
}

// Toggle API status
export async function toggleApiStatus(id: string, currentStatus: boolean) {
  try {
    const rowIndex = parseInt(id) + 1;
    await updateSheetData(`'API Configs'!D${rowIndex}`, [[!currentStatus]]);
    revalidatePath('/mayyan-admin/api');
    return { success: true, message: 'API status updated successfully.' };
  } catch (error) {
    console.error("Error toggling API status:", error);
    return { success: false, message: 'Failed to update API status.' };
  }
}

// Toggle Country status
export async function toggleCountryStatus(id: string, currentStatus: boolean) {
  try {
    const rowIndex = parseInt(id) + 1;
    await updateSheetData(`'Countries'!E${rowIndex}`, [[!currentStatus]]);
    revalidatePath('/mayyan-admin/country');
    return { success: true, message: 'Country status updated successfully.' };
  } catch (error) {
    console.error("Error toggling country status:", error);
    return { success: false, message: 'Failed to update country status.' };
  }
}

// Toggle Service status
export async function toggleServiceStatus(id: string, currentStatus: boolean) {
  try {
    const rowIndex = parseInt(id) + 1;
    await updateSheetData(`'Services'!H${rowIndex}`, [[!currentStatus]]);
    revalidatePath('/mayyan-admin/social-media');
    return { success: true, message: 'Service status updated successfully.' };
  } catch (error) {
    console.error("Error toggling service status:", error);
    return { success: false, message: 'Failed to update service status.' };
  }
}
