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
import { getCountryConfigs, getServices, addService, toggleServiceStatus } from '@/actions/adminConfigActions';
import type { CountryConfig } from '@/types/admin';
import type { Service } from '@/types/service';
import { useToast } from '@/hooks/use-toast';

export default function ServiceManagement() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  const [services, setServices] = useState<Service[]>([]);
  const [countries, setCountries] = useState<CountryConfig[]>([]);

  const [serviceName, setServiceName] = useState('');
  const [apiProduct, setApiProduct] = useState('');
  const [price, setPrice] = useState('');
  const [selectedCountryId, setSelectedCountryId] = useState('');
  const [selectedCountryName, setSelectedCountryName] = useState('');
  const [operators, setOperators] = useState<string[]>([]);

  const fetchServices = async () => {
    setIsLoading(true);
    const fetchedServices = await getServices();
    const fetchedCountries = await getCountryConfigs();
    setServices(fetchedServices);
    setCountries(fetchedCountries);
    setIsLoading(false);
  };

  useEffect(() => {
    fetchServices();
  }, []);

  const handleAddService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceName || !apiProduct || !price || !selectedCountryId || operators.length === 0) {
      toast({ title: "Error", description: "Please fill all fields.", variant: "destructive" });
      return;
    }

    startTransition(async () => {
      const serviceData = {
        name: serviceName,
        apiProduct,
        price: parseFloat(price),
        countries: [], // Will be populated based on country selection
        operators,
        countryId: selectedCountryId,
        countryName: selectedCountryName,
        isActive: true,
      };

      const result = await addService(serviceData);

      if (result.success) {
        toast({ title: "Success", description: "Service added successfully." });
        setServiceName('');
        setApiProduct('');
        setPrice('');
        setSelectedCountryId('');
        setSelectedCountryName('');
        setOperators([]);
        setIsAddDialogOpen(false);
        await fetchServices();
      } else {
        toast({ title: "Error", description: result.message, variant: "destructive" });
      }
    });
  };

  const handleToggleStatus = async (id: string, currentStatus: boolean) => {
    startTransition(async () => {
      const result = await toggleServiceStatus(id, currentStatus);
      if (result.success) {
        toast({ title: "Success", description: result.message });
        await fetchServices();
      } else {
        toast({ title: "Error", description: result.message, variant: "destructive" });
      }
    });
  };

  const filteredServices = services.filter(service =>
    service.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    service.apiProduct.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Service Management</h1>
          <p className="text-muted-foreground">Manage social media services and their configurations</p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Service
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Service</DialogTitle>
              <DialogDescription>
                Create a new social media service for users to purchase.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddService} className="space-y-4">
              <div>
                <Label htmlFor="serviceName">Service Name</Label>
                <Input
                  id="serviceName"
                  value={serviceName}
                  onChange={(e) => setServiceName(e.target.value)}
                  placeholder="e.g., WhatsApp"
                  disabled={isPending}
                />
              </div>
              <div>
                <Label htmlFor="apiProduct">API Product Code</Label>
                <Input
                  id="apiProduct"
                  value={apiProduct}
                  onChange={(e) => setApiProduct(e.target.value)}
                  placeholder="e.g., wa"
                  disabled={isPending}
                />
              </div>
              <div>
                <Label htmlFor="price">Price (Coins)</Label>
                <Input
                  id="price"
                  type="number"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="10.00"
                  disabled={isPending}
                />
              </div>
              <div>
                <Label htmlFor="countrySelect">Country</Label>
                <Select
                  value={selectedCountryId}
                  onValueChange={(value) => {
                    setSelectedCountryId(value);
                    const selectedCountry = countries.find(country => country.id === value);
                    setSelectedCountryName(selectedCountry?.name || '');
                  }}
                  disabled={isPending}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a country" />
                  </SelectTrigger>
                  <SelectContent>
                    {countries.filter(country => country.isActive).map(country => (
                      <SelectItem key={country.id} value={country.id}>
                        {country.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Operators/Virtual</Label>
                <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto border rounded p-2">
                  {['Virtual4', 'Virtual38', 'Virtual52', 'Virtual53', 'Virtual51', 'Virtual40', 'Virtual8', 'Virtual58', 'Virtual59', 'Virtual60', 'Virtual21', 'Virtual12', 'Virtual28', 'Virtual26', 'Virtual49', 'OperatorMTS', 'OperatorVodafone', 'OperatorThree', 'OperatorMegafon'].map((op) => (
                    <button
                      key={op}
                      type="button"
                      className={`px-3 py-1 rounded border ${
                        operators.includes(op) ? 'bg-blue-600 text-white' : 'bg-white text-gray-800'
                      }`}
                      onClick={() => {
                        if (operators.includes(op)) {
                          setOperators(operators.filter(o => o !== op));
                        } else {
                          setOperators([...operators, op]);
                        }
                      }}
                      disabled={isPending}
                    >
                      {op.charAt(0).toUpperCase() + op.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" disabled={isPending}>
                  {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Add Service
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Available Services</CardTitle>
          <CardDescription>Manage social media services offered to users</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center space-x-2 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search services..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8"
              />
            </div>
          </div>
          {isLoading ? (
            <div className="flex justify-center items-center h-32">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service Name</TableHead>
                  <TableHead>API Product</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Country</TableHead>
                  <TableHead>Operators</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredServices.map((service) => (
                  <TableRow key={service.id}>
                    <TableCell>{service.name}</TableCell>
                    <TableCell>{service.apiProduct}</TableCell>
                    <TableCell>{service.price} coins</TableCell>
                    <TableCell>{service.countryName}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {service.operators.map((op) => (
                          <Badge key={op} variant="secondary">
                            {op}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={service.isActive ? "default" : "secondary"}>
                        {service.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleToggleStatus(service.id, service.isActive)}
                          disabled={isPending}
                        >
                          <Power className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="sm">
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="sm">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
