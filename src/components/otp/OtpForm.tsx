'use client';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { buyNumber } from '@/lib/5sim';

const OtpForm = () => {
  const { toast } = useToast();
  const [loading, setLoading] = React.useState(false);

  const handleRequestNumber = async () => {
    setLoading(true);
    try {
      // Hardcoded for now, will replace with dynamic form fields
      const result = await buyNumber('pakistan', 'tiktok');
      if (result.success) {
        toast({ title: 'Success', description: `Successfully requested a number: ${result.data.phone}` });
      } else {
        toast({ title: 'Error', description: result.message, variant: 'destructive' });
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "An unknown server error occurred.";
      toast({ title: 'Error', description: `Failed to request number: ${errorMessage}`, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Button onClick={handleRequestNumber} disabled={loading}>
        {loading ? 'Requesting...' : 'Request a Number'}
      </Button>
    </div>
  );
};

export default OtpForm;
