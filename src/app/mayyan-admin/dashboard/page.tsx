'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, History, Settings, Server, Globe, PlusCircle } from 'lucide-react';
import { getDashboardStats, getTransactions } from '@/actions/adminActions';

export default function AdminDashboard() {
  const [stats, setStats] = useState([
    { title: 'Total Users', value: 'Loading...', icon: Users, description: 'Active users in the system' },
    { title: 'Transactions', value: 'Loading...', icon: History, description: 'Total transactions processed' },
    { title: 'API Calls', value: 'Loading...', icon: Server, description: 'API requests this month' },
    { title: 'Countries', value: 'Loading...', icon: Globe, description: 'Supported countries' },
    { title: 'Services', value: 'Loading...', icon: PlusCircle, description: 'Active services' },
    { title: 'Settings', value: 'Loading...', icon: Settings, description: 'System configuration status' },
  ]);
  const [recentActivities, setRecentActivities] = useState<any[]>([]);

  useEffect(() => {
    async function fetchData() {
      try {
        const dashboardStats = await getDashboardStats();
        const transactions = await getTransactions();

        setStats([
          { title: 'Total Users', value: dashboardStats.totalUsers.toString(), icon: Users, description: 'Active users in the system' },
          { title: 'Transactions', value: dashboardStats.totalTransactions.toString(), icon: History, description: 'Total transactions processed' },
          { title: 'API Configs', value: dashboardStats.totalApiConfigs.toString(), icon: Server, description: 'Configured APIs' },
          { title: 'Countries', value: dashboardStats.totalCountries.toString(), icon: Globe, description: 'Supported countries' },
          { title: 'Services', value: dashboardStats.totalServices.toString(), icon: PlusCircle, description: 'Active services' },
          { title: 'Settings', value: 'Updated', icon: Settings, description: 'System configuration status' },
        ]);

        // Map transactions to activities
        const activities = transactions.slice(0, 3).map((transaction: any) => ({
          type: transaction.type || 'Transaction',
          description: `${transaction.user || 'User'} - ${transaction.service || 'Service'}`,
          time: transaction.date || 'Recent',
        }));

        setRecentActivities(activities);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        // Keep loading state or set to 0
        setStats(prev => prev.map(stat => ({ ...stat, value: '0' })));
      }
    }

    fetchData();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
        <p className="text-muted-foreground">Welcome to the Mayyan Admin Panel. Overview of system metrics and quick actions.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {stats.map((stat) => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
              <stat.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              <p className="text-xs text-muted-foreground">{stat.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest system activities and user actions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {recentActivities.length > 0 ? (
                recentActivities.map((activity, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <div className={`w-2 h-2 rounded-full ${
                      activity.type === 'Purchase' ? 'bg-green-500' :
                      activity.type === 'Refund' ? 'bg-blue-500' : 'bg-yellow-500'
                    }`}></div>
                    <span className="text-sm">{activity.description}</span>
                    <span className="text-xs text-muted-foreground ml-auto">{activity.time}</span>
                  </div>
                ))
              ) : (
                <div className="text-sm text-muted-foreground">No recent activities</div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>System Status</CardTitle>
            <CardDescription>Current system health and performance</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm">Database</span>
                <span className="text-sm text-green-600">Healthy</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">API Services</span>
                <span className="text-sm text-green-600">Operational</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Authentication</span>
                <span className="text-sm text-green-600">Active</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Notifications</span>
                <span className="text-sm text-yellow-600">Maintenance</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
