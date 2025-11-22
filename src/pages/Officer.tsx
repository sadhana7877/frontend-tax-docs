import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { LogOut, Upload, FileText, Clock, ClipboardList, CheckCircle2, ChevronDown, Search } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import api from '@/lib/api';

interface Document {
  id: number;
  file_name: string;
  file_url?: string;
  file_size?: number;
  uploaded_at?: string;
  mime_type?: string;
}

interface CaseWorkflow {
  workflow_id?: number;
  case_id?: number;
  unit_id?: number;
  status?: string;
  officer_id?: number;
  supervisor1_id?: number | null;
  supervisor2_id?: number | null;
  case_name?: string;
  case_number?: string;
  pan_number?: string;
  assessment_year?: string;
  created_at?: string;
  officer_notes?: string;
  created_by?: string;
  documents?: Document[];
}

interface User {
  id?: number;
  user_id?: number;
  name?: string;
  role?: string;
  unit_id?: number;
  username?: string;
}

const BASE_FILE_SERVER = 'http://127.0.0.1:8000';

const Officer = () => {
  const [user, setUser] = useState<User | null>(null);
  const [myAssignedAudits, setMyAssignedAudits] = useState<CaseWorkflow[]>([]);
  const [allAudits, setAllAudits] = useState<CaseWorkflow[]>([]);

  // form / UI state
  const [caseName, setCaseName] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [assessmentYear, setAssessmentYear] = useState('');
  const [caseNo, setCaseNo] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [reviewingCase, setReviewingCase] = useState<CaseWorkflow | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // new: supervisors1 list + selected s1 id
  const [supervisors1List, setSupervisors1List] = useState<any[]>([]);
  const [selectedS1, setSelectedS1] = useState<string>('');

  const [isAllAuditsOpen, setIsAllAuditsOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const navigate = useNavigate();
  const { toast } = useToast();

  // Helper: assessment years
  const generateAssessmentYears = useCallback(() => {
    const currentYear = new Date().getFullYear();
    const years: string[] = [];
    for (let i = 0; i < 10; i++) {
      const start = currentYear - i;
      const end = (start + 1).toString().slice(-2);
      years.push(`${start}-${end}`);
    }
    return years;
  }, []);

  // read user from localStorage
  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    if (!storedToken || !storedUser) {
      navigate('/');
      return;
    }
    try {
      const parsed = JSON.parse(storedUser);
      setUser(parsed);
    } catch (err) {
      navigate('/');
    }
  }, [navigate]);

  // helper to get numeric user id (supports user.id or user.user_id)
  const getUserId = useCallback(() => {
    if (!user) return null;
    if (typeof user.user_id === 'number') return user.user_id;
    if (typeof user.id === 'number') return user.id;
    return null;
  }, [user]);

  // load supervisors1 list for the assign dropdown
  const loadSupervisors1List = useCallback(async () => {
    try {
      const res = await api.get('/api/workflow/supervisors', { params: { role: 'supervisor 1' } });
      setSupervisors1List(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.warn('Could not load supervisor1 list', err);
      setSupervisors1List([]);
    }
  }, []);

  // Load cases for user (use user id numeric tolerant)
  const loadAllCases = useCallback(
    async (signal?: AbortSignal) => {
      const uid = getUserId();
      if (!uid) {
        setAllAudits([]);
        setMyAssignedAudits([]);
        return;
      }

      try {
        // endpoint expects user id
        const res = await api.get(`/cases/user/${uid}`, { signal });
        const casesRaw = Array.isArray(res.data) ? res.data : [];

        const normalizedPromises = casesRaw.map(async (item: any) => {
          const caseNumber: string | undefined = item.case_number || item.case_no;
          let documents: Document[] = Array.isArray(item.documents) ? item.documents : [];

          if (caseNumber && documents.length === 0) {
            try {
              const docRes = await api.get(`${BASE_FILE_SERVER}/cases/${caseNumber}/documents/`);
              documents = Array.isArray(docRes.data?.documents) ? docRes.data.documents : docRes.data?.documents || [];
            } catch (err) {
              console.warn(`Could not fetch documents for ${caseNumber}`, err);
            }
          }

          return {
            workflow_id: item.workflow_id ?? item.id,
            case_id: item.case_id ?? item.id,
            unit_id: item.unit_id,
            status: (item.status || '').toString(),
            officer_id: item.officer_id,
            supervisor1_id: item.supervisor1_id ?? null,
            supervisor2_id: item.supervisor2_id ?? null,
            case_name: item.case_name,
            case_number: caseNumber,
            pan_number: item.pan_number ?? item.pan,
            assessment_year: item.assessment_year,
            created_at: item.created_at,
            officer_notes: item.officer_notes,
            created_by: item.created_by,
            documents: documents as Document[]
          } as CaseWorkflow;
        });

        const normalized = await Promise.all(normalizedPromises);
        setAllAudits(normalized);

        // currently myAssignedAudits is same as allAudits (you can refine to only assigned to current officer)
        setMyAssignedAudits(normalized.filter(c => {
          // Keep existing behavior: show same list; you can change to filter by officer_id if needed
          return true;
        }));

        // ensure supervisor list loaded
        await loadSupervisors1List();

      } catch (err) {
        console.error('Failed to load cases', err);
        setAllAudits([]);
        setMyAssignedAudits([]);
      }
    },
    [getUserId, loadSupervisors1List]
  );

  // load when user available
  useEffect(() => {
    const controller = new AbortController();
    if (getUserId()) loadAllCases(controller.signal);
    return () => controller.abort();
  }, [getUserId, loadAllCases]);

  // Dashboard stats
  const dashboardStats = useMemo(() => {
    const officerAssigned = myAssignedAudits.length;
    const officerPending = myAssignedAudits.filter(a => (a.status || '').toUpperCase() === 'DRAFT').length;
    const s1Assigned = allAudits.filter(a => (a.status || '').toUpperCase() === 'S1_REVIEW').length;
    const s2Assigned = allAudits.filter(a => (a.status || '').toUpperCase() === 'S2_REVIEW').length;
    const completed = allAudits.filter(a => ((a.status || '').toUpperCase() === 'COMPLETED')).length;

    return {
      officer: { assigned: officerAssigned, pending: officerPending },
      supervisor1: { assigned: s1Assigned, completed },
      supervisor2: { assigned: s2Assigned, completed }
    };
  }, [myAssignedAudits, allAudits]);

  // Filtered audits for All Audits table
  const filteredAudits = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    return allAudits.filter(a => {
      if (statusFilter && statusFilter !== 'all') {
        if (((a.status || '') !== statusFilter) && ((a.status || '').toUpperCase() !== statusFilter.toUpperCase())) {
          return false;
        }
      }
      if (!q) return true;
      return (
        (a.case_name || '').toLowerCase().includes(q) ||
        (a.pan_number || '').toLowerCase().includes(q) ||
        (a.case_number || '').toLowerCase().includes(q)
      );
    });
  }, [allAudits, searchQuery, statusFilter]);

  // File input handling
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) {
      setFiles([]);
      return;
    }
    const MAX_SIZE = 3 * 1024 * 1024;
    const allowedTypes = ['application/pdf'];
    const oversized = selectedFiles.filter(f => f.size > MAX_SIZE);
    const invalid = selectedFiles.filter(f => !allowedTypes.includes(f.type));
    if (oversized.length > 0) {
      toast({ title: 'File too large', description: 'Files exceed 3MB limit', variant: 'destructive' });
      return;
    }
    if (invalid.length > 0) {
      toast({ title: 'Invalid file type', description: 'Only PDF files allowed', variant: 'destructive' });
      return;
    }
    setFiles(selectedFiles);
  };

  // Create case + upload
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseName.trim() || !panNumber.trim() || !assessmentYear || !caseNo.trim() || !user) {
      toast({ title: 'Error', description: 'Please fill all required fields', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('case_name', caseName.trim());
      formData.append('pan_number', panNumber.trim().toUpperCase());
      formData.append('assessment_year', assessmentYear);
      formData.append('case_number', caseNo.trim());
      formData.append('created_by', user.username || '');
      formData.append('unit_id', String(user.unit_id || ''));
      files.forEach(f => formData.append('documents', f));

      await api.post('/cases', formData, { headers: { 'Content-Type': 'multipart/form-data' } });

      toast({ title: 'Success', description: 'Case created successfully' });
      setCaseName(''); setPanNumber(''); setAssessmentYear(''); setCaseNo(''); setFiles([]);
      await loadAllCases();
    } catch (err) {
      console.error('create case failed', err);
      toast({ title: 'Error', description: 'Failed to create case', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  // Review case (open review panel)
  const handleReviewCase = (c: CaseWorkflow) => {
    setReviewingCase(c);
    setReviewNotes(c.officer_notes || '');
    // pre-select supervisor1 if case already has supervisor1_id
    if (c.supervisor1_id) setSelectedS1(String(c.supervisor1_id));
  };

  // Assign to Supervisor 1 - FIXED: Ensure officer notes are properly saved
  const handleAssignToS1 = async () => {
    if (!reviewingCase || !reviewNotes.trim()) {
      toast({ title: 'Error', description: 'Please add review notes', variant: 'destructive' });
      return;
    }

    if (!reviewingCase.case_id) {
      toast({ title: 'Error', description: 'Missing case_id. Cannot assign.', variant: 'destructive' });
      return;
    }

    const s1id = Number(selectedS1 || reviewingCase.supervisor1_id || 0);
    if (!s1id || isNaN(s1id)) {
      toast({ title: 'Error', description: 'Please select Supervisor 1 to assign', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      // FIRST: Update officer notes using the update-officer-notes endpoint
      try {
        await api.post(`/api/workflow/cases/${reviewingCase.case_id}/update-officer-notes`, {
          officer_notes: reviewNotes.trim()
        });
        console.log('Officer notes updated successfully');
      } catch (notesErr) {
        console.warn('Could not update officer notes via dedicated endpoint, trying assign endpoint...');
        // If dedicated endpoint fails, we'll rely on the assign endpoint to include notes
      }

      // SECOND: Assign to Supervisor 1 with officer notes included
      const assignPayload = {
        supervisor1_id: s1id,
        officer_notes: reviewNotes.trim() // Ensure notes are included in assign call too
      };

      await api.post(`/api/workflow/cases/${reviewingCase.case_id}/assign-s1`, assignPayload);

      toast({ title: 'Success', description: 'Case assigned to Supervisor 1 with notes saved' });
      setReviewingCase(null);
      setReviewNotes('');
      setSelectedS1('');
      await loadAllCases(); // Refresh to show updated status
    } catch (err: any) {
      console.error('Assignment failed', err);
      if (err?.response?.status === 401) {
        toast({ title: 'Permission Denied', description: 'You do not have permission to assign cases to supervisors.', variant: 'destructive' });
      } else if (err?.response?.status === 404) {
        toast({ title: 'Endpoint Not Found', description: 'Assignment service unavailable. Please contact administrator.', variant: 'destructive' });
      } else {
        toast({ title: 'Assignment Failed', description: 'Could not assign case. Please try again.', variant: 'destructive' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  // File actions: open view and download
  const openFileInNewTab = useCallback((docId: number, caseNumber: string) => {
    if (!docId || !caseNumber) {
      toast({ title: 'Error', description: 'Invalid document or case number', variant: 'destructive' });
      return;
    }
    const viewUrl = `${BASE_FILE_SERVER}/cases/${encodeURIComponent(caseNumber)}/documents/${docId}/view`;
    window.open(viewUrl, '_blank', 'noopener,noreferrer');
  }, [toast]);

  const downloadFile = useCallback(async (docId: number, fileName: string, caseNumber: string) => {
    if (!docId || !caseNumber) {
      toast({ title: 'Error', description: 'Invalid document or case number', variant: 'destructive' });
      return;
    }
    const downloadUrl = `${BASE_FILE_SERVER}/cases/${encodeURIComponent(caseNumber)}/documents/${docId}/download`;
    try {
      const response = await api.get(downloadUrl, { responseType: 'blob' });
      const blob = new Blob([response.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;

      const contentDisposition = response.headers?.['content-disposition'] || response.headers?.['Content-Disposition'];
      if (contentDisposition) {
        const match = /filename\*?=(?:UTF-8'')?["']?([^;"']+)/i.exec(contentDisposition);
        if (match && match[1]) {
          link.download = decodeURIComponent(match[1]);
        } else {
          link.download = fileName || 'download.pdf';
        }
      } else {
        link.download = fileName || 'download.pdf';
      }

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast({ title: 'Download started', description: `${link.download}` });
    } catch (err) {
      console.error('Download failed', err);
      toast({ title: 'Download Failed', description: 'Could not download file', variant: 'destructive' });
    }
  }, [toast]);

  // Logout
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/');
  };

  // UI helpers for badges
  const getStatusBadge = (status?: string) => {
    if (!status) return <Badge variant="secondary">-</Badge>;
    const lower = status.toLowerCase();
    const pillClass =
      lower.includes('draft') ? 'bg-slate-100 text-slate-800' :
      lower.includes('s1') ? 'bg-amber-100 text-amber-800' :
      lower.includes('s2') ? 'bg-rose-100 text-rose-800' :
      lower.includes('completed') ? 'bg-emerald-100 text-emerald-800' :
      'bg-slate-100 text-slate-800';
    return <span className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${pillClass}`}>{status}</span>;
  };

  const getPendingWith = (audit: CaseWorkflow) => {
    const status = (audit.status || '').toLowerCase();
    if (!status) return <span className="text-muted-foreground">-</span>;
    if (status.includes('draft')) return <span className="inline-flex items-center px-3 py-1 rounded-xl bg-orange-50 text-orange-700 text-sm font-medium">Pending with Officer</span>;
    if (status.includes('s1')) return <span className="inline-flex items-center px-3 py-1 rounded-xl bg-amber-50 text-amber-700 text-sm font-medium">Pending with Supervisor 1</span>;
    if (status.includes('s2')) return <span className="inline-flex items-center px-3 py-1 rounded-xl bg-rose-50 text-rose-700 text-sm font-medium">Pending with Supervisor 2</span>;
    if (status.includes('completed')) return <span className="inline-flex items-center px-3 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-sm font-medium">Completed</span>;
    return <span className="inline-flex items-center px-3 py-1 rounded-xl bg-sky-50 text-sky-700 text-sm font-medium">Pending with {audit.status}</span>;
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Clock className="mx-auto h-12 w-12 mb-4 opacity-50 text-slate-500" />
        <p className="text-slate-700">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f8fb]">
      <header className="w-full bg-[#0f355f] text-white shadow-md">
        <div className="container mx-auto px-6 py-5 flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Officer Dashboard - Unit {user.unit_id}</h1>
            <p className="text-sm opacity-90 mt-1">Welcome, {user.name || user.username} - Unit {user.unit_id}</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="secondary" onClick={handleLogout} className="bg-transparent border border-white/30 text-white hover:bg-white/10 shadow-none rounded-md py-2 px-4 flex items-center gap-2">
              <LogOut className="h-4 w-4" /> Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8 space-y-8">
        {/* Dashboard summary */}
        <div className="rounded-2xl bg-white/70 backdrop-blur-md border border-slate-200/60 p-6 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-2xl font-bold mb-1">Unit {user.unit_id} Dashboard Summary</h2>
              <p className="text-sm text-slate-600">Overview of all roles in your unit</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
            <div className="p-4 bg-white rounded-xl border border-slate-100 shadow-sm">
              <h3 className="font-semibold text-lg mb-2">Officer</h3>
              <div className="space-y-2 text-sm text-slate-700">
                <p>Reviewed Audits: <span className="font-bold text-slate-900 ml-2">{dashboardStats.officer.assigned}</span></p>
                <p>New Audits: <span className="font-bold text-orange-600 ml-2">{dashboardStats.officer.pending}</span></p>
              </div>
            </div>

            <div className="p-4 bg-white rounded-xl border border-slate-100 shadow-sm">
              <h3 className="font-semibold text-lg mb-2">Supervisor 1</h3>
              <div className="space-y-2 text-sm text-slate-700">
                <p>Reviewed Audits: <span className="font-bold text-slate-900 ml-2">{dashboardStats.supervisor1.assigned}</span></p>
                <p>Completed: <span className="font-bold text-green-600 ml-2">{dashboardStats.supervisor1.completed}</span></p>
              </div>
            </div>

            <div className="p-4 bg-white rounded-xl border border-slate-100 shadow-sm">
              <h3 className="font-semibold text-lg mb-2">Supervisor 2</h3>
              <div className="space-y-2 text-sm text-slate-700">
                <p>Reviewed Audits: <span className="font-bold text-slate-900 ml-2">{dashboardStats.supervisor2.assigned}</span></p>
                <p>Completed: <span className="font-bold text-green-600 ml-2">{dashboardStats.supervisor2.completed}</span></p>
              </div>
            </div>
          </div>
        </div>

        {/* Create New Case */}
        <Card className="rounded-2xl border-slate-200 shadow-sm">
          <CardHeader>
            <div className="flex items-center gap-3">
              <Upload className="h-5 w-5 text-slate-700" />
              <CardTitle className="text-lg font-semibold">Create New Case</CardTitle>
            </div>
            <CardDescription>Create a new audit case and upload documents</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="case-name">Case Name *</Label>
                  <Input id="case-name" placeholder="Enter case name" value={caseName} onChange={(e) => setCaseName(e.target.value)} required disabled={submitting} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pan-number">PAN Number *</Label>
                  <Input id="pan-number" placeholder="Enter PAN number" value={panNumber} onChange={(e) => setPanNumber(e.target.value)} required disabled={submitting} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="assessment-year">Assessment Year *</Label>
                  <Select value={assessmentYear} onValueChange={setAssessmentYear} required disabled={submitting}>
                    <SelectTrigger><SelectValue placeholder="Select assessment year" /></SelectTrigger>
                    <SelectContent>{generateAssessmentYears().map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="case-no">Case No *</Label>
                  <Input id="case-no" placeholder="Ex: LIR-39548934/df45rfef" value={caseNo} onChange={(e) => setCaseNo(e.target.value)} required disabled={submitting} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="file-upload">Audit Documents (Multiple PDFs allowed)</Label>
                <Input id="file-upload" type="file" onChange={handleFileChange} accept=".pdf" multiple disabled={submitting} />
                {files.length > 0 && <p className="text-sm text-slate-500">{files.length} file(s) selected</p>}
              </div>

              <div>
                <Button type="submit" className="bg-orange-600 hover:bg-orange-700 text-white rounded-md shadow-md" disabled={submitting}>
                  <Upload className="mr-2 h-4 w-4" /> {submitting ? 'Creating Case...' : 'Create Case'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* My Assigned Audits */}
        <Card className="rounded-2xl border-slate-200 shadow-sm">
          <CardHeader>
            <div className="flex items-center gap-3">
              <ClipboardList className="h-5 w-5 text-slate-700" />
              <CardTitle className="text-lg font-semibold">My Assigned Audits</CardTitle>
            </div>
            <CardDescription>Audits assigned to you for review</CardDescription>
          </CardHeader>
          <CardContent>
            {myAssignedAudits.length > 0 ? (
              <Table className="shadow-none">
                <TableHeader>
                  <TableRow>
                    <TableHead>Case Name</TableHead>
                    <TableHead>PAN Number</TableHead>
                    <TableHead>Case No</TableHead>
                    <TableHead>Assessment Year</TableHead>
                    <TableHead>Created At</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {myAssignedAudits.map((a, idx) => (
                    <TableRow key={a.workflow_id ?? a.case_id ?? idx} className={idx % 2 === 0 ? 'bg-slate-50' : ''}>
                      <TableCell className="font-medium text-slate-900">{a.case_name ?? 'Unnamed Case'}</TableCell>
                      <TableCell className="font-mono text-sm text-slate-700">{a.pan_number ?? 'N/A'}</TableCell>
                      <TableCell className="font-mono text-sm text-slate-700">{a.case_number ?? 'N/A'}</TableCell>
                      <TableCell className="text-slate-700">{a.assessment_year ?? 'N/A'}</TableCell>
                      <TableCell className="text-slate-700">{a.created_at ? new Date(a.created_at).toLocaleDateString() : 'N/A'}</TableCell>
                      <TableCell>{getStatusBadge(a.status)}</TableCell>
                      <TableCell>
                        <Button size="sm" onClick={() => handleReviewCase(a)} variant="outline" className={`${(a.status || '').toUpperCase() === 'DRAFT' ? 'bg-orange-600 text-white border-orange-600 hover:bg-orange-700' : 'bg-white border-slate-200 text-slate-800'}`} disabled={submitting}>
                          {((a.status || '').toUpperCase() === 'DRAFT') ? 'Review & Assign' : 'View Details'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-8 text-slate-500">
                <ClipboardList className="mx-auto h-12 w-12 mb-4 opacity-60 text-slate-400" />
                <p className="text-lg">No audits currently assigned to you</p>
                <p className="text-sm mt-2">Create a new case above to get started</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Case Review (documents + notes + supervisor select) */}
        {reviewingCase && (
          <Card className="rounded-2xl border-slate-300 shadow-sm">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-slate-100 p-2">
                  <CheckCircle2 className="h-5 w-5 text-slate-700" />
                </div>
                <CardTitle className="text-xl font-semibold">Review Case: {reviewingCase.case_name}</CardTitle>
              </div>
              <CardDescription>Add your review notes and assign to Supervisor 1</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="mb-2"><span className="font-semibold">PAN:</span> {reviewingCase.pan_number ?? 'N/A'}</div>
                  <div className="mb-2"><span className="font-semibold">Assessment Year:</span> {reviewingCase.assessment_year ?? 'N/A'}</div>
                </div>
                <div>
                  <div className="mb-2"><span className="font-semibold">Case No:</span> {reviewingCase.case_number ?? 'N/A'}</div>
                  <div className="mb-2"><span className="font-semibold">Created:</span> {reviewingCase.created_at ? new Date(reviewingCase.created_at).toLocaleDateString() : 'N/A'}</div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Attached Documents ({(reviewingCase.documents || []).length})</Label>

                {reviewingCase.documents && reviewingCase.documents.length > 0 ? (
                  <div className="space-y-3">
                    {reviewingCase.documents.map((doc, index) => {
                      return (
                        <div key={doc.id ?? index} className="rounded-lg bg-slate-50 border border-slate-100 p-3 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <FileText className="h-5 w-5 text-slate-400" />
                            <div>
                              <div className="text-sm font-medium text-slate-800">{doc.file_name}</div>
                              <div className="text-xs text-slate-500">
                                {doc.file_size ? `${Math.round((doc.file_size||0) / 1024)} KB` : ''} {doc.uploaded_at ? ` • ${new Date(doc.uploaded_at).toLocaleDateString()}` : ''}
                              </div>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Button variant="outline" className="bg-white border-slate-200" onClick={() => openFileInNewTab(doc.id!, reviewingCase.case_number || '')}>
                              Open in new tab
                            </Button>
                            <Button variant="outline" className="bg-white border-slate-200" onClick={() => downloadFile(doc.id!, doc.file_name, reviewingCase.case_number || '')}>
                              Download
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-lg bg-slate-50 border border-slate-100 p-4 text-center text-slate-500">
                    <FileText className="mx-auto h-8 w-8 mb-2 opacity-50" />
                    <p>No documents attached to this case</p>
                    <p className="text-sm mt-1">DEBUG: documents array is empty or undefined</p>
                  </div>
                )}
              </div>

              {/* Supervisor1 selection */}
              <div>
                <Label htmlFor="select-s1">Assign to Supervisor 1 *</Label>
                <Select value={selectedS1} onValueChange={(v) => setSelectedS1(v || '')}>
                  <SelectTrigger className="w-[320px]">
                    <SelectValue placeholder="Select Supervisor 1" />
                  </SelectTrigger>
                  <SelectContent>
                    {supervisors1List.length === 0 ? (
                      <SelectItem value="">No supervisors found</SelectItem>
                    ) : (
                      supervisors1List.map((s: any) => (
                        <SelectItem key={s.id} value={String(s.id)}>
                          {s.name ?? s.username ?? s.full_name ?? `ID ${s.id}`}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="review-notes">Your Review Notes *</Label>
                <Textarea id="review-notes" placeholder="Enter your audit notes and observations..." value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} rows={6} required disabled={submitting} className="border-2 border-slate-300 focus:border-[#0f355f]" />
              </div>

              <div className="flex gap-3">
                <Button onClick={handleAssignToS1} className="bg-[#0f355f] hover:bg-[#0c2a4f] text-white rounded-md shadow-md" disabled={submitting}>
                  <CheckCircle2 className="mr-2 h-4 w-4" />{submitting ? 'Assigning...' : 'Assign to Supervisor 1'}
                </Button>
                <Button variant="outline" onClick={() => { setReviewingCase(null); setReviewNotes(''); setSelectedS1(''); }} disabled={submitting}>Cancel</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* All Audits Status */}
        <Collapsible open={isAllAuditsOpen} onOpenChange={setIsAllAuditsOpen}>
          <Card className="rounded-2xl border-slate-200 shadow-sm">
            <CardHeader>
              <CollapsibleTrigger asChild>
                <div className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-slate-700" />
                      <CardTitle className="text-lg font-semibold">All Audits Status</CardTitle>
                    </div>
                    <CardDescription>View and filter all audits across the workflow</CardDescription>
                  </div>
                  <ChevronDown className={`h-5 w-5 transition-transform ${isAllAuditsOpen ? 'rotate-180' : ''}`} />
                </div>
              </CollapsibleTrigger>
            </CardHeader>

            <CollapsibleContent>
              <CardContent>
                <div className="flex flex-col md:flex-row items-start md:items-center gap-4 mb-6">
                  <div className="relative flex-1 md:max-w-xl">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
                    <Input placeholder="Search by case name, PAN, case no..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10" />
                  </div>

                  <div className="flex items-center gap-3 w-full md:w-auto">
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="w-[160px]">
                        <SelectValue placeholder="All Statuses" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Statuses</SelectItem>
                        <SelectItem value="DRAFT">Draft</SelectItem>
                        <SelectItem value="S1_REVIEW">S1 Review</SelectItem>
                        <SelectItem value="S2_REVIEW">S2 Review</SelectItem>
                        <SelectItem value="COMPLETED">Completed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {allAudits.length > 0 ? (
                  <>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Case Name</TableHead>
                            <TableHead>PAN Number</TableHead>
                            <TableHead>Case No</TableHead>
                            <TableHead>Assessment Year</TableHead>
                            <TableHead>Created At</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Pending With</TableHead>
                            <TableHead>Documents</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredAudits.map((a, idx) => (
                            <TableRow key={a.workflow_id ?? a.case_id ?? idx} className={idx % 2 === 0 ? 'bg-slate-50' : ''}>
                              <TableCell className="font-medium">{a.case_name ?? 'Unnamed Case'}</TableCell>
                              <TableCell className="text-slate-600">{a.pan_number ?? 'N/A'}</TableCell>
                              <TableCell className="text-slate-600">{a.case_number ?? 'N/A'}</TableCell>
                              <TableCell>{a.assessment_year ?? 'N/A'}</TableCell>
                              <TableCell>{a.created_at ? new Date(a.created_at).toLocaleDateString() : 'N/A'}</TableCell>
                              <TableCell>{getStatusBadge(a.status)}</TableCell>
                              <TableCell>{getPendingWith(a)}</TableCell>
                              <TableCell>
                                {a.documents && a.documents.length > 0 ? (
                                  <Badge variant="secondary" className="bg-orange-100 text-orange-800">{a.documents.length} file(s)</Badge>
                                ) : (
                                  <span className="text-slate-400 text-sm">No files</span>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>

                    <div className="mt-4 text-sm text-slate-600">
                      Showing {filteredAudits.length} of {allAudits.length} total audits
                    </div>
                  </>
                ) : (
                  <div className="text-center py-12 text-slate-500">
                    <FileText className="mx-auto h-12 w-12 mb-4 opacity-50 text-slate-400" />
                    <p>No audits found in the system</p>
                    <p className="text-sm mt-2">Create your first case above to get started</p>
                  </div>
                )}
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      </main>
    </div>
  );
};

export default Officer;