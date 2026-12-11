'use client';
import { useState, useEffect } from 'react';
import {
  UserCheck,
  Plus,
  Shield,
  ShieldAlert,
  Trash2,
  Lock,
  Mail,
  User as UserIcon,
  CheckCircle2,
  XCircle,
  SlidersHorizontal,
  RotateCcw,
  Check,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { User } from '@/types';
import { formatDate, getInitials } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { navItems } from '@/components/layout/Sidebar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { TableLoadingSkeleton } from '@/components/shared/LoadingSkeleton';
import { toast } from 'sonner';

export default function TeamPage() {
  const { user: currentUser } = useAuth();
  const [team, setTeam] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Add modal
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'staff'>('staff');
  const [submitting, setSubmitting] = useState(false);

  // Delete modal
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Sidebar access permissions modal
  const [accessUser, setAccessUser] = useState<User | null>(null);
  const [userNavItems, setUserNavItems] = useState<string[]>([]);
  const [savingAccess, setSavingAccess] = useState(false);

  // Password reset modal
  const [passwordUser, setPasswordUser] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const handleSavePassword = async () => {
    if (!passwordUser || !newPassword.trim()) return;
    if (newPassword.trim().length < 4) {
      toast.error('Password must be at least 4 characters');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch(`/api/team/${passwordUser._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: newPassword.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update password');
      toast.success(`Password updated for ${passwordUser.name}`);
      setPasswordUser(null);
      setNewPassword('');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error updating password');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleOpenAccess = (member: User) => {
    setAccessUser(member);
    if (member.allowedNavItems && Array.isArray(member.allowedNavItems) && member.allowedNavItems.length > 0) {
      setUserNavItems(member.allowedNavItems);
    } else {
      // Default: all nav items enabled
      setUserNavItems(navItems.map((item) => item.href));
    }
  };

  const handleToggleNavItem = (href: string, checked: boolean) => {
    setUserNavItems((prev) => {
      if (checked) {
        return prev.includes(href) ? prev : [...prev, href];
      } else {
        return prev.filter((itemHref) => itemHref !== href);
      }
    });
  };

  const handleSelectAllNavItems = () => {
    setUserNavItems(navItems.map((item) => item.href));
  };

  const handleSaveAccess = async () => {
    if (!accessUser) return;
    setSavingAccess(true);
    try {
      const res = await fetch(`/api/team/${accessUser._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ allowedNavItems: userNavItems }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update access');
      toast.success(`Sidebar access updated for ${accessUser.name}`);
      setAccessUser(null);
      fetchTeam();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating access';
      toast.error(msg);
    } finally {
      setSavingAccess(false);
    }
  };

  const fetchTeam = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/team');
      if (res.ok) {
        const data = await res.json();
        setTeam(data.data || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser?.role === 'admin') {
      fetchTeam();
    } else {
      setLoading(false);
    }
  }, [currentUser]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !password.trim()) {
      toast.error('All fields are required');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password, role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add member');
      toast.success('Team member added');
      setName('');
      setEmail('');
      setPassword('');
      setAddOpen(false);
      fetchTeam();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error adding member';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (targetUser: User) => {
    try {
      const res = await fetch(`/api/team/${targetUser._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !targetUser.isActive }),
      });
      if (!res.ok) throw new Error('Failed to update user');
      toast.success('User updated');
      fetchTeam();
    } catch {
      toast.error('Could not update status');
    }
  };

  const handleDelete = async () => {
    if (!deletingUser) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/team/${deletingUser._id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete');
      toast.success('Member removed');
      setDeletingUser(null);
      fetchTeam();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error deleting member';
      toast.error(msg);
    } finally {
      setDeleteLoading(false);
    }
  };

  if (currentUser && currentUser.role !== 'admin') {
    return (
      <div className="bg-white dark:bg-[#14171d] p-12 rounded-2xl border border-gray-100 dark:border-neutral-800 text-center max-w-md mx-auto my-12 shadow-sm">
        <div className="w-12 h-12 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-full flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">Admin Access Required</h2>
        <p className="text-sm text-gray-500 dark:text-neutral-400 mt-2">
          Only organization administrators can view and manage the team roster and user credentials.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-10 font-sans">
      {/* Clean Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-gray-900 dark:text-white tracking-tight">Team</h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-medium mt-0.5">
            Manage your crew, assign roles, and handle staff access accounts.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setAddOpen(true)}
          className="flex items-center gap-1.5 bg-[var(--primary)] hover:opacity-90 text-white rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] px-4 h-9 text-xs sm:text-sm font-bold cursor-pointer self-start sm:self-auto shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Member
        </Button>
      </div>

      {loading ? (
        <TableLoadingSkeleton rows={5} cols={5} />
      ) : (
        <div className="bg-white dark:bg-[#14171d] rounded-[10px] border-0 overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.02)] animate-fade-up delay-75">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50/50">
                <TableHead>Member</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Sidebar Access</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {team.map((member) => (
                <TableRow key={member._id} className="hover:bg-gray-50/80">
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="text-xs bg-blue-100 text-blue-700 font-semibold">
                          {getInitials(member.name)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-semibold text-gray-900">{member.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-gray-600">{member.email}</TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                        member.role === 'admin'
                          ? 'bg-purple-50 text-purple-700 border border-purple-200'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {member.role === 'admin' && <Shield className="w-3 h-3 mr-1 text-purple-600" />}
                      {member.role}
                    </span>
                  </TableCell>
                  <TableCell>
                    <button
                      onClick={() => handleToggleActive(member)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                        member.isActive
                          ? 'bg-green-50 text-green-700 hover:bg-green-100'
                          : 'bg-red-50 text-red-600 hover:bg-red-100'
                      }`}
                    >
                      {member.isActive ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" /> Active
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3 h-3" /> Inactive
                        </>
                      )}
                    </button>
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => handleOpenAccess(member)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-2xl text-xs font-medium border border-gray-200 hover:border-gray-300 hover:bg-gray-50 text-gray-700 hover:text-black transition-all shadow-2xs"
                      title="Configure sidebar menu items visible to this user"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-gray-400 group-hover:text-[#111827]" />
                      <span>
                        {!member.allowedNavItems || member.allowedNavItems.length === 0 || member.allowedNavItems.length === navItems.length
                          ? 'All 7 Tabs'
                          : `${member.allowedNavItems.length} of ${navItems.length} Tabs`}
                      </span>
                    </button>
                  </TableCell>
                  <TableCell className="text-xs text-gray-500">
                    {formatDate(member.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setPasswordUser(member);
                          setNewPassword('');
                        }}
                        className="text-gray-400 hover:text-[#111827] h-8 w-8 cursor-pointer"
                        title="Reset user password"
                      >
                        <Lock className="w-3.5 h-3.5" />
                      </Button>
                      {currentUser?._id !== member._id && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeletingUser(member)}
                          className="text-gray-400 hover:text-red-600 h-8 w-8 cursor-pointer"
                          title="Remove member"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Add Member Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-xl p-6">
          <form onSubmit={handleAddMember}>
            <DialogHeader>
              <DialogTitle>Add Team Member</DialogTitle>
              <DialogDescription>
                Create credentials for a crew member or administrator.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="memberName">Full Name</Label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    id="memberName"
                    placeholder="e.g. Aman Verma"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="memberEmail">Email Address</Label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    id="memberEmail"
                    type="email"
                    placeholder="member@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="memberPass">Temporary Password</Label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    id="memberPass"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="memberRole">Role</Label>
                <Select
                  value={role}
                  onValueChange={(val) => setRole(val as 'admin' | 'staff')}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="staff">Staff (Production Crew)</SelectItem>
                    <SelectItem value="admin">Admin (Full Access)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Creating...' : 'Create Member'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deletingUser}
        onOpenChange={(open) => {
          if (!open) setDeletingUser(null);
        }}
        title="Remove Member"
        description={`Are you sure you want to remove ${deletingUser?.name}? They will lose access to the system.`}
        confirmLabel="Remove"
        variant="destructive"
        loading={deleteLoading}
        onConfirm={handleDelete}
      />

      {/* Sidebar Access Permissions Dialog */}
      <Dialog open={!!accessUser} onOpenChange={(open) => !open && setAccessUser(null)}>
        <DialogContent className="sm:max-w-2xl p-6">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-gray-200/80 dark:border-neutral-700/80 text-[#111827] flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-4 h-4 text-[#111827]" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-gray-900">
                  Sidebar Access: {accessUser?.name}
                </DialogTitle>
                <DialogDescription className="text-xs text-gray-500">
                  Toggle what pages appear on {accessUser?.name}&apos;s sidebar menu.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="py-2 space-y-3">
            {/* Quick Actions */}
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 text-xs">
              <span className="font-semibold text-gray-700">
                {userNavItems.length} of {navItems.length} sidebar items active
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllNavItems}
                  className="text-xs font-semibold text-[#111827] hover:underline"
                >
                  Enable All
                </button>
                <span className="text-gray-300">|</span>
                <button
                  type="button"
                  onClick={() => setUserNavItems(['/'])}
                  className="text-xs font-medium text-gray-500 hover:text-gray-800"
                >
                  Only Home
                </button>
              </div>
            </div>

            {/* List of sidebar items */}
            <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isChecked = userNavItems.includes(item.href);
                return (
                  <div
                    key={item.href}
                    onClick={() => handleToggleNavItem(item.href, !isChecked)}
                    className={`flex items-center justify-between p-3 rounded-2xl border cursor-pointer transition-all ${
                      isChecked
                        ? 'bg-emerald-50/50 border-emerald-200'
                        : 'bg-gray-50/40 border-gray-200/60 opacity-60 hover:opacity-80'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-9 h-9 rounded-2xl flex items-center justify-center transition-colors ${
                          isChecked
                            ? 'bg-[#141414] text-white shadow-2xs'
                            : 'bg-gray-100 text-gray-400'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-gray-900">{item.label}</p>
                          <span className="text-[11px] font-mono text-gray-400">{item.href}</span>
                        </div>
                        <p className="text-xs text-gray-500">{item.description}</p>
                      </div>
                    </div>
                    <div onClick={(e) => e.stopPropagation()}>
                      <Switch
                        checked={isChecked}
                        onCheckedChange={(val) => handleToggleNavItem(item.href, val)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-gray-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAccessUser(null)}
              disabled={savingAccess}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSaveAccess}
              disabled={savingAccess}
              className="bg-[var(--primary)] hover:opacity-90 text-white text-xs font-semibold px-4 rounded-2xl shadow-xs cursor-pointer"
            >
              {savingAccess ? 'Saving...' : 'Save Permissions'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password Reset Modal */}
      <Dialog open={Boolean(passwordUser)} onOpenChange={(open) => !open && setPasswordUser(null)}>
        <DialogContent className="sm:max-w-xl rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#111827]" />
              Reset Password for {passwordUser?.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-500">
              Set a new login password for {passwordUser?.email}. They will be able to sign in immediately.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSavePassword();
            }}
            className="space-y-4 py-2"
          >
            <div className="space-y-1.5">
              <Label htmlFor="resetNewPass" className="text-xs font-semibold text-gray-700">New Password</Label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  id="resetNewPass"
                  type="password"
                  placeholder="Enter at least 4 characters..."
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="pl-9 text-xs rounded-2xl"
                  required
                  autoFocus
                />
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2 border-t border-gray-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPasswordUser(null)}
                disabled={savingPassword}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={savingPassword || !newPassword.trim()}
                className="bg-[var(--primary)] hover:opacity-90 text-white text-xs font-bold px-4 rounded-2xl shadow-xs cursor-pointer"
              >
                {savingPassword ? 'Updating...' : 'Set New Password'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
