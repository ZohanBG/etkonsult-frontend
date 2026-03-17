'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { Clock } from 'lucide-react';

// Session timeout settings (in milliseconds)
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days (matches refresh token expiry)
const WARNING_BEFORE_TIMEOUT = 60 * 60 * 1000; // Show warning 1 hour before
const CHECK_INTERVAL = 5 * 60 * 1000; // Check every 5 minutes

export function SessionTimeoutWarning() {
  const { isAuthenticated, logout, refreshAuth } = useAuth();
  const [showWarning, setShowWarning] = useState(false);
  const [remainingTime, setRemainingTime] = useState(0);
  const [lastActivity, setLastActivity] = useState(Date.now());

  // Track user activity
  const updateActivity = useCallback(() => {
    setLastActivity(Date.now());
    if (showWarning) {
      setShowWarning(false);
    }
  }, [showWarning]);

  // Listen for user activity
  useEffect(() => {
    if (!isAuthenticated) return;

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];

    events.forEach((event) => {
      window.addEventListener(event, updateActivity, { passive: true });
    });

    return () => {
      events.forEach((event) => {
        window.removeEventListener(event, updateActivity);
      });
    };
  }, [isAuthenticated, updateActivity]);

  // Check session timeout
  useEffect(() => {
    if (!isAuthenticated) return;

    const checkTimeout = () => {
      const timeSinceActivity = Date.now() - lastActivity;
      const timeUntilExpiry = SESSION_DURATION - timeSinceActivity;

      if (timeUntilExpiry <= 0) {
        // Session expired, logout
        logout();
        return;
      }

      if (timeUntilExpiry <= WARNING_BEFORE_TIMEOUT && !showWarning) {
        setShowWarning(true);
      }

      setRemainingTime(Math.ceil(timeUntilExpiry / 1000));
    };

    // Initial check
    checkTimeout();

    // Set up interval
    const interval = setInterval(checkTimeout, CHECK_INTERVAL);

    return () => clearInterval(interval);
  }, [isAuthenticated, lastActivity, logout, showWarning]);

  // Countdown when warning is shown
  useEffect(() => {
    if (!showWarning) return;

    const countdown = setInterval(() => {
      setRemainingTime((prev) => {
        if (prev <= 1) {
          logout();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(countdown);
  }, [showWarning, logout]);

  const handleExtendSession = async () => {
    try {
      await refreshAuth();
      setLastActivity(Date.now());
      setShowWarning(false);
    } catch {
      logout();
    }
  };

  const handleLogout = () => {
    setShowWarning(false);
    logout();
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!isAuthenticated) return null;

  return (
    <Dialog open={showWarning} onOpenChange={setShowWarning}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-orange-500" />
            Сесията изтича скоро
          </DialogTitle>
          <DialogDescription>
            Вашата сесия ще изтече след{' '}
            <span className="font-bold text-orange-500">{formatTime(remainingTime)}</span> поради
            неактивност. Желаете ли да продължите сесията?
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={handleLogout}>
            Изход
          </Button>
          <Button onClick={handleExtendSession}>Продължи сесията</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
