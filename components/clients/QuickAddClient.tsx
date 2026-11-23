'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Dialog,
  DialogContent,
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
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { Status, Requirement, CalendarShootEvent } from '@/types';
import { ALL_DISTRICT_OPTIONS } from '@/lib/geoTracking';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Plus,
  X,
  MapPin,
  Upload,
  FileText,
  Loader2,
  Sparkles,
  IndianRupee,
  Check,
  Package,
  Layers,
  Phone,
  Trash2,
  Tag,
  MessageSquare,
  ChevronDown,
  Search,
  Camera,
  Video,
  Film,
  Plane,
  Users,
} from 'lucide-react';

const QUICK_REQUIREMENTS = [
  'Wedding Photography',
  'Candid Photography',
  'Traditional Video',
  'Cinematography Reel',
  'Drone Coverage',
  'Pre-Wedding Shoot',
  'Luxury Wedding Album',
];

interface TeamMemberAvailability {
  _id: string;
  name: string;
  email: string;
  role: string;
  phone?: string;
  isCommitted?: boolean;
  conflictDetails?: {
    clientId: string;
    clientName: string;
    location: string;
    role: string;
    date: string;
  } | null;
}

interface SelectedCrewItem {
  role: string;
  userId?: string;
  name: string;
  phone?: string;
  payout?: number;
}

const CREW_ROLES_OPTIONS = [
  { id: 'lead_photo', role: 'Lead Photographer', icon: Camera, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  { id: 'candid_photo', role: 'Candid Photographer', icon: Camera, color: 'text-teal-700 bg-teal-50 border-teal-200' },
  { id: 'cinematographer', role: 'Cinematographer', icon: Video, color: 'text-blue-700 bg-blue-50 border-blue-200' },
  { id: 'traditional_video', role: 'Traditional Videographer', icon: Film, color: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
  { id: 'drone_pilot', role: 'Drone Pilot', icon: Plane, color: 'text-amber-700 bg-amber-50 border-amber-200' },
  { id: 'assistant', role: 'Assistant / Lighting', icon: Users, color: 'text-purple-700 bg-purple-50 border-purple-200' },
];

interface QuickAddClientProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultStatusId?: string;
  onSuccess?: () => void;
}

interface FormErrors {
  name?: string;
  phone?: string;
  date?: string;
  requirements?: string;
  general?: string;
}

function formatFriendlyDate(dateStr: string) {
  if (!dateStr) return '';
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return '';
    const date = new Date(y, m - 1, d);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return '';
  }
}

