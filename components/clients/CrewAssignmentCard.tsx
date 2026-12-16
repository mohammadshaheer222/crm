'use client';

import React, { useState, useEffect } from 'react';
import {
  Camera,
  Video,
  Plane,
  Film,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Share2,
  User,
  Users,
  Clock,
  MapPin,
  Calendar,
  X,
  Phone,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import { Client, CrewAssignment } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { openWhatsApp } from '@/lib/whatsapp';
import { formatDate } from '@/lib/utils';
import { toast } from 'sonner';

interface CrewAssignmentCardProps {
  client: Client;
  onUpdate?: () => void;
}

const CREW_ROLES = [
  { label: 'Lead Photographer', icon: Camera, color: 'bg-gray-100 text-[#111827] dark:text-white dark:bg-neutral-800 border-gray-200 dark:border-neutral-700' },
  { label: 'Candid Photographer', icon: Camera, color: 'bg-teal-50 text-teal-700 border-teal-200' },
  { label: 'Cinematographer', icon: Video, color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { label: 'Traditional Videographer', icon: Film, color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { label: 'Drone Pilot', icon: Plane, color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { label: 'Colorist / Editor', icon: Film, color: 'bg-purple-50 text-purple-700 border-purple-200' },
  { label: 'Assistant / Grip', icon: User, color: 'bg-gray-50 text-gray-700 border-gray-200' },
];

export function CrewAssignmentCard({ client, onUpdate }: CrewAssignmentCardProps) {
  const [crewList, setCrewList] = useState<CrewAssignment[]>(client.crew || []);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  // Form State
  const [roleOptions, setRoleOptions] = useState(CREW_ROLES);
  const [customRoleInput, setCustomRoleInput] = useState('');
  const [teamAvailability, setTeamAvailability] = useState<any[]>([]);
  const [fetchingAvailability, setFetchingAvailability] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [customName, setCustomName] = useState('');
  const [selectedRole, setSelectedRole] = useState(CREW_ROLES[0].label);
  const [phone, setPhone] = useState('');
  const [payout, setPayout] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [conflictWarning, setConflictWarning] = useState<any | null>(null);

  const shootDate = client.date || (client.dates && client.dates[0]) || '';

  // Fetch crew and availability on mount / when modal opens
  const fetchCrewAndAvailability = async () => {
    try {
      setFetchingAvailability(true);
      const res = await fetch(`/api/clients/${client._id}/crew`);
      if (res.ok) {
        const json = await res.json();
        setCrewList(json.data.crew || []);
        setTeamAvailability(json.data.teamAvailability || []);
      }
    } catch {
      // ignore
    } finally {
      setFetchingAvailability(false);
    }
  };

  useEffect(() => {
    fetchCrewAndAvailability();
  }, [client._id, client.date]);

  const handleAddCustomRole = () => {
    const trimmed = customRoleInput.trim();
    if (!trimmed) return;
    const existing = roleOptions.find((r) => r.label.toLowerCase() === trimmed.toLowerCase());
    if (!existing) {
      setRoleOptions((prev) => [
        ...prev,
        {
          label: trimmed,
          icon: User,
          color: 'bg-gray-50 text-gray-700 border-gray-200',
        },
      ]);
    }
    setSelectedRole(trimmed);
    setCustomRoleInput('');
    toast.success(`Selected role "${trimmed}"`);
  };

  const handleOpenModal = () => {
    fetchCrewAndAvailability();
    setSelectedUserId('');
    setCustomName('');
    setSelectedRole(CREW_ROLES[0].label);
    setCustomRoleInput('');
    setPhone('');
    setPayout('');
    setNotes('');
    setConflictWarning(null);
    setModalOpen(true);
  };

  // When a team member is selected, autofill name & check conflict
  const handleSelectTeamMember = (uId: string) => {
    setSelectedUserId(uId);
    setConflictWarning(null);

    if (uId === 'custom') {
      setCustomName('');
      setPhone('');
      return;
    }

    const member = teamAvailability.find((t) => t.userId === uId);
    if (member) {
      setCustomName(member.name);
      if (member.isCommitted && member.conflictDetails) {
        setConflictWarning(member.conflictDetails);
      }
    }
  };

  // Add Crew Submission
  const handleAssignCrew = async (force: boolean = false) => {
    if (!customName.trim()) {
      toast.error('Please enter or select a crew member name');
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch(`/api/clients/${client._id}/crew`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: selectedUserId && selectedUserId !== 'custom' ? selectedUserId : undefined,
          name: customName,
          role: selectedRole,
          phone,
          assignedDate: shootDate,
          payout: payout ? Number(payout) : undefined,
          notes,
          forceAssign: force,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        if (res.status === 409 && json.hasConflict) {
          setConflictWarning(json.conflictDetails);
          return;
        }
        throw new Error(json.error || 'Failed to assign crew');
      }

      toast.success(`${customName} assigned as ${selectedRole}`);
      setCrewList(json.data);
      setModalOpen(false);
      onUpdate?.();
    } catch (err: any) {
      toast.error(err.message || 'Error assigning crew');
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Crew Member
  const handleDeleteCrew = async (crewId?: string) => {
    if (!crewId) return;
    if (!confirm('Remove this crew member from the shoot?')) return;

    try {
      setLoading(true);
      const res = await fetch(`/api/clients/${client._id}/crew?crewId=${crewId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to remove crew assignment');
      const json = await res.json();
      setCrewList(json.data);
      toast.success('Crew member removed');
      onUpdate?.();
    } catch (err: any) {
      toast.error(err.message || 'Error removing crew');
    } finally {
      setLoading(false);
    }
  };

  // 1-Click WhatsApp Shoot Dispatch to Crew Member
  const handleSendWhatsAppDispatch = (member: CrewAssignment) => {
    const contact = member.phone || '';
    if (!contact) {
      toast.error(`Phone number missing for ${member.name}. Please edit to add phone.`);
      return;
    }

    const venue = client.location || client.district || 'Venue TBD';
    const clientName = client.name || 'Wedding Couple';
    const formattedDate = shootDate ? formatDate(shootDate) : 'Date TBD';

    const msg = `*📸 STUDIO CREW CALL SHEET*\n\nHey *${member.name}*,\nYou are assigned for our upcoming wedding shoot!\n\n*Shoot Details:*\n• *Role:* ${member.role}\n• *Client:* ${clientName}\n• *Date:* ${formattedDate}\n• *Location / Venue:* ${venue}\n\n*Call Time & Guidelines:*\n• Arrive 45 mins prior to ceremony.\n• Gear checklist: Dual bodies, prime lenses, charged batteries, formatted dual-SD cards.\n• Call studio coordinator for any route clarifications.\n\nLooking forward to a great shoot! 🎥✨`;

    openWhatsApp(contact, member.name, msg);
  };

  const getRoleBadge = (roleName: string) => {
    const found = CREW_ROLES.find((r) => r.label === roleName) || CREW_ROLES[0];
    const Icon = found.icon;
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-2xl text-xs font-bold border ${found.color}`}>
        <Icon className="w-3.5 h-3.5" />
        <span>{roleName}</span>
      </span>
    );
  };

  return (
    <div className="bg-white dark:bg-[#14171d] rounded-2xl border border-gray-100 dark:border-neutral-800 p-4 sm:p-6 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 dark:border-neutral-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-[#111827]" />
              Production Crew & Photographers
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[#111827] text-[11px] font-bold">
              {crewList.length} Assigned
            </span>
          </div>
          <p className="text-xs text-gray-500 dark:text-neutral-400 mt-0.5">
            Manage assigned photographers, videographers & drone pilots with date conflict checking.
          </p>
        </div>

        <Button
          type="button"
          onClick={handleOpenModal}
          size="sm"
          className="bg-[var(--primary)] hover:opacity-90 text-white text-xs font-bold gap-1.5 rounded-2xl shadow-xs cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Assign Crew Member
        </Button>
      </div>

      {/* Date Notice */}
      <div className="flex items-center gap-2 p-3 rounded-2xl bg-gray-50 dark:bg-neutral-800/60 border border-gray-100 dark:border-neutral-800 text-xs">
        <Calendar className="w-4 h-4 text-[#111827] dark:text-white shrink-0" />
        <span className="text-gray-600 dark:text-neutral-300">
          Shoot Date:{' '}
          <strong className="text-gray-900 dark:text-white font-bold">
            {shootDate ? formatDate(shootDate) : 'Not Scheduled Yet'}
          </strong>
        </span>
        {shootDate && (
          <span className="ml-auto text-[11px] text-gray-400 font-medium">
            Conflict checking active for {shootDate}
          </span>
        )}
      </div>

      {/* Crew Cards Grid */}
      {crewList.length === 0 ? (
        <div className="p-8 text-center rounded-2xl border-2 border-dashed border-gray-200 dark:border-neutral-800 space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[#111827] flex items-center justify-center mx-auto">
            <Camera className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-gray-900 dark:text-white">No Crew Assigned Yet</h4>
            <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1">
              Assign photographers, cinematographers, or drone operators for this shoot to prevent date conflicts.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleOpenModal}
            className="text-xs font-bold gap-1 rounded-2xl"
          >
            <Plus className="w-3.5 h-3.5" /> Assign First Crew Member
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {crewList.map((member) => (
            <div
              key={member._id || member.name}
              className="p-3.5 rounded-2xl border border-gray-100 dark:border-neutral-800 bg-white dark:bg-[#111317] hover:border-gray-200 dark:hover:border-neutral-700 transition-all shadow-2xs flex flex-col justify-between space-y-3 group"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-900 dark:text-white">
                      {member.name}
                    </span>
                    {member.phone && (
                      <span className="text-[11px] font-mono text-gray-400">
                        {member.phone}
                      </span>
                    )}
                  </div>
                  <div>{getRoleBadge(member.role)}</div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteCrew(member._id)}
                  className="p-1.5 rounded-2xl text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                  title="Remove crew member"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Action Bar */}
              <div className="pt-2 border-t border-gray-100 dark:border-neutral-800/80 flex items-center justify-between text-xs">
                {member.payout ? (
                  <span className="text-gray-500 font-medium font-mono text-[11px]">
                    Payout: <strong className="text-gray-900 dark:text-white">₹{member.payout.toLocaleString('en-IN')}</strong>
                  </span>
                ) : (
                  <span className="text-[11px] text-gray-400">Studio Staff</span>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleSendWhatsAppDispatch(member)}
                  className="h-7 px-2.5 text-[11px] font-bold gap-1 rounded-2xl text-emerald-700 bg-emerald-50/60 border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                >
                  <Share2 className="w-3 h-3 text-emerald-600" />
                  <span>Send Call Sheet</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Crew Assignment Dialog with Live Date Conflict Checker */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="!w-[calc(100%-1rem)] sm:!w-full !max-w-2xl rounded-2xl p-6 space-y-4">
          <DialogHeader className="pb-2 border-b border-gray-100 dark:border-neutral-800">
            <DialogTitle className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Camera className="w-5 h-5 text-[#111827]" />
              Assign Crew Member
            </DialogTitle>
          </DialogHeader>

          {/* Conflict Alert Banner if detected */}
          {conflictWarning && (
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 space-y-2 animate-in fade-in">
              <div className="flex items-center gap-2 font-bold text-xs">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Date Conflict Warning: Already Committed!</span>
              </div>
              <p className="text-xs leading-relaxed">
                <strong>{customName}</strong> is already committed on <strong>{shootDate ? formatDate(shootDate) : 'this date'}</strong> for:
              </p>
              <div className="p-2 rounded-2xl bg-white/70 dark:bg-black/30 text-xs space-y-0.5">
                <p className="font-bold text-gray-900 dark:text-white">
                  Client: {conflictWarning.clientName}
                </p>
                <p className="text-gray-600 dark:text-neutral-300">
                  Venue: {conflictWarning.location}
                </p>
                <p className="text-[11px] text-amber-700 font-semibold">
                  Role: {conflictWarning.role}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleAssignCrew(true)}
                  disabled={submitting}
                  className="h-7 text-xs bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-2xl"
                >
                  Confirm Double Booking Anyway
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedUserId('');
                    setConflictWarning(null);
                  }}
                  className="h-7 text-xs rounded-2xl"
                >
                  Choose Someone Else
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-3.5 text-xs">
            {/* 1. Pick Studio Team Member (hidden for Lead Photographer: name only) */}
            {selectedRole !== 'Lead Photographer' && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-700 dark:text-neutral-300">
                  1. Select from Studio Team (Live Availability for {shootDate ? formatDate(shootDate) : 'Shoot Date'}):
                </Label>
                {fetchingAvailability ? (
                  <div className="flex items-center gap-2 p-2 text-xs text-gray-400">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Checking date availability...
                  </div>
                ) : (
                  <select
                    value={selectedUserId}
                    onChange={(e) => handleSelectTeamMember(e.target.value)}
                    className="w-full h-9 px-3 rounded-[8px] bg-gray-100/80 dark:bg-neutral-800/80 border border-gray-200 dark:border-neutral-700 text-xs font-medium text-gray-900 dark:text-white focus:outline-none focus:bg-gray-50 dark:focus:bg-neutral-800 focus:border-gray-400 dark:focus:border-neutral-500 cursor-pointer"
                  >
                    <option value="">-- Choose Team Member --</option>
                    {teamAvailability.map((member) => (
                      <option key={member.userId} value={member.userId}>
                        {member.name} {member.isCommitted ? `🔴 [ALREADY COMMITTED to ${member.conflictDetails?.clientName}]` : '🟢 [AVAILABLE]'}
                      </option>
                    ))}
                    <option value="custom">➕ External Freelancer / Custom Person</option>
                  </select>
                )}
              </div>
            )}

            {/* 2. Crew Member Name */}
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-gray-500">
                {selectedRole === 'Lead Photographer' ? 'Lead Photographer Name' : 'Name'}
              </Label>
              <Input
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={selectedRole === 'Lead Photographer' ? 'Enter Lead Photographer Name (e.g. Arun Kumar)' : 'Full Name (e.g. Arun Kumar)'}
                className="font-bold"
                autoFocus={selectedRole === 'Lead Photographer'}
              />
            </div>

            {/* 3. Role Selector */}
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-gray-500">Shoot Role</Label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {roleOptions.map((role) => (
                  <button
                    key={role.label}
                    type="button"
                    onClick={() => setSelectedRole(role.label)}
                    className={`p-2 rounded-2xl border text-left text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                      selectedRole === role.label
                        ? 'border-[#111827] bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white font-bold shadow-2xs'
                        : 'border-gray-200 hover:bg-gray-50 text-gray-700 dark:text-neutral-300'
                    }`}
                  >
                    <role.icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{role.label}</span>
                  </button>
                ))}
              </div>

              {/* Manual Custom Role Input */}
              <div className="flex items-center gap-1.5 pt-0.5">
                <div className="relative flex-1">
                  <Input
                    placeholder="Type custom shoot role & press Add (e.g. Gimbal Tech, Sound)..."
                    value={customRoleInput}
                    onChange={(e) => setCustomRoleInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomRole();
                      }
                    }}
                    className="h-8 text-xs bg-white dark:bg-neutral-800 border-gray-200 dark:border-neutral-700 pr-16"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={!customRoleInput.trim()}
                    onClick={handleAddCustomRole}
                    className="absolute right-1 top-1 h-6 px-2 text-[10px] font-bold bg-[var(--primary)] hover:opacity-90 text-white rounded cursor-pointer disabled:opacity-40"
                  >
                    + Add
                  </Button>
                </div>
              </div>
            </div>

            {/* 4. Phone & Payout */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-[11px] font-semibold text-gray-500">Phone (for WhatsApp Dispatch)</Label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 555-0123"
                  className="h-8 text-xs font-mono mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px] font-semibold text-gray-500">Day Rate / Payout (₹)</Label>
                <Input
                  type="number"
                  value={payout}
                  onChange={(e) => setPayout(e.target.value)}
                  placeholder="e.g. 7000"
                  className="h-8 text-xs font-mono mt-1"
                />
              </div>
            </div>

            {/* 5. Notes */}
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-gray-500">Call Time & Equipment Notes</Label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Report at 7:30 AM with FX3 + 24-70mm GM II"
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-gray-100 dark:border-neutral-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setModalOpen(false)}
              className="text-xs h-8 rounded-2xl"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => handleAssignCrew(false)}
              disabled={submitting}
              className="bg-[var(--primary)] hover:opacity-90 text-white text-xs font-bold h-8 px-4 rounded-2xl shadow-xs cursor-pointer"
            >
              {submitting ? 'Assigning...' : 'Confirm Assignment'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
