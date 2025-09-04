'use client';

import { useState, useEffect, useTransition } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Plus, Edit, Trash2, Power, Loader2 } from 'lucide-react';
import { getApiConfigs, getCountryConfigs, addCountryConfig, toggleCountryStatus } from '@/actions/adminConfigActions';
import type { ApiConfig, CountryConfig } from '@/types/admin';
import { useToast } from '@/hooks/use-toast';

export default function CountryManagement() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  const [countries, setCountries] = useState<CountryConfig[]>([]);
  const [apis, setApis] = useState<ApiConfig[]>([]);

  const [countryName, setCountryName] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [selectedApiId, setSelectedApiId] = useState('');
  const [selectedApiName, setSelectedApiName] = useState('');

  const fetchCountries = async () => {
    setIsLoading(true);
    const fetchedCountries = await getCountryConfigs();
    const fetchedApis = await getApiConfigs();
    setCountries(fetchedCountries);
    setApis(fetchedApis);
    setIsLoading(false);
  };

  useEffect(() => {
    fetchCountries();
  }, []);

  const handleAddCountry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!countryName || !countryCode || !selectedApiId) {
      toast({ title: "Error", description: "Please fill all fields.", variant: "destructive" });
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append('name', countryName);
      formData.append('code', countryCode);
      formData.append('apiId', selectedApiId);
      formData.append('apiName', selectedApiName);

      const result = await addCountryConfig(formData);

      if (result.success) {
        toast({ title: "Success", description: "Country added successfully." });
        setCountryName('');
        setCountryCode('');
        setSelectedApiId('');
        setSelectedApiName('');
        setIsAddDialogOpen(false);
        await fetchCountries();
      } else {
        toast({ title: "Error", description: result.message, variant: "destructive" });
      }
    });
  };

  const handleToggleStatus = async (id: string, currentStatus: boolean) => {
    startTransition(async () => {
      const result = await toggleCountryStatus(id, currentStatus);
      if (result.success) {
        toast({ title: "Success", description: result.message });
        await fetchCountries();
      } else {
        toast({ title: "Error", description: result.message, variant: "destructive" });
      }
    });
  };

  const filteredCountries = countries.filter(country =>
    country.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    country.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Country Management</h1>
          <p className="text-muted-foreground">Manage supported countries and their API configurations</p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Country
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Country</DialogTitle>
              <DialogDescription>
                Add a new country to the system with its API configuration.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddCountry} className="space-y-4">
              <div>
                <Label htmlFor="countryName">Country Name</Label>
                <Input
                  id="countryName"
                  value={countryName}
                  onChange={(e) => setCountryName(e.target.value)}
                  placeholder="e.g., United States"
                  disabled={isPending}
                />
              </div>
              <div>
                <Label htmlFor="countryCode">Country Code</Label>
                <Input
                  id="countryCode"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  placeholder="e.g., US"
                  disabled={isPending}
                />
              </div>
              <div>
                <Label htmlFor="apiSelect">API</Label>
                <Select
                  value={selectedApiId}
                  onValueChange={(value) => {
                    setSelectedApiId(value);
                    const selectedApi = apis.find(api => api.id === value);
                    setSelectedApiName(selectedApi?.name || '');
                  }}
                  disabled={isPending}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select an API" />
                  </SelectTrigger>
                  <SelectContent>
                    {apis.filter(api => api.isActive).map(api => (
                      <SelectItem key={api.id} value={api.id}>
                        {api.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button type="submit" disabled={isPending}>
                  {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Add Country
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Supported Countries</CardTitle>
          <CardDescription>Manage countries and their API configurations</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center space-x-2 mb-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search countries..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8"
              />
            </div>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Country Name</TableHead>
                <TableHead>Country Code</TableHead>
                <TableHead>API</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-center">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center h-24">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : filteredCountries.length > 0 ? (
                filteredCountries.map((country) => (
                  <TableRow key={country.id}>
                    <TableCell className="font-medium">{country.name}</TableCell>
                    <TableCell>{country.code}</TableCell>
                    <TableCell>{country.apiName}</TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleToggleStatus(country.id, country.isActive)}
                        className={country.isActive ? "text-green-600" : "text-red-600"}
                      >
                        <Power className="h-4 w-4 mr-1" />
                        {country.isActive ? 'Active' : 'Inactive'}
                      </Button>
                    </TableCell>
                    <TableCell className="text-center">
                      <Button variant="ghost" size="icon" title="Edit Country (Not Implemented)">
                        <Edit className="h-4 w-4 text-blue-500" />
                      </Button>
                      <Button variant="ghost" size="icon" title="Delete Country (Not Implemented)">
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-10">
                    No countries configured yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
