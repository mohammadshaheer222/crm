'use client';

import Link from 'next/link';
import { Camera, ArrowRight, Calendar, MapPin, ChevronRight } from 'lucide-react';
import { Client } from '@/types';
import { StatusBadge } from '@/components/clients/StatusBadge';
import { formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface RecentClientsProps {
  clients: Client[];
}

export function RecentClients({ clients }: RecentClientsProps) {
  return (
    <div className="rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] border-none bg-white dark:bg-[#14171d] flex flex-col justify-between p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-neutral-800">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-[10px] bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white flex items-center justify-center shrink-0">
            <Camera className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
              Recent Inquiries
            </h3>
            <p className="text-[11px] text-gray-400 font-medium">
              Latest leads & studio bookings
            </p>
          </div>
        </div>
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="text-xs text-gray-500 hover:text-[#111827] dark:hover:text-white rounded-[10px] font-bold h-8 px-2.5"
        >
          <Link href="/clients" className="flex items-center gap-1">
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Button>
      </div>

      <div className="flex-1">
        {clients.length === 0 ? (
          <div className="py-10 text-center text-xs text-gray-400 dark:text-neutral-500">
            No clients added yet.
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-neutral-800">
            {clients.slice(0, 6).map((client) => {
              const locationText = client.district || client.location || 'Studio inquiry';
              return (
                <Link
                  key={client._id}
                  href={`/clients?clientId=${client._id}`}
                  className="py-3 px-2 flex items-center justify-between hover:bg-gray-50/80 dark:hover:bg-neutral-800/60 rounded-[10px] transition-all group gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-gray-900 dark:text-white truncate transition-colors">
                      {client.name || 'Unnamed Client'}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-400 dark:text-neutral-400">
                      <span className="flex items-center gap-1 truncate font-medium">
                        <MapPin className="w-3 h-3 text-gray-400 shrink-0" />
                        <span className="truncate">{locationText}</span>
                      </span>
                      {client.date && (
                        <>
                          <span>•</span>
                          <span className="flex items-center gap-1 shrink-0 font-medium text-gray-500 dark:text-neutral-400">
                            <Calendar className="w-3 h-3" />
                            {formatDate(client.date)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={client.status} />
                    <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-gray-700 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
