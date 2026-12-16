'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { Client, Status, StatusStat } from '@/types';
import { CRM_MUTATION_EVENT } from '@/lib/events';

interface UseClientsOptions {
  search?: string;
  status?: string;
  sort?: string;
  page?: number;
  limit?: number;
  archived?: boolean;
  paymentStatus?: string;
  district?: string;
  scope?: 'pipeline' | 'confirmed-lost' | 'followups';
}

interface ClientsCachePayload {
  data: Client[];
  total: number;
  totalPages: number;
  statusBreakdown?: StatusStat[];
  totalClients?: number;
  timestamp: number;
}

// Module-level in-memory cache for ultra-fast tab & page transitions (SWR)
const clientsQueryCache = new Map<string, ClientsCachePayload>();
let globalStatusesCache: Status[] | null = null;

if (typeof window !== 'undefined') {
  window.addEventListener(CRM_MUTATION_EVENT, () => {
    clientsQueryCache.clear();
  });
}

export function useClients(options: UseClientsOptions = {}) {
  const cacheKey = [
    options.search || '',
    options.status || '',
    options.sort || '',
    options.page || 1,
    options.limit || 20,
    options.archived ? 'true' : 'false',
    options.paymentStatus || '',
    options.district || '',
    options.scope || '',
  ].join(':');

  const initialCached = clientsQueryCache.get(cacheKey);

  const [clients, setClients] = useState<Client[]>(initialCached?.data || []);
  const [total, setTotal] = useState(initialCached?.total || 0);
  const [totalPages, setTotalPages] = useState(initialCached?.totalPages || 0);
  const [statusBreakdown, setStatusBreakdown] = useState<StatusStat[]>(initialCached?.statusBreakdown || []);
  const [totalClientsCount, setTotalClientsCount] = useState(initialCached?.totalClients || 0);
  const [loading, setLoading] = useState(!initialCached);
  const [error, setError] = useState<string | null>(null);

  const optionsRef = useRef(options);
  optionsRef.current = options;

  const fetchClients = useCallback(async (silent = false) => {
    const cached = clientsQueryCache.get(cacheKey);
    if (!silent && !cached) {
      setLoading(true);
    }
    setError(null);

    try {
      const params = new URLSearchParams();
      if (options.search) params.set('search', options.search);
      if (options.status) params.set('status', options.status);
      if (options.sort) params.set('sort', options.sort);
      if (options.archived) params.set('archived', 'true');
      if (options.paymentStatus && options.paymentStatus !== 'all') params.set('paymentStatus', options.paymentStatus);
      if (options.district && options.district !== 'all') params.set('district', options.district);
      if (options.scope) params.set('scope', options.scope);
      params.set('page', String(options.page || 1));
      params.set('limit', String(options.limit || 20));

      const res = await fetch(`/api/clients?${params}`, {
        cache: 'no-store',
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error || `Failed to fetch clients (HTTP ${res.status})`);
      }

      const json = await res.json();
      const list = json.data || [];
      const totalCount = json.total || 0;
      const pages = json.totalPages || 0;
      const breakdown = Array.isArray(json.statusBreakdown) ? json.statusBreakdown : [];
      const overallTotal = typeof json.totalClients === 'number' ? json.totalClients : 0;

      // Save to memory cache for instantaneous reuse
      clientsQueryCache.set(cacheKey, {
        data: list,
        total: totalCount,
        totalPages: pages,
        statusBreakdown: breakdown,
        totalClients: overallTotal,
        timestamp: Date.now(),
      });

      setClients(list);
      setTotal(totalCount);
      setTotalPages(pages);
      if (breakdown.length > 0) setStatusBreakdown(breakdown);
      if (overallTotal > 0) setTotalClientsCount(overallTotal);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch clients';
      setError(msg);
      console.error('useClients fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [
    cacheKey,
    options.search,
    options.status,
    options.sort,
    options.page,
    options.limit,
    options.archived,
    options.paymentStatus,
    options.district,
    options.scope,
  ]);

  useEffect(() => {
    const cached = clientsQueryCache.get(cacheKey);
    // SWR: If cached, load immediately in 0ms and revalidate silently in background!
    fetchClients(Boolean(cached));

    const handleMutation = () => {
      clientsQueryCache.clear();
      fetchClients(true);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener(CRM_MUTATION_EVENT, handleMutation);
      return () => {
        window.removeEventListener(CRM_MUTATION_EVENT, handleMutation);
      };
    }
  }, [cacheKey, fetchClients]);

  return {
    clients,
    total,
    totalPages,
    statusBreakdown,
    totalClientsCount,
    loading,
    error,
    refetch: () => fetchClients(false),
  };
}

export function useStatuses() {
  const [statuses, setStatuses] = useState<Status[]>(globalStatusesCache || []);
  const [loading, setLoading] = useState(!globalStatusesCache);

  const fetchStatuses = useCallback(() => {
    fetch('/api/statuses')
      .then(async (r) => {
        if (!r.ok) {
          const err = await r.json().catch(() => null);
          throw new Error(err?.error || 'Failed to fetch statuses');
        }
        return r.json();
      })
      .then((d) => {
        const list = d.data || [];
        globalStatusesCache = list;
        setStatuses(list);
      })
      .catch((err) => console.error('useStatuses error:', err))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchStatuses();

    const handleMutation = () => {
      globalStatusesCache = null;
      fetchStatuses();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener(CRM_MUTATION_EVENT, handleMutation);
      return () => {
        window.removeEventListener(CRM_MUTATION_EVENT, handleMutation);
      };
    }
  }, [fetchStatuses]);

  return { statuses, loading, refetch: fetchStatuses };
}
