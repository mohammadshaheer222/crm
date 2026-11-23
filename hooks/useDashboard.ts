'use client';
import { useState, useEffect, useCallback } from 'react';
import { DashboardStats, Client } from '@/types';
import { CRM_MUTATION_EVENT } from '@/lib/events';

// In-memory module-level cache for instant 0ms mount (SWR)
let memoryStats: DashboardStats | null = null;
let memoryRecentClients: Client[] = [];
let hasFetchedOnce = false;

export function useDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(memoryStats);
  const [recentClients, setRecentClients] = useState<Client[]>(memoryRecentClients);
  const [loading, setLoading] = useState<boolean>(!hasFetchedOnce && !memoryStats);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboardData = useCallback(async (silent = false) => {
    if (!silent && !memoryStats) {
      setLoading(true);
    }
    setError(null);
    try {
      const [statsRes, clientsRes] = await Promise.all([
        fetch('/api/dashboard/stats'),
        fetch('/api/dashboard/recent-clients'),
      ]);

      if (statsRes.ok) {
        const statsData = await statsRes.json();
        const nextStats = statsData.data || statsData;
        memoryStats = nextStats;
        setStats(nextStats);
      } else {
        const errJson = await statsRes.json().catch(() => null);
        console.warn('Dashboard stats error:', errJson?.error || statsRes.statusText);
      }

      if (clientsRes.ok) {
        const clientsData = await clientsRes.json();
        const nextClients = clientsData.data || [];
        memoryRecentClients = nextClients;
        setRecentClients(nextClients);
      }
      hasFetchedOnce = true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch dashboard data';
      setError(msg);
      console.error('useDashboard error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // SWR: If data already exists, present immediately and revalidate in background
    fetchDashboardData(Boolean(memoryStats));

    const handleMutation = () => {
      fetchDashboardData(true);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener(CRM_MUTATION_EVENT, handleMutation);
      return () => {
        window.removeEventListener(CRM_MUTATION_EVENT, handleMutation);
      };
    }
  }, [fetchDashboardData]);

  return {
    stats,
    recentClients,
    loading,
    error,
    refetch: () => fetchDashboardData(false),
  };
}