export function QuickAddClient({
  open,
  onOpenChange,
  defaultStatusId,
  onSuccess,
}: QuickAddClientProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [district, setDistrict] = useState('');
  const [location, setLocation] = useState('');
  const [dates, setDates] = useState<string[]>(['']);

  // Requirements state: multi-selection dropdown with saved requirements
  const [selectedRequirements, setSelectedRequirements] = useState<string[]>([]);
  const [savedRequirements, setSavedRequirements] = useState<Requirement[]>([]);
  const [reqSearch, setReqSearch] = useState('');
  const [newCustomReq, setNewCustomReq] = useState('');
  const [showReqDropdown, setShowReqDropdown] = useState(false);
  const reqDropdownRef = useRef<HTMLDivElement>(null);

  // Close requirements dropdown on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (reqDropdownRef.current && !reqDropdownRef.current.contains(e.target as Node)) {
        setShowReqDropdown(false);
      }
    }
    if (showReqDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showReqDropdown]);

  // Pricing & Commercials
  const [workPrice, setWorkPrice] = useState('');
  const [advancePaid, setAdvancePaid] = useState('');

  // Separate Fields: Notes vs Package Details (Switched via clean tabs to avoid congestion)
  const [activeTab, setActiveTab] = useState<'notes' | 'package'>('notes');
  const [packageDetails, setPackageDetails] = useState('');
  const [noteContent, setNoteContent] = useState('');

  // Status & Pipeline (Dropdown)
  const [statusId, setStatusId] = useState('');
  const [statuses, setStatuses] = useState<Status[]>([]);

  // State flags
  const [submitting, setSubmitting] = useState(false);
  const [extractingPdf, setExtractingPdf] = useState(false);
  const [pdfSource, setPdfSource] = useState<string | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});

  const nameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Crew Assignment state with tick options
  const [teamList, setTeamList] = useState<TeamMemberAvailability[]>([]);
  const [crewRoleOptions, setCrewRoleOptions] = useState(CREW_ROLES_OPTIONS);
  const [customCrewRoleInput, setCustomCrewRoleInput] = useState('');
  const [tickedCrewRoles, setTickedCrewRoles] = useState<Record<string, SelectedCrewItem>>({});
  const [showCrewSection, setShowCrewSection] = useState(false);
  const [customQuickService, setCustomQuickService] = useState('');

  // Manual add option for Quick-Tick Shoot Services
  const handleManualAddQuickService = () => {
    const val = customQuickService.trim();
    if (!val) return;
    if (!selectedRequirements.includes(val)) {
      setSelectedRequirements((prev) => [...prev, val]);
    }
    handleAddRequirement(val);
    setCustomQuickService('');
    toast.success(`Added & selected "${val}"`);
  };

  // Manual add option for Crew & Photographer Roles
  const handleManualAddCrewRole = () => {
    const val = customCrewRoleInput.trim();
    if (!val) return;

    // Check if role already exists in options
    const existing = crewRoleOptions.find(
      (c) => c.role.toLowerCase() === val.toLowerCase()
    );
    const roleId = existing ? existing.id : `custom_${Date.now()}`;

    if (!existing) {
      setCrewRoleOptions((prev) => [
        ...prev,
        {
          id: roleId,
          role: val,
          icon: Users,
          color: 'text-gray-700 bg-gray-50 border-gray-200',
        },
      ]);
    }

    // Automatically tick and select this role
    setTickedCrewRoles((prev) => ({
      ...prev,
      [roleId]: prev[roleId] || {
        role: val,
        name: '',
        userId: '',
        phone: '',
      },
    }));

    setCustomCrewRoleInput('');
    toast.success(`Added & ticked role "${val}"`);
  };

  // Fetch team roster & live conflict availability when modal opens or primary shoot date changes
  useEffect(() => {
    if (!open) return;
    const targetDate = dates[0]?.trim();
    const url = targetDate ? `/api/team?date=${encodeURIComponent(targetDate)}` : '/api/team';
    fetch(url)
      .then((res) => res.json())
      .then((json) => {
        if (json.data && Array.isArray(json.data)) {
          setTeamList(json.data);
        }
      })
      .catch(() => {});
  }, [open, dates[0]]);

  const handleToggleCrewRole = (roleKey: string, roleName: string) => {
    setTickedCrewRoles((prev) => {
      const next = { ...prev };
      if (next[roleKey]) {
        delete next[roleKey];
      } else {
        next[roleKey] = {
          role: roleName,
          name: '',
          userId: '',
          phone: '',
        };
      }
      return next;
    });
  };

  const handleSelectTeamMemberForRole = (roleKey: string, userId: string) => {
    const member = teamList.find((m) => m._id === userId);
    setTickedCrewRoles((prev) => {
      const current = prev[roleKey] || { role: roleKey, name: '' };
      return {
        ...prev,
        [roleKey]: {
          ...current,
          userId: userId || undefined,
          name: member ? member.name : current.name,
          phone: member?.phone || current.phone,
        },
      };
    });
  };

  const handleCustomCrewName = (roleKey: string, nameValue: string) => {
    setTickedCrewRoles((prev) => {
      const current = prev[roleKey] || { role: roleKey, name: '' };
      return {
        ...prev,
        [roleKey]: {
          ...current,
          userId: undefined,
          name: nameValue,
        },
      };
    });
  };

  // Availability conflict detector state
  const [existingShootsMap, setExistingShootsMap] = useState<Record<string, CalendarShootEvent[]>>({});

  const getConflictsForDate = (dateStr: string) => {
    if (!dateStr || !dateStr.trim()) return [];
    return existingShootsMap[dateStr.trim()] || [];
  };

  // Fetch statuses and saved requirements when modal opens
  useEffect(() => {
    if (open) {
      setErrors({});
      fetch('/api/statuses')
        .then((res) => res.json())
        .then((data) => {
          const list: Status[] = data.data || [];
          setStatuses(list);
          if (defaultStatusId) {
            setStatusId(defaultStatusId);
          } else {
            const defaultStatus = list.find((s) => s.isDefault) || list[0];
            if (defaultStatus && !statusId) setStatusId(defaultStatus._id);
          }
        })
        .catch(() => {});

      fetch('/api/requirements')
        .then((res) => res.json())
        .then((data) => {
          setSavedRequirements(data.data || []);
        })
        .catch(() => {});

      fetch('/api/calendar')
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.dateMap) {
            setExistingShootsMap(data.dateMap);
          }
        })
        .catch(() => {});
    }
  }, [open, defaultStatusId]);

  const handleAddDate = () => {
    setDates((prev) => {
      const lastFilled = [...prev].reverse().find(Boolean);
      if (lastFilled) {
        try {
          const [y, m, d] = lastFilled.split('-').map(Number);
          const nextDate = new Date(y, m - 1, d + 1);
          if (!isNaN(nextDate.getTime())) {
            const yyyy = nextDate.getFullYear();
            const mm = String(nextDate.getMonth() + 1).padStart(2, '0');
            const dd = String(nextDate.getDate()).padStart(2, '0');
            return [...prev, `${yyyy}-${mm}-${dd}`];
          }
        } catch {}
      }
      return [...prev, ''];
    });
  };

  const handleDateChange = (index: number, val: string) => {
    setDates((prev) => {
      const copy = [...prev];
      copy[index] = val;
      return copy;
    });
  };

  const handleRemoveDate = (index: number) => {
    setDates((prev) => {
      if (prev.length <= 1) return [''];
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleToggleRequirement = (reqName: string) => {
    setSelectedRequirements((prev) => {
      const next = prev.includes(reqName) ? prev.filter((r) => r !== reqName) : [...prev, reqName];
      if (next.length > 0) setErrors((errs) => ({ ...errs, requirements: undefined }));
      return next;
    });
  };

  const handleAddRequirement = async (nameToAdd?: string) => {
    const trimmed = (nameToAdd || reqSearch).trim();
    if (!trimmed) return;

    if (!selectedRequirements.includes(trimmed)) {
      setSelectedRequirements((prev) => [...prev, trimmed]);
      setErrors((errs) => ({ ...errs, requirements: undefined }));
    }
    setReqSearch('');

    const alreadySaved = savedRequirements.some(
      (r) => r.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (!alreadySaved) {
      try {
        const res = await fetch('/api/requirements', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: trimmed }),
        });
        const data = await res.json();
        if (res.ok && data.data) {
          setSavedRequirements((prev) => [...prev, data.data]);
        }
      } catch {}
    }
  };

  const handleRemoveRequirement = (reqName: string) => {
    setSelectedRequirements((prev) => prev.filter((r) => r !== reqName));
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      toast.error('Please upload a valid PDF file');
      return;
    }

    setExtractingPdf(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/pdf-extract', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to extract text from PDF');
      }

      const extracted = data.text;
      setPdfSource(file.name);
      setPackageDetails((prev) => (prev ? `${prev}\n\n${extracted}` : extracted));
      setActiveTab('package');
      toast.success(`Converted ${file.name} to package text`, {
        icon: <CheckCircle2 className="w-4 h-4 text-[#111827]" />,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error extracting PDF text';
      toast.error(msg);
    } finally {
      setExtractingPdf(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const validate = (): boolean => {
    const newErrors: FormErrors = {};
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName && !trimmedPhone) {
      newErrors.name = 'Please enter client name or phone';
      newErrors.phone = 'Please enter client name or phone';
    }

    const validDates = dates.map((d) => d.trim()).filter(Boolean);
    if (validDates.length === 0) {
      newErrors.date = 'Shoot date is required';
    }

    if (selectedRequirements.length === 0) {
      newErrors.requirements = 'Please select at least one shoot service';
    }

    setErrors(newErrors);
    if (newErrors.name && nameInputRef.current) nameInputRef.current.focus();
    else if (newErrors.phone && phoneInputRef.current) phoneInputRef.current.focus();
    else if (newErrors.date) {
      toast.error('Event/Shoot date is required');
    } else if (newErrors.requirements) {
      toast.error('Shoot service/requirement is required');
    }
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setErrors({});

    const validDates = dates.map((d) => d.trim()).filter(Boolean);
    const numericPrice = parseFloat(workPrice) || 0;
    const numericAdvance = parseFloat(advancePaid) || 0;

    let paymentStatus: 'unpaid' | 'advance-received' | 'partially-paid' | 'fully-paid' = 'unpaid';
    if (numericAdvance > 0 && numericPrice > 0 && numericAdvance >= numericPrice) {
      paymentStatus = 'fully-paid';
    } else if (numericAdvance > 0) {
      paymentStatus = 'advance-received';
    }

    const crewToSave = Object.values(tickedCrewRoles)
      .filter((c) => c.name && c.name.trim() !== '')
      .map((c) => ({
        role: c.role,
        name: c.name.trim(),
        userId: c.userId || undefined,
        phone: c.phone || undefined,
        payout: c.payout || undefined,
        assignedDate: validDates[0] || undefined,
      }));

    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim() || undefined,
          phone: phone.trim() || undefined,
          district: district.trim() || undefined,
          location: location.trim() || undefined,
          date: validDates[0] || undefined,
          dates: validDates,
          requirements: selectedRequirements,
          crew: crewToSave.length > 0 ? crewToSave : undefined,
          workPrice: numericPrice,
          advancePaid: numericAdvance,
          paymentStatus,
          packageDetails: packageDetails.trim() || undefined,
          noteContent: noteContent.trim() || undefined,
          statusId: statusId || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create client');

      toast.success('Client added successfully', {
        icon: <CheckCircle2 className="w-4 h-4 text-[#111827]" />,
      });

      // Reset form
      setName('');
      setPhone('');
      setDistrict('');
      setLocation('');
      setDates(['']);
      setSelectedRequirements([]);
      setTickedCrewRoles({});
      setCustomCrewRoleInput('');
      setCustomQuickService('');
      setReqSearch('');
      setNewCustomReq('');
      setShowReqDropdown(false);
      setWorkPrice('');
      setAdvancePaid('');
      setPackageDetails('');
      setNoteContent('');
      setPdfSource(null);
      setErrors({});

      onOpenChange(false);
      onSuccess?.();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('client-created', { detail: data.data }));
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Something went wrong';
      setErrors({ general: message });
    } finally {
      setSubmitting(false);
    }
  };

  const activeStatus = statuses.find((s) => s._id === statusId);

  const filteredSavedReqs = savedRequirements.filter((r) =>
    r.name.toLowerCase().includes(reqSearch.toLowerCase().trim())
  );
  const hasExactReqMatch = savedRequirements.some(
    (r) => r.name.toLowerCase() === reqSearch.toLowerCase().trim()
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!w-[calc(100%-1.5rem)] sm:!w-full !max-w-3xl lg:!max-w-4xl !max-h-[88dvh] !p-0 !flex !flex-col !overflow-hidden rounded-2xl shadow-2xl border border-gray-100 bg-white">
        <form onSubmit={handleSubmit} noValidate className="flex flex-col h-full max-h-[85dvh] min-h-0 flex-1 overflow-x-hidden">
          {/* Header */}
          <DialogHeader className="sticky top-0 z-20 bg-white/95 backdrop-blur-md px-4 sm:px-6 py-3.5 border-b border-gray-100 flex flex-row items-center justify-between shrink-0">
            <div className="min-w-0 pr-2">
              <DialogTitle className="text-base sm:text-lg font-bold text-gray-900 tracking-tight truncate">
                Add New Client
              </DialogTitle>
              <p className="text-xs text-gray-500 mt-0.5 truncate">
                Record inquiry details and client booking info
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activeStatus && (
                <span
                  className="text-xs px-2.5 py-0.5 rounded-full font-semibold border flex items-center gap-1.5"
                  style={{
                    backgroundColor: `${activeStatus.color}15`,
                    color: activeStatus.color,
                    borderColor: `${activeStatus.color}35`,
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: activeStatus.color }}
                  />
                  {activeStatus.name}
                </span>
              )}
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </DialogHeader>

          {/* Clean, Spacious Form Body (Strictly no horizontal scroll, perfectly bounded) */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 sm:p-6 space-y-4 modal-scroll">
            {errors.general && (
              <div className="p-3 bg-red-50 border border-red-100 rounded-xl flex items-start gap-2 text-xs text-red-600">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{errors.general}</span>
              </div>
            )}

            {/* Row 1: Name & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="clientName" className="text-xs font-semibold text-gray-700">
                  Client Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  ref={nameInputRef}
                  id="clientName"
                  placeholder="e.g. Rahul & Pooja"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
                  }}
                  className={`h-9.5 text-sm ${
                    errors.name ? 'border-red-400 focus-visible:ring-red-400' : ''
                  }`}
                  autoComplete="name"
                />
                {errors.name && <p className="text-[11px] text-red-500">{errors.name}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="clientPhone" className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-gray-400" />
                  <span>Phone / WhatsApp</span>
                </Label>
                <Input
                  ref={phoneInputRef}
                  id="clientPhone"
                  type="tel"
                  placeholder="e.g. 98765 43210"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (errors.phone) setErrors((p) => ({ ...p, phone: undefined }));
                  }}
                  className={`h-9.5 text-sm ${
                    errors.phone ? 'border-red-400 focus-visible:ring-red-400' : ''
                  }`}
                  autoComplete="tel"
                />
                {errors.phone && <p className="text-[11px] text-red-500">{errors.phone}</p>}
              </div>
            </div>

            {/* Row 2: Client Status & Shoot Location */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                  <Layers className="w-3 h-3 text-gray-400" />
                  <span>Client Status</span>
                </Label>
                <Select value={statusId} onValueChange={setStatusId}>
                  <SelectTrigger className="h-9.5 text-sm bg-white">
                    <SelectValue placeholder="Select status">
                      {activeStatus && (
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: activeStatus.color }}
                          />
                          <span className="font-medium text-gray-800">{activeStatus.name}</span>
                        </div>
                      )}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="z-[100] bg-white border border-gray-100 shadow-xl rounded-xl">
                    {statuses.map((s) => (
                      <SelectItem key={s._id} value={s._id} className="cursor-pointer">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: s.color }}
                          />
                          <span className="font-medium text-gray-800">{s.name}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="clientDistrict" className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#111827]" />
                  <span>District / Region</span>
                </Label>
                <select
                  id="clientDistrict"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full h-9.5 text-xs bg-white rounded-xl border border-gray-200 px-3 text-gray-800 focus:outline-hidden focus:border-[#111827] transition-colors"
                >
                  <option value="">Select District (Kerala & India)...</option>
                  <optgroup label="🌴 Kerala Districts">
                    {ALL_DISTRICT_OPTIONS.filter((d) => d.region === 'Kerala').map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="🇮🇳 Other States & Destinations">
                    {ALL_DISTRICT_OPTIONS.filter((d) => d.region !== 'Kerala').map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>

            {/* Manual Location / Specific Venue */}
            <div className="space-y-1.5">
              <Label htmlFor="clientLocation" className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-gray-400" />
                <span>Manual Location / Specific Venue</span>
              </Label>
              <Input
                id="clientLocation"
                placeholder="e.g. Grand Hyatt Bolgatty, Lulu Convention Centre, Kovalam Beach"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="h-9.5 text-sm"
              />
            </div>

            {/* Row 3: Event Date & Agreed Price */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Event Date(s) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-[#111827]" />
                    <span>Event Date</span>
                    <span className="text-red-500 font-bold">*</span>
                  </Label>
                  {dates.length <= 1 ? (
                    <button
                      type="button"
                      onClick={handleAddDate}
                      className="text-[11px] font-semibold text-[#111827] hover:underline"
                    >
                      + Multi-day shoot
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleAddDate}
                      className="text-[11px] font-semibold text-[#111827] hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add day</span>
                    </button>
                  )}
                </div>

                {dates.length === 1 ? (
                  <div className="space-y-1.5">
                    <div className="relative">
                      <Input
                        type="date"
                        required
                        value={dates[0]}
                        onChange={(e) => {
                          handleDateChange(0, e.target.value);
                          if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
                        }}
                        className={`h-9.5 text-xs sm:text-sm bg-white ${
                          errors.date
                            ? 'border-red-500 ring-1 ring-red-500'
                            : dates[0] && getConflictsForDate(dates[0]).length > 0
                            ? 'border-amber-400 focus-visible:ring-amber-400'
                            : ''
                        }`}
                      />
                      {dates[0] && formatFriendlyDate(dates[0]) && (
                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded pointer-events-none border border-emerald-200/60 hidden sm:inline">
                          {formatFriendlyDate(dates[0])}
                        </span>
                      )}
                    </div>
                    {errors.date && (
                      <p className="text-[11px] font-medium text-red-500">{errors.date}</p>
                    )}

                    {/* Real-time Availability Conflict Alert */}
                    {dates[0] && getConflictsForDate(dates[0]).length > 0 && (
                      <div className="p-2 rounded-xl bg-amber-50/90 border border-amber-200/90 text-amber-950 text-xs animate-in fade-in slide-in-from-top-1 shadow-2xs">
                        <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>
                            Availability Conflict: {getConflictsForDate(dates[0]).length} shoot{getConflictsForDate(dates[0]).length > 1 ? 's' : ''} already scheduled
                          </span>
                        </div>
                        <div className="mt-1 space-y-1">
                          {getConflictsForDate(dates[0]).map((c) => (
                            <div
                              key={c._id}
                              className="flex items-center justify-between text-[11px] bg-white/80 px-2 py-0.5 rounded-md border border-amber-200/60"
                            >
                              <span className="font-medium text-gray-900 truncate">
                                {c.name || 'Unnamed Client'}{c.location ? ` • ${c.location}` : ''}
                              </span>
                              {c.status && (
                                <span
                                  className="text-[10px] px-1.5 py-0.2 rounded font-semibold shrink-0"
                                  style={{
                                    backgroundColor: `${c.status.color}20`,
                                    color: c.status.color,
                                  }}
                                >
                                  {c.status.name}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {dates.map((d, index) => {
                      const friendly = formatFriendlyDate(d);
                      const dayConflicts = getConflictsForDate(d);
                      return (
                        <div key={index} className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-mono font-bold text-gray-400 w-11 shrink-0">
                              Day {index + 1}:
                            </span>
                            <Input
                              type="date"
                              value={d}
                              onChange={(e) => handleDateChange(index, e.target.value)}
                              className={`h-9 text-xs sm:text-sm flex-1 bg-white ${
                                d && dayConflicts.length > 0
                                  ? 'border-amber-400 focus-visible:ring-amber-400'
                                  : ''
                              }`}
                            />
                            {friendly && (
                              <span className="text-[11px] font-medium text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded shrink-0 hidden sm:inline">
                                {friendly}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveDate(index)}
                              className="p-1 text-gray-400 hover:text-red-500 rounded transition-colors"
                              title="Remove day"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {d && dayConflicts.length > 0 && (
                            <div className="ml-12 p-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                              <span className="font-semibold text-amber-800">
                                ⚠️ Overlap: {dayConflicts.length} shoot{dayConflicts.length > 1 ? 's' : ''} on this day ({dayConflicts.map((c) => c.name).join(', ')})
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Confirmed Work Price */}
              <div className="space-y-1.5">
                <Label htmlFor="clientWorkPrice" className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                  <IndianRupee className="w-3 h-3 text-gray-400" />
                  <span>Confirmed Price (₹)</span>
                </Label>
                <Input
                  id="clientWorkPrice"
                  type="number"
                  placeholder="e.g. 150000"
                  value={workPrice}
                  onChange={(e) => setWorkPrice(e.target.value)}
                  className="h-9.5 text-sm font-mono"
                />
              </div>
            </div>

            {/* Row 4: Advance Paid & Requirements Tag Input */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="clientAdvancePaid" className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                  <IndianRupee className="w-3 h-3 text-gray-400" />
                  <span>Advance Paid (₹)</span>
                </Label>
                <Input
                  id="clientAdvancePaid"
                  type="number"
                  placeholder="e.g. 25000"
                  value={advancePaid}
                  onChange={(e) => setAdvancePaid(e.target.value)}
                  className="h-9.5 text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5" ref={reqDropdownRef}>
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>Shoot Services / Requirements</span>
                    <span className="text-red-500 font-bold">*</span>
                  </Label>
                  {selectedRequirements.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedRequirements([])}
                      className="text-[11px] font-medium text-gray-400 hover:text-red-500 transition-colors"
                    >
                      Clear ({selectedRequirements.length})
                    </button>
                  )}
                </div>

                <div className="relative">
                  {/* Dropdown Trigger */}
                  <button
                    type="button"
                    onClick={() => setShowReqDropdown((prev) => !prev)}
                    className={`w-full h-9.5 px-3 rounded-xl border text-xs sm:text-sm bg-white flex items-center justify-between transition-colors shadow-2xs ${
                      errors.requirements
                        ? 'border-red-500 ring-1 ring-red-500'
                        : showReqDropdown
                        ? 'border-[#111827] ring-1 ring-[#111827]'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <Tag className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      {selectedRequirements.length === 0 ? (
                        <span className="text-gray-400">Select shoot services...</span>
                      ) : (
                        <span className="font-medium text-gray-800 truncate">
                          {selectedRequirements.length === 1
                            ? selectedRequirements[0]
                            : `${selectedRequirements.length} services selected`}
                        </span>
                      )}
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-gray-400 shrink-0 transition-transform duration-150 ${
                        showReqDropdown ? 'rotate-180 text-[#111827]' : ''
                      }`}
                    />
                  </button>
                  {errors.requirements && (
                    <p className="text-[11px] font-medium text-red-500 mt-1">{errors.requirements}</p>
                  )}

                  {/* Dropdown Menu */}
                  {showReqDropdown && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white rounded-xl border border-gray-100 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                      {/* Search & Custom Add Input */}
                      <div className="p-2 border-b border-gray-100 bg-gray-50/50">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <Input
                            placeholder="Search or type new..."
                            value={reqSearch}
                            onChange={(e) => setReqSearch(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                if (reqSearch.trim()) {
                                  handleAddRequirement(reqSearch.trim());
                                }
                              }
                            }}
                            className="h-8 pl-8 text-xs bg-white rounded-lg"
                            autoFocus
                          />
                        </div>
                      </div>

                      {/* Requirements List (Multi-Select) */}
                      <div className="max-h-48 overflow-y-auto p-1 space-y-0.5 modal-scroll">
                        {/* Option to create new if typed and no exact match */}
                        {reqSearch.trim() && !hasExactReqMatch && (
                          <button
                            type="button"
                            onClick={() => handleAddRequirement(reqSearch.trim())}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-[#111827] hover:bg-gray-100 rounded-lg transition-colors font-semibold text-left"
                          >
                            <Plus className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">Add & select &ldquo;{reqSearch.trim()}&rdquo;</span>
                          </button>
                        )}

                        {filteredSavedReqs.length === 0 && !reqSearch.trim() && (
                          <div className="py-3 text-center text-xs text-gray-400">
                            No saved requirements found
                          </div>
                        )}

                        {filteredSavedReqs.map((req) => {
                          const isSelected = selectedRequirements.includes(req.name);
                          return (
                            <button
                              key={req._id}
                              type="button"
                              onClick={() => handleToggleRequirement(req.name)}
                              className={`w-full flex items-center justify-between px-2.5 py-2 text-xs rounded-lg transition-colors text-left ${
                                isSelected
                                  ? 'bg-gray-100 text-gray-900 font-semibold'
                                  : 'text-gray-700 hover:bg-gray-50'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 truncate">
                                <div
                                  className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                                    isSelected
                                      ? 'bg-[#111827] border-[#111827] text-white'
                                      : 'border-gray-300 bg-white'
                                  }`}
                                >
                                  {isSelected && <Check className="w-3 h-3 stroke-[2.5]" />}
                                </div>
                                <span className="truncate">{req.name}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Add New Requirement Option Section */}
                      <div className="p-2 border-t border-gray-100 bg-gray-50/80">
                        <div className="flex items-center gap-1.5">
                          <Input
                            placeholder="Add new requirement option..."
                            value={newCustomReq}
                            onChange={(e) => setNewCustomReq(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                if (newCustomReq.trim()) {
                                  handleAddRequirement(newCustomReq.trim());
                                  setNewCustomReq('');
                                }
                              }
                            }}
                            className="h-8 text-xs bg-white rounded-lg flex-1"
                          />
                          <Button
                            type="button"
                            size="sm"
                            disabled={!newCustomReq.trim()}
                            onClick={() => {
                              if (newCustomReq.trim()) {
                                handleAddRequirement(newCustomReq.trim());
                                setNewCustomReq('');
                              }
                            }}
                            className="h-8 px-2.5 text-xs bg-[var(--primary)] hover:opacity-90 text-white shrink-0 font-medium disabled:opacity-50"
                          >
                            <Plus className="w-3.5 h-3.5 mr-0.5" />
                            Add
                          </Button>
                        </div>
                      </div>

                      {/* Dropdown Footer */}
                      <div className="px-3 py-1.5 bg-white border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
                        <span>{selectedRequirements.length} selected</span>
                        <button
                          type="button"
                          onClick={() => setShowReqDropdown(false)}
                          className="font-semibold text-[#111827] hover:underline"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Selected Requirements Pills */}
            {selectedRequirements.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {selectedRequirements.map((req) => (
                  <span
                    key={req}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium bg-gray-100 text-gray-900 border border-gray-200 animate-in fade-in"
                  >
                    <Check className="w-3 h-3 text-[#111827]" />
                    <span>{req}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveRequirement(req)}
                      className="text-gray-400 hover:text-red-500 rounded p-0.5 ml-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* 1. Quick-Tick Shoot Deliverables */}
            <div className="space-y-1.5 pt-1">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block">
                Quick-Tick Shoot Services:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_REQUIREMENTS.map((req) => {
                  const isChecked = selectedRequirements.includes(req);
                  return (
                    <button
                      key={req}
                      type="button"
                      onClick={() => handleToggleRequirement(req)}
                      className={`text-xs px-2.5 py-1 rounded-xl border flex items-center gap-1.5 transition-all cursor-pointer ${
                        isChecked
                          ? 'bg-[#111827] text-white border-[#111827] font-semibold shadow-2xs'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100 font-medium'
                      }`}
                    >
                      <span
                        className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[10px] ${
                          isChecked ? 'bg-white text-[#111827] border-white font-bold' : 'border-gray-400 bg-white'
                        }`}
                      >
                        {isChecked && '✓'}
                      </span>
                      <span>{req}</span>
                    </button>
                  );
                })}
              </div>

              {/* Manual Add Option for Quick-Tick Shoot Services */}
              <div className="flex items-center gap-2 pt-1">
                <div className="relative flex-1">
                  <Input
                    placeholder="Type custom service to add & tick (e.g. 4K Drone Teaser)..."
                    value={customQuickService}
                    onChange={(e) => setCustomQuickService(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleManualAddQuickService();
                      }
                    }}
                    className="h-8.5 text-xs bg-white rounded-xl border-gray-200 pr-16"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={!customQuickService.trim()}
                    onClick={handleManualAddQuickService}
                    className="absolute right-1 top-1 h-6.5 px-2.5 text-[11px] font-bold bg-[var(--primary)] hover:opacity-90 text-white rounded-lg cursor-pointer disabled:opacity-40"
                  >
                    + Add
                  </Button>
                </div>
              </div>
            </div>

            {/* 2. Production Crew & Team Assignment with Tick Options & Live Date Conflict Alerts */}
            <div className="pt-3 border-t border-gray-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-gray-800 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#111827]" />
                  <span>Assign Crew & Photographers</span>
                  <span className="text-[11px] font-normal text-gray-400">(Tick required roles)</span>
                </Label>
                <span className="text-[11px] font-medium text-gray-800 bg-gray-100 px-2 py-0.5 rounded-full border border-gray-200">
                  {Object.keys(tickedCrewRoles).length} ticked
                </span>
              </div>

              {/* Tick options grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {crewRoleOptions.map((item) => {
                  const isTicked = !!tickedCrewRoles[item.id];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleToggleCrewRole(item.id, item.role)}
                      className={`flex items-center gap-2 p-2 rounded-xl border text-xs text-left transition-all cursor-pointer ${
                        isTicked
                          ? 'border-[#111827] bg-gray-100 text-gray-950 font-bold shadow-2xs'
                          : 'border-gray-200 bg-gray-50/50 hover:bg-gray-100 text-gray-700'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                          isTicked
                            ? 'bg-[#111827] border-[#111827] text-white'
                            : 'bg-white border-gray-300'
                        }`}
                      >
                        {isTicked && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                      <div className="truncate flex-1">
                        <div className="truncate text-[11px]">{item.role}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Manual add custom crew role option */}
              <div className="flex items-center gap-1.5 pt-1">
                <div className="relative flex-1">
                  <Input
                    placeholder="Type custom crew role & press Add (e.g. Gimbal Operator, Sound Tech)..."
                    value={customCrewRoleInput}
                    onChange={(e) => setCustomCrewRoleInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleManualAddCrewRole();
                      }
                    }}
                    className="h-8.5 text-xs bg-white rounded-xl border-gray-200 pr-16"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={!customCrewRoleInput.trim()}
                    onClick={handleManualAddCrewRole}
                    className="absolute right-1 top-1 h-6.5 px-2.5 text-[11px] font-bold bg-[var(--primary)] hover:opacity-90 text-white rounded-lg cursor-pointer disabled:opacity-40"
                  >
                    + Add
                  </Button>
                </div>
              </div>

              {/* For each ticked role, inline team member picker with live availability */}
              {Object.keys(tickedCrewRoles).length > 0 && (
                <div className="space-y-2 p-3 bg-gray-50/80 rounded-xl border border-gray-200/70">
                  <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                    Select Crew Members for Ticked Roles:
                  </p>
                  <div className="space-y-2">
                    {crewRoleOptions.filter((c) => !!tickedCrewRoles[c.id]).map((item) => {
                      const crewData = tickedCrewRoles[item.id];
                      const selectedMember = teamList.find((m) => m._id === crewData.userId);
                      const hasConflict = selectedMember?.isCommitted;

                      return (
                        <div
                          key={item.id}
                          className="bg-white p-2.5 rounded-xl border border-gray-200 shadow-2xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-[#111827]" />
                              {item.role}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleCrewRole(item.id, item.role)}
                              className="text-[10px] text-gray-400 hover:text-red-500 font-medium"
                            >
                              Untick
                            </button>
                          </div>

                          {item.id === 'lead_photo' ? (
                            /* Lead Photographer: Name only, no dropdown */
                            <div className="space-y-1.5">
                              <Input
                                placeholder="Lead Photographer Name (e.g. Arun Kumar)..."
                                value={crewData.name}
                                onChange={(e) => handleCustomCrewName(item.id, e.target.value)}
                                className="h-8.5 text-xs bg-white rounded-lg font-medium border-gray-200 focus-visible:ring-[#111827]"
                                autoFocus
                              />
                              {(() => {
                                const typed = crewData.name.trim().toLowerCase();
                                if (!typed) return null;
                                const conflictMember = teamList.find(
                                  (m) => m.name.trim().toLowerCase() === typed && m.isCommitted
                                );
                                if (conflictMember) {
                                  return (
                                    <div className="p-1.5 rounded-lg bg-red-50 border border-red-200 text-red-900 text-[11px] flex items-center gap-1.5">
                                      <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                                      <span>
                                        <strong>{conflictMember.name}</strong> is already committed to{' '}
                                        <strong>{conflictMember.conflictDetails?.clientName}</strong> on this date ({conflictMember.conflictDetails?.location})
                                      </span>
                                    </div>
                                  );
                                }
                                return null;
                              })()}
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {/* Team Member Select */}
                              <select
                                value={crewData.userId || ''}
                                onChange={(e) => {
                                  if (e.target.value === '__custom__') {
                                    handleCustomCrewName(item.id, '');
                                  } else {
                                    handleSelectTeamMemberForRole(item.id, e.target.value);
                                  }
                                }}
                                className="w-full h-8 text-xs bg-white rounded-lg border border-gray-200 px-2 text-gray-800 focus:outline-hidden focus:border-[#111827]"
                              >
                                <option value="">Select team member...</option>
                                {teamList.map((m) => (
                                  <option key={m._id} value={m._id}>
                                    {m.isCommitted ? '🔴 ' : '🟢 '}
                                    {m.name} ({m.role}) {m.isCommitted ? `[Booked: ${m.conflictDetails?.clientName}]` : '[Available]'}
                                  </option>
                                ))}
                                <option value="__custom__">✏️ Custom / Freelancer Name...</option>
                              </select>

                              {/* Freelancer Name Input (if not selected from team list or if custom) */}
                              {(!crewData.userId || crewData.userId === '__custom__') && (
                                <Input
                                  placeholder="Enter freelance/crew name..."
                                  value={crewData.name}
                                  onChange={(e) => handleCustomCrewName(item.id, e.target.value)}
                                  className="h-8 text-xs bg-white rounded-lg"
                                />
                              )}
                            </div>
                          )}

                          {/* Live conflict warning alert */}
                          {hasConflict && selectedMember && (
                            <div className="p-1.5 rounded-lg bg-red-50 border border-red-200 text-red-900 text-[11px] flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                              <span>
                                <strong>{selectedMember.name}</strong> is already committed to{' '}
                                <strong>{selectedMember.conflictDetails?.clientName}</strong> on this date ({selectedMember.conflictDetails?.location})
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Separate Field 1: Discussion Notes */}
            <div className="pt-3 border-t border-gray-100 space-y-1.5">
              <Label htmlFor="clientNotes" className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-gray-500" />
                <span>Notes & Discussion Points</span>
              </Label>
              <Textarea
                id="clientNotes"
                placeholder="Discussion points, client preferences, special requests..."
                rows={2}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                className="text-xs sm:text-sm font-sans bg-white resize-none"
              />
            </div>

            {/* Separate Field 2: Package Scope & Inclusions (with PDF Upload) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="clientPackageDetails" className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-blue-600" />
                  <span>Package Scope & Deliverables</span>
                </Label>

                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf"
                    onChange={handlePdfUpload}
                    className="hidden"
                    id="packagePdfInput"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={extractingPdf}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-7 text-xs font-medium text-blue-700 bg-blue-50/60 border-blue-200 hover:bg-blue-100 flex items-center gap-1"
                  >
                    {extractingPdf ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
                        <span>Extracting…</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3 h-3 text-blue-600" />
                        <span>Upload Package PDF</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {pdfSource && (
                <div className="flex items-center justify-between px-2.5 py-1 rounded bg-blue-50 text-blue-800 text-[11px] border border-blue-200">
                  <span>Converted from: <strong>{pdfSource}</strong></span>
                  <button
                    type="button"
                    onClick={() => setPdfSource(null)}
                    className="text-blue-500 hover:text-blue-800 p-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              <Textarea
                id="clientPackageDetails"
                placeholder="Deliverables, number of photographers, album size, teaser timeline (or upload PDF above)..."
                rows={2}
                value={packageDetails}
                onChange={(e) => setPackageDetails(e.target.value)}
                className="text-xs sm:text-sm font-sans bg-white border-blue-200 resize-none"
              />
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="sticky bottom-0 z-20 bg-white/95 backdrop-blur-md px-4 sm:px-6 py-3 border-t border-gray-100 flex items-center justify-end gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
              className="h-9 px-4 text-xs font-medium"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={submitting}
              className="h-9 bg-[var(--primary)] hover:opacity-90 text-white font-semibold px-5 text-xs shadow-xs rounded-xl transition-all cursor-pointer"
            >
              {submitting ? 'Adding Lead…' : 'Add Lead'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
