'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  MapPin,
  Phone,
  MessageCircle,
  Search,
  RotateCcw,
  ChevronRight,
  IndianRupee,
  Calendar,
  Trash2,
  Crosshair,
  Clock,
  CheckCircle2,
  Navigation,
  BarChart3,
  Map as MapIcon,
  TrendingUp,
  Sparkles,
  Building2,
  Layers,
} from 'lucide-react';
import { Client, Status } from '@/types';
import {
  KERALA_DISTRICTS,
  DistrictGeo,
  getKeralaDistrictStats,
  matchClientToDistrict,
  getClientCoordinates,
} from '@/lib/geoTracking';
import { EXACT_KERALA_SVG, projectKeralaCoord } from '@/lib/keralaSvg';
import { StatusBadge } from './StatusBadge';
import { WhatsAppModal } from './WhatsAppModal';
import { DeleteClientModal } from './DeleteClientModal';
import { ClientSidebarDrawer } from './ClientSidebarDrawer';
import { useTheme } from '@/components/theme/ThemeProvider';
import { formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface ClientMapTrackerProps {
  clients: Client[];
  statuses?: Status[];
  onClientUpdated?: (updated: Client) => void;
  onAddClient?: () => void;
  onSelectClient?: (client: Client) => void;
}

type ViewMode = 'visualizer' | 'map';

const KERALA_REGIONS = [
  {
    name: 'Central Kerala',
    tag: 'Cochin & Cultural Belt',
    districtIds: ['ernakulam', 'thrissur', 'palakkad', 'idukki'],
  },
  {
    name: 'South Kerala',
    tag: 'Backwaters & Capital',
    districtIds: ['kottayam', 'alappuzha', 'pathanamthitta', 'kollam', 'thiruvananthapuram'],
  },
  {
    name: 'North Kerala',
    tag: 'Malabar & Highlands',
    districtIds: ['kozhikode', 'malappuram', 'wayanad', 'kannur', 'kasaragod'],
  },
];

export function ClientMapTracker({
  clients: initialClients,
  statuses = [],
  onClientUpdated,
  onAddClient,
  onSelectClient,
}: ClientMapTrackerProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [selectedDistrictId, setSelectedDistrictId] = useState<string | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [drawerClientId, setDrawerClientId] = useState<string | null>(null);

  const openClientSidebar = (client: Client) => {
    if (onSelectClient) {
      onSelectClient(client);
    } else {
      setDrawerClientId(client._id);
    }
  };

  // Deleted client tracking for optimistic UI updates
  const [localDeletedIds, setLocalDeletedIds] = useState<string[]>([]);
  const [deleteTargetClient, setDeleteTargetClient] = useState<Client | null>(null);
  const [whatsAppClient, setWhatsAppClient] = useState<Client | null>(null);

  // Filters within map tracker
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
  const { resolvedTheme } = useTheme();

  // Filter out archived or locally deleted clients
  const activeClients = useMemo(() => {
    return initialClients.filter(
      (c) => !c.isArchived && !localDeletedIds.includes(c._id)
    );
  }, [initialClients, localDeletedIds]);

  // Statistics calculation for Kerala
  const keralaStats = useMemo(() => getKeralaDistrictStats(activeClients), [activeClients]);

  // Kerala SVG map interactive state
  const [hoveredDistrictId, setHoveredDistrictId] = useState<string | null>(null);
  const [mapZoom, setMapZoom] = useState<number>(1);

  // Reset all filters
  const handleResetFilter = () => {
    setSelectedDistrictId(null);
    setSelectedClientId(null);
    setSearchQuery('');
    setSelectedStatusFilter('all');
    setMapZoom(1);
  };

  // Fly/select a specific district
  const flyToDistrict = (district: DistrictGeo) => {
    setSelectedDistrictId(district.id);
    setSelectedClientId(null);
  };

  // Filtered clients based on district, search, and status
  const filteredClients = useMemo(() => {
    let list: Client[] = activeClients;

    if (selectedDistrictId) {
      if (selectedDistrictId === 'unassigned') {
        list = keralaStats.unassignedClients;
      } else {
        list = keralaStats.districtStats[selectedDistrictId]?.clients || [];
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (c) =>
          (c.name && c.name.toLowerCase().includes(q)) ||
          (c.phone && c.phone.includes(q)) ||
          (c.district && c.district.toLowerCase().includes(q)) ||
          (c.location && c.location.toLowerCase().includes(q)) ||
          (c.clientId && c.clientId.toLowerCase().includes(q))
      );
    }

    if (selectedStatusFilter !== 'all') {
      list = list.filter((c) => {
        const sName =
          typeof c.status === 'object' && c.status !== null ? c.status.name : String(c.status || '');
        return sName.toLowerCase() === selectedStatusFilter.toLowerCase();
      });
    }

    return list;
  }, [activeClients, selectedDistrictId, searchQuery, selectedStatusFilter, keralaStats]);

  // Center/highlight a specific client pin on the Kerala map
  const handleLocateClient = (client: Client) => {
    setSelectedClientId(client._id);
    const dist = matchClientToDistrict(client);
    if (dist) {
      setSelectedDistrictId(dist.id);
    }
    if (viewMode !== 'map') {
      setViewMode('map');
    }
  };

  const selectedClient = useMemo(
    () => activeClients.find((c) => c._id === selectedClientId) || null,
    [activeClients, selectedClientId]
  );

  const selectedDistrictName = selectedDistrictId
    ? KERALA_DISTRICTS.find((d) => d.id === selectedDistrictId)?.name
    : null;

  // Active districts count with > 0 shoots
  const activeDistrictsCount = Object.values(keralaStats.districtStats).filter(
    (s) => s.count > 0
  ).length;

  // Total booked revenue across Kerala
  const totalRevenue = Object.values(keralaStats.districtStats).reduce(
    (acc, curr) => acc + curr.totalRevenue,
    0
  );

  return (
    <div className="space-y-5">
      {/* Visualizer vs Map Mode Switcher & Metric Summary Cards */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-[#14171d] p-3 sm:p-4 rounded-2xl border border-gray-100/90 dark:border-neutral-800 shadow-[0_2px_16px_rgba(0,0,0,0.03)]">
        {/* Toggle Pills */}
        <div className="flex items-center bg-gray-100 dark:bg-neutral-800/80 p-1 rounded-2xl self-start sm:self-auto border border-gray-200/50 dark:border-neutral-700/60">
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'map'
                ? 'bg-[#111827] text-white shadow-xs'
                : 'text-gray-600 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>Interactive Map</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('visualizer')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'visualizer'
                ? 'bg-[#111827] text-white shadow-xs'
                : 'text-gray-600 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>District Visualizer</span>
          </button>
        </div>

        {/* Quick Insights Strip */}
        <div className="flex items-center gap-4 sm:gap-6 text-xs text-gray-500 dark:text-neutral-400 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-bold text-gray-900 dark:text-white text-sm">
              {activeClients.length}
            </span>
            <span>Total Shoots</span>
          </div>
          <span className="text-gray-300 dark:text-neutral-700">•</span>
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-bold text-gray-900 dark:text-white text-sm">
              {activeDistrictsCount}
            </span>
            <span>Active Districts</span>
          </div>
          <span className="text-gray-300 dark:text-neutral-700">•</span>
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-bold text-[#111827] text-sm">
              {keralaStats.topDistricts[0]?.district.name || 'None'}
            </span>
            <span>Top District</span>
          </div>
        </div>
      </div>

      {/* VIEW 1: NON-MAP VISUALIZER (REGIONAL HUBS & DISTRICT DISTRIBUTION) */}
      {viewMode === 'visualizer' && (
        <div className="space-y-6">
          {/* Regional Groups Accordion/Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {KERALA_REGIONS.map((region) => {
              const regionDistricts = KERALA_DISTRICTS.filter((d) =>
                region.districtIds.includes(d.id)
              );
              const regionShootsCount = regionDistricts.reduce(
                (sum, d) => sum + (keralaStats.districtStats[d.id]?.count || 0),
                0
              );

              return (
                <div
                  key={region.name}
                  className="bg-white dark:bg-[#14171d] rounded-2xl border border-gray-100/90 dark:border-neutral-800 p-4 sm:p-5 shadow-[0_2px_16px_rgba(0,0,0,0.03)] flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        {region.tag}
                      </span>
                      <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-neutral-800 text-gray-900 dark:text-white border border-gray-200 dark:border-neutral-700">
                        {regionShootsCount} Shoots
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-gray-900 dark:text-white mb-3 tracking-tight">
                      {region.name}
                    </h3>

                    {/* District Rows with Visual Bars */}
                    <div className="space-y-2.5">
                      {regionDistricts.map((d) => {
                        const stat = keralaStats.districtStats[d.id];
                        const count = stat?.count || 0;
                        const isSelected = selectedDistrictId === d.id;
                        const maxCount = Math.max(
                          ...Object.values(keralaStats.districtStats).map((s) => s.count),
                          1
                        );
                        const percentage = Math.round((count / maxCount) * 100);

                        return (
                          <div
                            key={d.id}
                            onClick={() => setSelectedDistrictId(isSelected ? null : d.id)}
                            className={`p-2.5 rounded-2xl border transition-all cursor-pointer ${
                              isSelected
                                ? 'border-[#111827] bg-red-50/30 dark:bg-red-950/30 shadow-xs'
                                : 'border-gray-100 dark:border-neutral-800 hover:border-gray-200 dark:hover:border-neutral-700 bg-gray-50/40 dark:bg-neutral-800/20'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <div>
                                <span className="text-xs font-bold text-gray-900 dark:text-white">
                                  {d.name}
                                </span>
                                <span className="text-[10px] text-gray-400 ml-1.5">
                                  {d.headquarters}
                                </span>
                              </div>
                              <span
                                className={`text-xs font-extrabold px-2 py-0.2 rounded-2xl ${
                                  isSelected
                                    ? 'bg-[#111827] text-white'
                                    : count > 0
                                    ? 'bg-red-50 dark:bg-red-950/50 text-[#111827]'
                                    : 'bg-gray-100 dark:bg-neutral-800 text-gray-400'
                              }`}
                              >
                                {count}
                              </span>
                            </div>

                            {/* Visual Progress Bar */}
                            <div className="w-full h-1.5 bg-gray-200/80 dark:bg-neutral-700/80 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  isSelected ? 'bg-[#111827]' : 'bg-red-500/80'
                                }`}
                                style={{ width: `${Math.max(percentage, count > 0 ? 8 : 0)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Shoots Showcase Section under Visualizer */}
          <div className="bg-white dark:bg-[#14171d] rounded-2xl border border-gray-100/90 dark:border-neutral-800 p-5 sm:p-6 shadow-[0_2px_16px_rgba(0,0,0,0.03)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100 dark:border-neutral-800">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#111827]" />
                <h3 className="text-base font-extrabold text-gray-900 dark:text-white tracking-tight">
                  {selectedDistrictName
                    ? `${selectedDistrictName} District Venues & Shoots`
                    : 'All Kerala Shoot Venues'}
                </h3>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-neutral-300">
                  {filteredClients.length}
                </span>
              </div>

              {/* In-visualizer search and filter */}
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search venue or client..."
                    className="text-xs pl-8 pr-3 py-1.5 rounded-2xl bg-gray-50 dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 focus:outline-hidden focus:border-[#111827] transition-colors"
                  />
                </div>

                {selectedDistrictId && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleResetFilter}
                    className="h-8 px-2.5 text-xs font-semibold text-[#111827] border-gray-300 dark:border-neutral-700 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3 mr-1" />
                    Clear District
                  </Button>
                )}
              </div>
            </div>

            {/* Shoot Cards Grid */}
            {filteredClients.length === 0 ? (
              <div className="py-16 text-center text-xs text-gray-400">
                <MapPin className="w-8 h-8 mx-auto text-gray-300 dark:text-neutral-700 mb-2" />
                <p className="font-semibold text-gray-700 dark:text-neutral-300">
                  No shoot venues found in this selection
                </p>
                <p className="mt-1">Select another district card above or clear filters.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredClients.map((client) => {
                  const district = matchClientToDistrict(client);
                  const hasPhone = Boolean(client.phone);

                  return (
                    <div
                      key={client._id}
                      className="p-4 rounded-2xl border border-gray-100 dark:border-neutral-800 bg-gray-50/50 dark:bg-neutral-800/30 hover:border-gray-200 dark:hover:border-neutral-700 transition-all flex flex-col justify-between gap-3 group"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => openClientSidebar(client)}
                            className="font-bold text-sm text-gray-900 dark:text-white hover:text-[#111827] hover:underline transition-colors truncate text-left cursor-pointer"
                          >
                            {client.name || 'Unnamed Client'}
                          </button>
                          <StatusBadge status={client.status} size="sm" />
                        </div>

                        <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-neutral-400 flex-wrap">
                          <span className="font-semibold text-gray-800 dark:text-neutral-200">
                            📍 {client.district || district?.name || 'Kerala'}
                          </span>
                          {client.location && (
                            <span className="truncate max-w-[160px]">({client.location})</span>
                          )}
                        </div>

                        {client.date && (
                          <div className="flex items-center gap-1.5 text-xs text-gray-500">
                            <Calendar className="w-3.5 h-3.5 text-[#111827]" />
                            <span>{formatDate(client.date)}</span>
                          </div>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-neutral-800/80">
                        <div className="flex items-center gap-1">
                          {hasPhone && (
                            <>
                              <button
                                type="button"
                                onClick={() => setWhatsAppClient(client)}
                                className="p-1.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                                title="WhatsApp"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </button>
                              <a
                                href={`tel:${client.phone}`}
                                className="p-1.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 hover:bg-blue-600 hover:text-white transition-colors"
                                title="Call"
                              >
                                <Phone className="w-3.5 h-3.5" />
                              </a>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTargetClient(client)}
                            className="p-1.5 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-600 hover:bg-red-600 hover:text-white transition-colors cursor-pointer"
                            title="Delete Lead"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => openClientSidebar(client)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#111827] hover:underline cursor-pointer"
                        >
                          <span>Open Lead</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: INTERACTIVE REAL STREET & CARTOGRAPHY MAP */}
      {viewMode === 'map' && (
        <div className="space-y-4">
          {/* Search & Filter Toolbar */}
          <div className="bg-white dark:bg-[#14171d] p-3.5 sm:p-4 rounded-2xl border border-gray-100/90 dark:border-neutral-800 shadow-[0_2px_16px_rgba(0,0,0,0.03)] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Search Input */}
              <div className="relative flex-1 max-w-md">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search shoots by client, venue, or district..."
                  className="w-full text-xs pl-8 pr-3 py-2 rounded-2xl bg-gray-50 dark:bg-neutral-800/60 border border-gray-200/80 dark:border-neutral-700 focus:outline-hidden focus:border-[#111827] transition-colors"
                />
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-2">
                <select
                  value={selectedStatusFilter}
                  onChange={(e) => setSelectedStatusFilter(e.target.value)}
                  className="text-xs bg-gray-50 dark:bg-neutral-800 text-gray-700 dark:text-neutral-300 font-semibold px-3 py-2 rounded-2xl border border-gray-200/80 dark:border-neutral-700 focus:outline-hidden cursor-pointer"
                >
                  <option value="all">All Stages</option>
                  {statuses.map((s) => (
                    <option key={s._id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>

                {(selectedDistrictId || searchQuery || selectedStatusFilter !== 'all') && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleResetFilter}
                    className="h-8 px-2.5 text-xs font-semibold gap-1 rounded-2xl text-[#111827] border-gray-300 dark:border-neutral-700 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </Button>
                )}
              </div>
            </div>

            {/* District Filter Carousel */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                type="button"
                onClick={handleResetFilter}
                className={`px-3 py-1.5 rounded-2xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  selectedDistrictId === null
                    ? 'bg-[#111827] text-white shadow-xs'
                    : 'bg-gray-50 dark:bg-neutral-800 text-gray-600 dark:text-neutral-400 hover:bg-gray-100 dark:hover:bg-neutral-700'
                }`}
              >
                All Kerala ({activeClients.length})
              </button>

              {KERALA_DISTRICTS.map((d) => {
                const count = keralaStats.districtStats[d.id]?.count || 0;
                const isSelected = selectedDistrictId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => flyToDistrict(d)}
                    className={`px-3 py-1.5 rounded-2xl text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-[#111827] text-white shadow-xs'
                        : count > 0
                        ? 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 border border-gray-200/80 dark:border-neutral-700/80 hover:bg-red-100'
                        : 'bg-gray-50 dark:bg-neutral-800 text-gray-500 dark:text-neutral-400 hover:bg-gray-100 dark:hover:bg-neutral-700'
                    }`}
                  >
                    <span>{d.name}</span>
                    {count > 0 && (
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                          isSelected ? 'bg-white text-[#111827]' : 'bg-[#111827] text-white'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Grid: Interactive Map (Left 7 cols) & Client Shoots List (Right 5 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Map Canvas Card */}
            <div className="lg:col-span-7 bg-white dark:bg-[#14171d] rounded-2xl border border-gray-100/90 dark:border-neutral-800 p-3 sm:p-4 shadow-[0_2px_16px_rgba(0,0,0,0.03)] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#111827] animate-ping" />
                  <span className="text-xs font-bold text-gray-900 dark:text-white">
                    {selectedDistrictName
                      ? `${selectedDistrictName} District Shoots`
                      : 'Kerala Shoot Locations'}
                  </span>
                  <span className="text-[11px] text-gray-400 font-mono font-bold">
                    ({filteredClients.length} venues)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleResetFilter}
                  className="text-xs font-semibold text-[#111827] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>Center Kerala</span>
                </button>
              </div>

              <div className="relative rounded-2xl overflow-hidden border border-gray-100 dark:border-neutral-800 bg-gradient-to-b from-emerald-50/35 via-white to-slate-50/60 dark:from-[#0f1318] dark:via-[#14171d] dark:to-[#0c0d0e] shadow-inner h-[480px] sm:h-[540px] flex items-center justify-center">
                {/* Zoom Controls */}
                <div className="absolute top-3 right-3 z-20 flex flex-col gap-1 bg-white/90 dark:bg-[#14171d]/90 backdrop-blur-xs border border-gray-200 dark:border-neutral-800 rounded-xl p-1 shadow-xs">
                  <button
                    type="button"
                    onClick={() => setMapZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))))}
                    className="w-7 h-7 rounded-lg hover:bg-gray-100 dark:hover:bg-neutral-800 text-xs font-bold text-gray-700 dark:text-neutral-200 cursor-pointer"
                    title="Zoom In"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                    className="w-7 h-7 rounded-lg hover:bg-gray-100 dark:hover:bg-neutral-800 text-xs font-bold text-gray-700 dark:text-neutral-200 cursor-pointer"
                    title="Zoom Out"
                  >
                    -
                  </button>
                </div>

                {/* Hovered District Tooltip */}
                {hoveredDistrictId && (
                  <div className="absolute top-3 left-3 z-20 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#14171d]/95 border border-gray-200 dark:border-neutral-700 shadow-sm text-xs pointer-events-none">
                    <span className="font-bold text-gray-900 dark:text-white">
                      {KERALA_DISTRICTS.find((d) => d.id === hoveredDistrictId)?.name}
                    </span>
                    <span className="ml-2 text-[#2C8567] font-semibold">
                      {keralaStats.districtStats[hoveredDistrictId]?.count || 0} bookings
                    </span>
                  </div>
                )}

                {/* Exact Kerala 14-District SVG Map */}
                <div className="w-full h-full overflow-auto flex items-center justify-center p-3">
                  <svg
                    viewBox="0 0 460 760"
                    className="h-full w-auto max-w-full transition-transform duration-200 select-none"
                    style={{
                      transform: mapZoom !== 1 ? `scale(${mapZoom})` : undefined,
                      transformOrigin: 'center center',
                    }}
                  >
                    {/* 14 Exact District Polygons */}
                    {KERALA_DISTRICTS.map((district) => {
                      const svgData = EXACT_KERALA_SVG[district.id];
                      if (!svgData) return null;
                      const stat = keralaStats.districtStats[district.id];
                      const count = stat?.count || 0;
                      const isSelected = selectedDistrictId === district.id;
                      const isHovered = hoveredDistrictId === district.id;
                      const isDark = resolvedTheme === 'dark';

                      const fill = isSelected
                        ? '#17AA5C'
                        : isHovered
                        ? isDark ? '#1e3a2f' : '#d1fae5'
                        : count > 0
                        ? isDark ? '#152822' : '#ecfdf5'
                        : isDark ? '#181c24' : '#f8fafc';

                      const stroke = isSelected
                        ? '#0f7a41'
                        : isHovered
                        ? '#17AA5C'
                        : isDark ? '#2d3748' : '#cbd5e1';

                      return (
                        <g
                          key={district.id}
                          onMouseEnter={() => setHoveredDistrictId(district.id)}
                          onMouseLeave={() => setHoveredDistrictId(null)}
                          onClick={() => {
                            setSelectedDistrictId(isSelected ? null : district.id);
                            setSelectedClientId(null);
                          }}
                          className="cursor-pointer transition-colors"
                        >
                          <path
                            d={svgData.path}
                            fill={fill}
                            stroke={stroke}
                            strokeWidth={isSelected || isHovered ? 2 : 1.1}
                            strokeLinejoin="round"
                          />
                          <text
                            x={svgData.center[0]}
                            y={svgData.center[1]}
                            textAnchor="middle"
                            dominantBaseline="central"
                            className="pointer-events-none font-sans"
                            fontSize={count > 0 ? '8.5' : '7.5'}
                            fontWeight={isSelected || count > 0 ? '700' : '500'}
                            fill={
                              isSelected
                                ? '#ffffff'
                                : isDark
                                ? '#cbd5e1'
                                : '#334155'
                            }
                          >
                            {district.name}
                          </text>
                          {count > 0 && (
                            <g className="pointer-events-none">
                              <circle
                                cx={svgData.center[0]}
                                cy={svgData.center[1] + 12}
                                r="7.5"
                                fill={isSelected ? '#ffffff' : '#17AA5C'}
                              />
                              <text
                                x={svgData.center[0]}
                                y={svgData.center[1] + 12.5}
                                textAnchor="middle"
                                dominantBaseline="central"
                                fontSize="7.5"
                                fontWeight="800"
                                fill={isSelected ? '#17AA5C' : '#ffffff'}
                              >
                                {count}
                              </text>
                            </g>
                          )}
                        </g>
                      );
                    })}

                    {/* Client Shoot Pins projected onto exact Kerala coordinates */}
                    {filteredClients.map((client, idx) => {
                      const coords = getClientCoordinates(client, idx);
                      const [px, py] = projectKeralaCoord(coords[0], coords[1]);
                      const statusObj =
                        typeof client.status === 'object' && client.status !== null
                          ? client.status
                          : null;
                      const statusColor = statusObj?.color || '#17AA5C';
                      const isClientSelected = selectedClientId === client._id;

                      return (
                        <g
                          key={client._id}
                          transform={`translate(${px}, ${py})`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedClientId(client._id);
                          }}
                          className="cursor-pointer"
                        >
                          {isClientSelected && (
                            <circle
                              r="11"
                              fill={statusColor}
                              opacity="0.25"
                              className="animate-ping"
                            />
                          )}
                          <circle
                            r={isClientSelected ? 6.5 : 4.5}
                            fill={statusColor}
                            stroke="#ffffff"
                            strokeWidth="1.5"
                          />
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Selected Client Floating Card */}
                {selectedClient && (
                  <div className="absolute bottom-3 left-3 right-3 z-20 bg-white/95 dark:bg-[#14171d]/95 backdrop-blur-md border border-gray-200 dark:border-neutral-700 rounded-2xl p-3 shadow-lg flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                        {selectedClient.name}
                      </p>
                      <p className="text-[11px] text-gray-500 truncate">
                        {selectedClient.district || matchClientToDistrict(selectedClient)?.name || 'Kerala'}
                        {selectedClient.location ? ` • ${selectedClient.location}` : ''}
                        {selectedClient.date ? ` • ${formatDate(selectedClient.date)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {selectedClient.phone && (
                        <>
                          <button
                            type="button"
                            onClick={() => setWhatsAppClient(selectedClient)}
                            className="px-2.5 py-1 rounded-xl bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            WhatsApp
                          </button>
                          <a
                            href={`tel:${selectedClient.phone}`}
                            className="px-2.5 py-1 rounded-xl bg-blue-600 text-white text-[11px] font-semibold"
                          >
                            Call
                          </a>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => openClientSidebar(selectedClient)}
                        className="px-2.5 py-1 rounded-xl bg-[#111827] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Open
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Shoots Roster Column */}
            <div className="lg:col-span-5 bg-white dark:bg-[#14171d] rounded-2xl border border-gray-100/90 dark:border-neutral-800 p-4 shadow-[0_2px_16px_rgba(0,0,0,0.03)] flex flex-col min-h-[500px]">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-neutral-800 mb-3">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#111827]" />
                  <span>
                    {selectedDistrictName ? `${selectedDistrictName} Shoots` : 'All Kerala Shoots'}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-neutral-300 font-semibold">
                    {filteredClients.length}
                  </span>
                </h3>
              </div>

              {filteredClients.length === 0 ? (
                <div className="py-16 text-center text-xs text-gray-400">
                  <MapPin className="w-8 h-8 mx-auto text-gray-300 dark:text-neutral-700 mb-2" />
                  <p className="font-semibold text-gray-700 dark:text-neutral-300">
                    No shoots in this location
                  </p>
                  <p className="mt-1">Try resetting the district filter or search query.</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleResetFilter}
                    className="mt-3 rounded-2xl text-xs font-semibold cursor-pointer"
                  >
                    Reset Filter
                  </Button>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[480px] overflow-y-auto modal-scroll pr-1 flex-1">
                  {filteredClients.map((client) => {
                    const district = matchClientToDistrict(client);
                    const hasPhone = Boolean(client.phone);
                    const isSelected = selectedClientId === client._id;

                    return (
                      <div
                        key={client._id}
                        className={`p-3 rounded-2xl border transition-all ${
                          isSelected
                            ? 'border-[#111827] bg-red-50/20 dark:bg-red-950/20 ring-1 ring-[#111827]/40 shadow-xs'
                            : 'border-gray-100 dark:border-neutral-800 hover:border-gray-200 dark:hover:border-neutral-700 bg-white dark:bg-[#14171d]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <button
                                type="button"
                                onClick={() => openClientSidebar(client)}
                                className="font-bold text-sm text-gray-900 dark:text-white hover:text-[#111827] hover:underline transition-colors truncate text-left cursor-pointer"
                              >
                                {client.name || 'Unnamed Client'}
                              </button>
                              <StatusBadge status={client.status} size="sm" />
                            </div>

                            <div className="flex items-center gap-2 mt-1.5 flex-wrap text-xs text-gray-500 dark:text-neutral-400">
                              <span className="font-semibold text-gray-700 dark:text-neutral-300">
                                📍 {client.district || district?.name || 'Kerala'}
                              </span>
                              {client.location && (
                                <span className="truncate max-w-[150px]">({client.location})</span>
                              )}
                              {client.date && (
                                <span className="flex items-center gap-1 text-gray-500">
                                  <Calendar className="w-3.5 h-3.5 text-[#111827]" />
                                  {formatDate(client.date)}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleLocateClient(client)}
                              className="p-1.5 rounded-2xl bg-gray-50 dark:bg-neutral-800 hover:bg-[#111827] hover:text-white text-gray-600 dark:text-neutral-300 transition-colors cursor-pointer"
                              title="Locate on Map"
                            >
                              <Navigation className="w-3.5 h-3.5" />
                            </button>

                            {hasPhone && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setWhatsAppClient(client)}
                                  className="p-1.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                                  title="WhatsApp"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                </button>
                                <a
                                  href={`tel:${client.phone}`}
                                  className="p-1.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 hover:bg-blue-600 hover:text-white transition-colors"
                                  title="Call"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                </a>
                              </>
                            )}

                            <button
                              type="button"
                              onClick={() => setDeleteTargetClient(client)}
                              className="p-1.5 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-600 hover:bg-red-600 hover:text-white transition-colors cursor-pointer"
                              title="Delete Lead"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => openClientSidebar(client)}
                              className="p-1.5 rounded-2xl bg-gray-50 dark:bg-neutral-800 text-gray-600 dark:text-neutral-300 hover:bg-gray-200 transition-colors cursor-pointer"
                              title="Open Lead"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Client Confirmation Modal */}
      <DeleteClientModal
        open={deleteTargetClient !== null}
        onOpenChange={(open) => !open && setDeleteTargetClient(null)}
        client={deleteTargetClient}
        onDeleted={(deletedId) => {
          setLocalDeletedIds((prev) => [...prev, deletedId]);
          onClientUpdated?.({ _id: deletedId, isArchived: true } as Client);
          window.dispatchEvent(new CustomEvent('client-updated'));
        }}
      />

      {/* WhatsApp Modal */}
      {whatsAppClient && (
        <WhatsAppModal
          open={Boolean(whatsAppClient)}
          onOpenChange={(open) => !open && setWhatsAppClient(null)}
          client={whatsAppClient}
        />
      )}

      {/* Right-Side Lead Details Sidebar */}
      <ClientSidebarDrawer
        clientId={drawerClientId}
        statuses={statuses}
        open={!!drawerClientId}
        onOpenChange={(isOpen) => !isOpen && setDrawerClientId(null)}
        onUpdated={(updated) => onClientUpdated?.(updated)}
        onDeleted={(deletedId) => {
          setDrawerClientId(null);
          setLocalDeletedIds((prev) => [...prev, deletedId]);
          onClientUpdated?.({ _id: deletedId, isArchived: true } as Client);
        }}
      />
    </div>
  );
}
