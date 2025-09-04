'use client';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import CoinIcon from '@/components/common/CoinIcon';
import { RefreshCcw } from 'lucide-react';
import { useUser } from '@/context/UserContext';
import { useToast } from '@/hooks/use-toast';
import { getUserProfileByEmail } from '@/actions/authActions';

const DashboardHeader = () => {
  const { user, updateCoinsUserContext } = useUser();
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const { toast } = useToast();

  const handleRefreshCoins = async () => {
    if (!user?.email) return;

    setIsRefreshing(true);
    try {
      const result = await getUserProfileByEmail(user.email);
      if (result.success && result.data?.coins !== undefined) {
        updateCoinsUserContext(result.data.coins);
        toast({ title: 'Success', description: `Your coin balance has been refreshed to ${result.data.coins} coins.` });
      } else {
         toast({ title: 'Error', description: result.message, variant: 'destructive' });
      }
    } catch (error) {
      console.error("Failed to refresh coins:", error);
      const errorMessage = error instanceof Error ? error.message : "An unknown server error occurred.";
      toast({ title: 'Error', description: `Failed to refresh coins: ${errorMessage}`, variant: 'destructive' });
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <header className="flex items-center justify-between p-4 border-b">
      <div className="flex items-center space-x-2">
        <div className="flex items-baseline space-x-1">
            <CoinIcon size={20} />
            <span>{user?.coins} Coins</span>
        </div>
      </div>
      <div className="flex items-center space-x-2">
        <Button variant="ghost" size="icon" onClick={handleRefreshCoins} disabled={isRefreshing} className="h-8 w-8">
          <RefreshCcw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
        </Button>
      </div>
    </header>
  );
};

export default DashboardHeader;
