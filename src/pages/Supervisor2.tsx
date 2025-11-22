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
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';
import { LogOut, FileText, Clock, ClipboardList, CheckCircle2, ChevronDown, Search, Send, Download, ExternalLink, Save } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import api from '@/lib/api';

const BASE_FILE_SERVER = 'http://127.0.0.1:8000';

type DocumentItem = {
  id: number;
  file_name: string;
  uploaded_at?: string;
  view_url?: string;
  download_url?: string;
};

type FlatCase = {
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
  supervisor1_notes?: string;
  supervisor2_notes?: string;
  created_by?: string;
  documents?: DocumentItem[];
};

const Supervisor2 = () => {
  const [user, setUser] = useState<any>(() => {
    const s = localStorage.getItem('user');
    if (!s) return null;
    try {
      return JSON.parse(s);
    } catch {
      return null;
    }
  });

  const getUserId = useCallback(() => {
    if (!user) return null;
    if (typeof user.user_id === 'number') return user.user_id;
    if (typeof user.id === 'number') return user.id;
    return null;
  }, [user]);

  const [assignedCases, setAssignedCases] = useState<FlatCase[]>([]);
  const [allCases, setAllCases] = useState<FlatCase[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // UI states
  const [reviewingCase, setReviewingCase] = useState<FlatCase | null>(null);
  const [supervisor2Notes, setSupervisor2Notes] = useState('');
  const [officerNotes, setOfficerNotes] = useState('');
  const [supervisor1Notes, setSupervisor1Notes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [updatingNotes, setUpdatingNotes] = useState(false);
  const [isAllCasesOpen, setIsAllCasesOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // pagination for All Audits
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const navigate = useNavigate();
  const { toast } = useToast();

  // Logout
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/');
  };

  // Enhanced mapping to better handle supervisor1_notes from different sources
  const mapApiItemToFlat = (item: any): FlatCase => {
    const c = item.case || {};
    const w = item.workflow || {};
    
    // Enhanced mapping for supervisor1 notes - BETTER FIELD MAPPING
    const supervisor1Notes = 
      w.supervisor1_notes || 
      w.supervisor1_comment || 
      c.supervisor1_notes ||
      w.comment || // Sometimes comments are stored in generic comment field
      item.supervisor1_notes || // Direct from item
      '';

    return {
      workflow_id: w.id ?? w.workflow_id,
      case_id: c.id ?? w.case_id ?? item.id,
      case_number: c.case_number ?? c.case_no,
      case_name: c.case_name ?? c.name,
      pan_number: c.pan_number ?? c.pan,
      assessment_year: c.assessment_year ?? c.assessmentYear,
      created_at: c.created_at,
      status: (w.status || '').toString().toUpperCase(),
      officer_id: w.officer_id,
      supervisor1_id: w.supervisor1_id ?? null,
      supervisor2_id: w.supervisor2_id ?? null,
      unit_id: w.unit_id,
      officer_notes: c.officer_notes ?? '',
      supervisor1_notes: supervisor1Notes,
      supervisor2_notes: w.supervisor2_notes ?? c.supervisor2_notes ?? '',
      created_by: c.created_by ?? c.createdBy ?? ''
    };
  };

  // Load cases from /api/workflow/my-cases, then filter to only those assigned to logged-in supervisor2
  const loadSupervisorData = useCallback(async () => {
    const uid = getUserId();
    if (!uid) {
      navigate('/');
      return;
    }

    setLoading(true);
    try {
      const res = await api.get('/api/workflow/my-cases');
      const items = Array.isArray(res.data) ? res.data : [];

      const mapped = items.map(mapApiItemToFlat);

      // Filter to only cases where workflow.supervisor2_id === logged-in user id
      const filtered = mapped.filter((m) => {
        return m.supervisor2_id === uid;
      });

      // Save
      setAssignedCases(filtered);
      setAllCases(filtered);

    } catch (err: any) {
      console.error('Error loading my-cases', err);
      toast({
        title: 'Data Load Failed',
        description: 'Could not load your cases data.',
        variant: 'destructive'
      });
      setAssignedCases([]);
      setAllCases([]);
    } finally {
      setLoading(false);
    }
  }, [getUserId, navigate, toast]);

  useEffect(() => {
    // refresh user from localStorage each mount in case it changed
    const s = localStorage.getItem('user');
    if (s) {
      try {
        setUser(JSON.parse(s));
      } catch {}
    }
  }, []);

  useEffect(() => {
    if (getUserId()) loadSupervisorData();
  }, [getUserId, loadSupervisorData]);

  // Dashboard stats (only for assignedCases)
  const dashboardStats = useMemo(() => {
    return {
      officerAssigned: assignedCases.filter(c => c.status === 'DRAFT').length,
      officerReviewed: assignedCases.filter(c => c.status !== 'DRAFT').length,
      s1Assigned: assignedCases.filter(c => c.status === 'S1_REVIEW').length,
      s1Reviewed: assignedCases.filter(c => c.status === 'S2_REVIEW' || c.status === 'COMPLETED').length,
      s2Assigned: assignedCases.filter(c => c.status === 'S2_REVIEW').length,
      s2Reviewed: assignedCases.filter(c => c.status === 'COMPLETED').length
    };
  }, [assignedCases]);

  // Filter & search logic for All Audits table
  const filteredCases = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    return allCases.filter(a => {
      if (statusFilter && statusFilter !== 'all') {
        if ((a.status || '').toUpperCase() !== statusFilter.toUpperCase()) {
          return false;
        }
      }
      if (!q) return true;
      const searchable = [
        a.case_name || '',
        a.pan_number || '',
        a.case_number || '',
        a.assessment_year || ''
      ].join(' ').toLowerCase();
      return searchable.includes(q);
    });
  }, [allCases, searchQuery, statusFilter]);

  // Pagination helpers
  const totalItems = filteredCases.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [totalPages, currentPage]);

  const paginatedCases = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredCases.slice(start, start + pageSize);
  }, [filteredCases, currentPage, pageSize]);

  // ENHANCED: Open review dialog - BETTER DATA FETCHING FOR SUPERVISOR 1 COMMENTS
  const handleReviewCase = async (c: FlatCase) => {
    setReviewingCase(c);
    setSupervisor2Notes(c.supervisor2_notes || '');
    setOfficerNotes(c.officer_notes || '');
    setSupervisor1Notes(c.supervisor1_notes || '');
    
    try {
      let latestCaseData = null;
      let documents: DocumentItem[] = [];

      console.log('Fetching latest case data for case_id:', c.case_id);
      console.log('Initial supervisor1_notes:', c.supervisor1_notes);

      // STRATEGY 1: Try workflow API first for comprehensive case data
      try {
        const caseRes = await api.get(`/api/workflow/cases/${c.case_id}`);
        latestCaseData = caseRes.data;
        console.log('Latest case data from workflow API:', latestCaseData);
      } catch (workflowErr) {
        console.warn('Workflow API failed, trying cases API...', workflowErr);
        
        // STRATEGY 2: Try cases API as fallback
        try {
          const caseRes = await api.get(`/api/cases/${c.case_id}`);
          latestCaseData = caseRes.data;
          console.log('Case data from cases API:', latestCaseData);
        } catch (casesErr) {
          console.warn('Cases API also failed, using initial data', casesErr);
          latestCaseData = c;
        }
      }

      // STRATEGY 3: Try to fetch supervisor1 comments specifically if still empty
      if (!latestCaseData?.supervisor1_notes && !latestCaseData?.supervisor1_comment) {
        try {
          const commentsRes = await api.get(`/api/workflow/cases/${c.case_id}/comments`);
          if (commentsRes.data && Array.isArray(commentsRes.data)) {
            const supervisor1Comment = commentsRes.data.find(comment => 
              comment.role === 'supervisor1' || comment.supervisor1_id
            );
            if (supervisor1Comment) {
              latestCaseData = {
                ...latestCaseData,
                supervisor1_notes: supervisor1Comment.comment || supervisor1Comment.notes
              };
            }
          }
        } catch (commentsErr) {
          console.warn('Could not fetch comments separately:', commentsErr);
        }
      }

      // Fetch documents
      const caseNumber = c.case_number;
      if (caseNumber) {
        try {
          const docRes = await api.get(`${BASE_FILE_SERVER}/cases/${encodeURIComponent(caseNumber)}/documents/`);
          documents = docRes.data?.documents ?? [];
        } catch (docErr) {
          console.warn('File server documents failed:', docErr);
          try {
            const docRes = await api.get(`/api/cases/${c.case_id}/documents`);
            documents = docRes.data?.documents ?? docRes.data ?? [];
          } catch (altDocErr) {
            console.warn('Alternative documents endpoint failed:', altDocErr);
          }
        }
      }

      // CRITICAL: Enhanced data merging with priority for supervisor1 notes
      const updatedCase = {
        ...c,
        // Officer notes with fallbacks
        officer_notes: latestCaseData?.officer_notes || 
                       latestCaseData?.notes || 
                       c.officer_notes || 
                       '',
        // Supervisor1 notes with multiple fallback sources
        supervisor1_notes: latestCaseData?.supervisor1_notes || 
                          latestCaseData?.supervisor1_comment ||
                          latestCaseData?.comment || // Generic comment field
                          c.supervisor1_notes || 
                          '',
        supervisor2_notes: latestCaseData?.supervisor2_notes || c.supervisor2_notes || '',
        documents: documents,
        pan_number: latestCaseData?.pan_number || c.pan_number,
        assessment_year: latestCaseData?.assessment_year || c.assessment_year,
        case_number: latestCaseData?.case_number || c.case_number,
        created_at: latestCaseData?.created_at || c.created_at
      };

      setReviewingCase(updatedCase);
      
      // Update all notes states with fresh data
      const freshOfficerNotes = latestCaseData?.officer_notes || 
                               latestCaseData?.notes || 
                               c.officer_notes || 
                               '';
      setOfficerNotes(freshOfficerNotes);

      const freshSupervisor1Notes = latestCaseData?.supervisor1_notes || 
                                   latestCaseData?.supervisor1_comment ||
                                   latestCaseData?.comment ||
                                   c.supervisor1_notes || 
                                   '';
      setSupervisor1Notes(freshSupervisor1Notes);

      const freshSupervisor2Notes = latestCaseData?.supervisor2_notes || c.supervisor2_notes || '';
      setSupervisor2Notes(freshSupervisor2Notes);

      console.log('Final officer notes:', freshOfficerNotes);
      console.log('Final supervisor1 notes:', freshSupervisor1Notes);
      console.log('Final supervisor2 notes:', freshSupervisor2Notes);

    } catch (err) {
      console.error('Error in handleReviewCase:', err);
      // Fallback to initial data on error
      setOfficerNotes(c.officer_notes || '');
      setSupervisor1Notes(c.supervisor1_notes || '');
      setSupervisor2Notes(c.supervisor2_notes || '');
    }
  };

  // Load documents for modal from case number
  const openDocuments = async (caseNumber: string) => {
    if (!caseNumber) return [];
    try {
      const res = await api.get(`${BASE_FILE_SERVER}/cases/${encodeURIComponent(caseNumber)}/documents/`);
      return res.data?.documents ?? [];
    } catch (err) {
      console.error('Failed to load documents:', err);
      return [];
    }
  };

  // Update Supervisor 2 Notes
  const handleUpdateSupervisor2Notes = async () => {
    if (!reviewingCase || !reviewingCase.case_id) {
      toast({ title: 'Error', description: 'No case selected', variant: 'destructive' });
      return;
    }

    setUpdatingNotes(true);
    try {
      const payload = {
        supervisor2_notes: supervisor2Notes.trim()
      };

      await api.post(`/api/workflow/cases/${reviewingCase.case_id}/update-supervisor2-notes`, payload);

      toast({ 
        title: 'Success', 
        description: 'Your notes updated successfully' 
      });

      // Update the local state to reflect the change
      setReviewingCase(prev => prev ? { ...prev, supervisor2_notes: supervisor2Notes.trim() } : null);
      
      // Reload data to ensure consistency
      await loadSupervisorData();

    } catch (err: any) {
      console.error('Update supervisor2 notes failed', err);
      if (err?.response?.status === 403) {
        toast({ 
          title: 'Permission Denied', 
          description: err?.response?.data?.detail || 'You cannot perform this action', 
          variant: 'destructive' 
        });
      } else if (err?.response?.status === 404) {
        toast({ 
          title: 'Not Found', 
          description: 'Case not found. Please check if the case exists.', 
          variant: 'destructive' 
        });
      } else if (err?.response?.status === 400) {
        toast({ 
          title: 'Bad Request', 
          description: err?.response?.data?.detail || 'Invalid request data', 
          variant: 'destructive' 
        });
      } else {
        toast({ 
          title: 'Failed', 
          description: 'Could not update your notes. The API endpoint may not be available.', 
          variant: 'destructive' 
        });
      }
    } finally {
      setUpdatingNotes(false);
    }
  };

  // ENHANCED: Complete case - SAVE SUPERVISOR 2 NOTES PROPERLY
  const handleCompleteCase = async () => {
    if (!reviewingCase) {
      toast({ title: 'Error', description: 'No case selected', variant: 'destructive' });
      return;
    }
    if (!supervisor2Notes.trim()) {
      toast({ title: 'Error', description: 'Please add your final remarks', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      // FIRST: Ensure Supervisor 2 notes are saved before completing
      try {
        await api.post(`/api/workflow/cases/${reviewingCase.case_id}/update-supervisor2-notes`, {
          supervisor2_notes: supervisor2Notes.trim()
        });
        console.log('Supervisor 2 notes updated successfully before completion');
      } catch (notesErr) {
        console.warn('Could not update supervisor2 notes via dedicated endpoint before completion');
      }

      // SECOND: Complete the case with comments included
      const payload = {
        comment: supervisor2Notes.trim(),
        status: 'COMPLETED',
        supervisor2_notes: supervisor2Notes.trim() // Include in complete call too
      };

      let success = false;
      
      // Try primary endpoint
      try {
        await api.post(`/api/workflow/cases/${reviewingCase.case_id}/review-s2`, payload);
        success = true;
      } catch (primaryErr) {
        console.warn('Primary review endpoint failed, trying alternative...');
        // Try alternative endpoint if available
        try {
          await api.post(`/api/workflow/cases/${reviewingCase.case_id}/complete`, payload);
          success = true;
        } catch (altErr) {
          console.warn('Alternative endpoint also failed');
          throw altErr;
        }
      }

      if (success) {
        toast({ 
          title: 'Success', 
          description: 'Case completed and sent to Audit Department' 
        });

        setReviewingCase(null);
        setSupervisor2Notes('');
        setOfficerNotes('');
        setSupervisor1Notes('');

        // reload data
        await loadSupervisorData();
      }

    } catch (err: any) {
      console.error('Complete case failed', err);
      if (err?.response?.status === 403) {
        toast({ 
          title: 'Permission Denied', 
          description: err?.response?.data?.detail || 'You cannot perform this action', 
          variant: 'destructive' 
        });
      } else if (err?.response?.status === 404) {
        toast({ 
          title: 'Not Found', 
          description: 'Case not found. Please check if the case exists.', 
          variant: 'destructive' 
        });
      } else if (err?.response?.status === 400) {
        toast({ 
          title: 'Bad Request', 
          description: err?.response?.data?.detail || 'Invalid request data', 
          variant: 'destructive' 
        });
      } else {
        toast({ 
          title: 'Failed', 
          description: 'Could not complete case. The API endpoint may not be available.', 
          variant: 'destructive' 
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Document view helper (open full URL)
  const openDocument = (doc: DocumentItem) => {
    const full = doc.view_url?.startsWith('http') ? doc.view_url : `${BASE_FILE_SERVER}${doc.view_url}`;
    window.open(full, '_blank', 'noopener,noreferrer');
  };

  const downloadDocument = (doc: DocumentItem) => {
    const full = doc.download_url?.startsWith('http') ? doc.download_url : `${BASE_FILE_SERVER}${doc.download_url}`;
    window.open(full, '_blank', 'noopener,noreferrer');
  };

  // Helper to display "Pending with"
  const getPendingWith = (audit: FlatCase) => {
    const s = (audit.status || '').toLowerCase();
    if (!s) return <span className="text-muted-foreground">-</span>;
    if (s.includes('draft')) return <span className="inline-flex items-center px-3 py-1 rounded-xl bg-orange-50 text-orange-700 text-sm font-medium">Pending with Officer</span>;
    if (s.includes('s1')) return <span className="inline-flex items-center px-3 py-1 rounded-xl bg-amber-50 text-amber-700 text-sm font-medium">Pending with Supervisor 1</span>;
    if (s.includes('s2')) return <span className="inline-flex items-center px-3 py-1 rounded-xl bg-rose-50 text-rose-700 text-sm font-medium">Pending with You</span>;
    if (s.includes('completed')) return <span className="inline-flex items-center px-3 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-sm font-medium">Completed</span>;
    return <span className="inline-flex items-center px-3 py-1 rounded-xl bg-sky-50 text-sky-700 text-sm font-medium">Pending</span>;
  };

  // UI: handle page size selection
  const handlePageSizeChange = (val: string) => {
    setPageSize(Number(val));
    setCurrentPage(1);
  };

  // Render
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Clock className="mx-auto h-12 w-12 mb-4 opacity-50 text-slate-500" />
        <p className="text-slate-700">Not logged in — redirecting...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f8fb]">
      <header className="w-full bg-[#0f355f] text-white shadow-md">
        <div className="container mx-auto px-6 py-5 flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Supervisor 2 Dashboard - Unit {user.unit_id ?? user.unit}</h1>
            <p className="text-sm opacity-90 mt-1">Welcome, {user.name ?? user.username}</p>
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
              <h2 className="text-2xl font-bold mb-1">My Dashboard Summary</h2>
              <p className="text-sm text-slate-600">Overview of cases assigned specifically to you</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
            <div className="p-4 bg-white rounded-xl border border-slate-100 shadow-sm">
              <h3 className="font-semibold text-lg mb-2">Officer</h3>
              <div className="space-y-2 text-sm text-slate-700">
                <p>Reviewed Audits: <span className="font-bold text-slate-900 ml-2">{dashboardStats.officerReviewed}</span></p>
                <p>New Audits: <span className="font-bold text-orange-600 ml-2">{dashboardStats.officerAssigned}</span></p>
              </div>
            </div>

            <div className="p-4 bg-white rounded-xl border border-slate-100 shadow-sm">
              <h3 className="font-semibold text-lg mb-2">Supervisor 1</h3>
              <div className="space-y-2 text-sm text-slate-700">
                <p>Reviewed Audits: <span className="font-bold text-slate-900 ml-2">{dashboardStats.s1Reviewed}</span></p>
                <p>New Audits: <span className="font-bold text-orange-600 ml-2">{dashboardStats.s1Assigned}</span></p>
              </div>
            </div>

            <div className="p-4 bg-white rounded-xl border border-slate-100 shadow-sm">
              <h3 className="font-semibold text-lg mb-2">Supervisor 2</h3>
              <div className="space-y-2 text-sm text-slate-700">
                <p>Reviewed Audits: <span className="font-bold text-slate-900 ml-2">{dashboardStats.s2Reviewed}</span></p>
                <p>New Audits: <span className="font-bold text-orange-600 ml-2">{dashboardStats.s2Assigned}</span></p>
              </div>
            </div>
          </div>
        </div>

        {/* My Assigned Audits */}
        <Card className="rounded-2xl border-slate-200 shadow-sm">
          <CardHeader>
            <div className="flex items-center gap-3">
              <ClipboardList className="h-5 w-5 text-slate-700" />
              <CardTitle className="text-lg font-semibold">My Assigned Audits</CardTitle>
            </div>
            <CardDescription>Final review and approval of audits assigned to you</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-slate-500">
                <Clock className="mx-auto h-12 w-12 mb-4 opacity-60 text-slate-400 animate-spin" />
                <p>Loading cases assigned to you...</p>
              </div>
            ) : assignedCases.length > 0 ? (
              <Table className="shadow-none">
                <TableHeader>
                  <TableRow>
                    <TableHead>Case Name</TableHead>
                    <TableHead>Case Number</TableHead>
                    <TableHead>PAN Number</TableHead>
                    <TableHead>Created At</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Pending With</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {assignedCases.map((a, idx) => (
                    <TableRow key={a.workflow_id ?? a.case_id ?? idx} className={idx % 2 === 0 ? 'bg-slate-50' : ''}>
                      <TableCell className="font-medium text-slate-900">{a.case_name}</TableCell>
                      <TableCell className="text-slate-700">{a.case_number || 'N/A'}</TableCell>
                      <TableCell className="text-slate-700">{a.pan_number}</TableCell>
                      <TableCell className="text-slate-700">{a.created_at ? new Date(a.created_at).toLocaleDateString() : 'N/A'}</TableCell>
                      <TableCell>
                        {a.status === 'DRAFT' && 'Draft'}
                        {a.status === 'S1_REVIEW' && 'With Supervisor 1'}
                        {a.status === 'S2_REVIEW' && 'With Supervisor 2'}
                        {a.status === 'COMPLETED' && 'Completed'}
                        {!a.status && 'Unknown'}
                      </TableCell>
                      <TableCell>{getPendingWith(a)}</TableCell>
                      <TableCell>
                        <Button size="sm" onClick={() => handleReviewCase(a)} className="bg-green-600 hover:bg-green-700 text-white">
                          <CheckCircle2 className="mr-2 h-4 w-4" />
                          {a.status === 'COMPLETED' ? 'View Details' : 'Complete'}
                        </Button>
                        <Button size="sm" variant="outline" className="ml-2" onClick={async () => {
                          const docs = await openDocuments(a.case_number || '');
                          if (docs.length === 0) {
                            toast({ title: 'No documents', description: 'No files attached for this case' });
                            return;
                          }
                          const doc = docs[0];
                          const url = doc.view_url?.startsWith('http') ? doc.view_url : `${BASE_FILE_SERVER}${doc.view_url}`;
                          window.open(url, '_blank', 'noopener,noreferrer');
                        }}>
                          <FileText className="mr-2 h-4 w-4" /> Documents
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-8 text-slate-500">
                <Clock className="mx-auto h-12 w-12 mb-4 opacity-60 text-slate-400" />
                <p className="text-lg">No audits currently assigned to you</p>
                <p className="text-sm mt-2">Cases will appear here when specifically assigned to you as Supervisor 2</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Review Dialog - ENHANCED WITH SUPERVISOR 2 NOTES SAVE BUTTON */}
        <Dialog open={!!reviewingCase} onOpenChange={(open) => !open && setReviewingCase(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-0">
            <div className="p-6 space-y-6">
              {/* Header */}
              <div className="text-center border-b pb-4">
                <DialogTitle className="text-2xl font-bold text-gray-900 mb-2">Final Review & Approval</DialogTitle>
                <DialogDescription className="text-lg font-semibold text-gray-700">
                  {reviewingCase?.case_name}
                </DialogDescription>
              </div>

              {/* Case Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                <div className="space-y-3">
                  <div>
                    <span className="font-semibold text-gray-700">PAN:</span>
                    <span className="text-gray-900 ml-2">{reviewingCase?.pan_number}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-gray-700">Assessment Year:</span>
                    <span className="text-gray-900 ml-2">{reviewingCase?.assessment_year}</span>
                  </div>
                </div>
                <div className="space-y-3">
                  <div>
                    <span className="font-semibold text-gray-700">Case No:</span>
                    <span className="text-gray-900 ml-2">{reviewingCase?.case_number}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-gray-700">Created:</span>
                    <span className="text-gray-900 ml-2">
                      {reviewingCase?.created_at ? new Date(reviewingCase.created_at).toLocaleDateString() : 'N/A'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Attached Documents */}
              <div>
                <Label className="text-lg font-semibold text-gray-900 mb-3 block">
                  Attached Documents ({(reviewingCase?.documents || []).length}):
                </Label>
                <div className="mt-2">
                  {(reviewingCase?.documents || []).length > 0 ? (
                    (reviewingCase?.documents || []).map((doc: any, idx: number) => (
                      <div key={doc.id ?? idx} className="rounded-lg bg-white border border-gray-200 p-4 mb-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <FileText className="h-6 w-6 text-blue-600" />
                            <div>
                              <div className="text-base font-medium text-gray-900">{doc.file_name}</div>
                              {doc.uploaded_at && (
                                <div className="text-sm text-gray-500">
                                  Uploaded: {new Date(doc.uploaded_at).toLocaleDateString()}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => openDocument(doc)}
                              className="flex items-center gap-2 border-blue-200 text-blue-700 hover:bg-blue-50"
                            >
                              <ExternalLink className="h-4 w-4" />
                              Open
                            </Button>
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => downloadDocument(doc)}
                              className="flex items-center gap-2 border-green-200 text-green-700 hover:bg-green-50"
                            >
                              <Download className="h-4 w-4" />
                              Download
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-dashed border-gray-300">
                      <FileText className="mx-auto h-12 w-12 mb-3 opacity-50" />
                      <p className="text-lg font-medium text-gray-900 mb-1">{reviewingCase?.case_name}</p>
                      <p>No documents attached to this case</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Officer's Notes - READ ONLY */}
              <div>
                <Label className="text-lg font-semibold text-gray-900 mb-3 block">
                  Officer's Notes:
                </Label>
                <div className="mt-2 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="text-sm text-blue-900 whitespace-pre-wrap">
                    {officerNotes || (
                      <span className="text-blue-600 italic">No notes provided by Officer</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Supervisor 1 Comments - READ ONLY WITH BETTER EMPTY STATE */}
              <div>
                <Label className="text-lg font-semibold text-gray-900 mb-3 block">
                  Supervisor 1 Comments:
                </Label>
                <div className="mt-2 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="text-sm text-amber-900 whitespace-pre-wrap">
                    {supervisor1Notes ? (
                      supervisor1Notes
                    ) : (
                      <span className="text-amber-600 italic">
                        No comments provided by Supervisor 1. 
                        {reviewingCase?.status === 'S2_REVIEW' && ' Supervisor 1 may have forwarded the case without adding comments.'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Supervisor 2 Final Remarks - EDITABLE WITH SAVE BUTTON */}
              <div>
                <Label htmlFor="supervisor2-notes" className="text-lg font-semibold text-gray-900 mb-3 block">
                  Your Final Remarks *
                </Label>
                <Textarea
                  id="supervisor2-notes"
                  placeholder="Add your final approval remarks and observations..."
                  value={supervisor2Notes}
                  onChange={(e) => setSupervisor2Notes(e.target.value)}
                  rows={4}
                  required
                  disabled={submitting || (reviewingCase?.status === 'COMPLETED')}
                  className="mt-2 resize-none border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                />
                {/* Save Notes Button - Only show if case is not completed */}
                {reviewingCase?.status !== 'COMPLETED' && (
                  <div className="mt-3 flex justify-end">
                    <Button 
                      onClick={handleUpdateSupervisor2Notes}
                      disabled={updatingNotes || !supervisor2Notes.trim()}
                      variant="outline"
                      size="sm"
                      className="bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
                    >
                      <Save className="mr-2 h-4 w-4" />
                      {updatingNotes ? 'Saving...' : 'Save Notes'}
                    </Button>
                  </div>
                )}
              </div>
            </div>

            <DialogFooter className="bg-gray-50 px-6 py-4 border-t">
              <div className="flex gap-3 w-full justify-end">
                <Button 
                  variant="outline" 
                  onClick={() => setReviewingCase(null)} 
                  disabled={submitting}
                  className="border-gray-300 text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </Button>
                {reviewingCase?.status !== 'COMPLETED' && (
                  <Button 
                    onClick={handleCompleteCase} 
                    disabled={submitting || !supervisor2Notes.trim()}
                    className="bg-green-600 hover:bg-green-700 text-white px-6"
                  >
                    <Send className="mr-2 h-4 w-4" />
                    {submitting ? 'Completing...' : 'Complete & Send to Audit Dept'}
                  </Button>
                )}
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* All Audits Status (only supervisor's cases) */}
        <Collapsible open={isAllCasesOpen} onOpenChange={setIsAllCasesOpen}>
          <Card className="rounded-2xl border-slate-200 shadow-sm">
            <CardHeader>
              <CollapsibleTrigger asChild>
                <div className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-slate-700" />
                      <CardTitle className="text-lg font-semibold">My Cases (All statuses)</CardTitle>
                    </div>
                    <CardDescription>All cases assigned to you (including completed)</CardDescription>
                  </div>
                  <ChevronDown className={`h-5 w-5 transition-transform ${isAllCasesOpen ? 'rotate-180' : ''}`} />
                </div>
              </CollapsibleTrigger>
            </CardHeader>

            <CollapsibleContent>
              <CardContent>
                <div className="flex flex-col md:flex-row items-start md:items-center gap-4 mb-6">
                  <div className="relative flex-1 md:max-w-xl">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
                    <Input placeholder="Search by case name, PAN, case no..." value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }} className="pl-10" />
                  </div>

                  <div className="flex items-center gap-3 w-full md:w-auto">
                    <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setCurrentPage(1); }}>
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

                {allCases.length > 0 ? (
                  <>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Case Name</TableHead>
                            <TableHead>Case Number</TableHead>
                            <TableHead>PAN Number</TableHead>
                            <TableHead>Created At</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Pending With</TableHead>
                            <TableHead>Documents</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {paginatedCases.map((a, idx) => (
                            <TableRow key={a.workflow_id ?? a.case_id ?? idx} className={idx % 2 === 0 ? 'bg-slate-50' : ''}>
                              <TableCell className="font-medium">{a.case_name}</TableCell>
                              <TableCell>{a.case_number || 'N/A'}</TableCell>
                              <TableCell>{a.pan_number}</TableCell>
                              <TableCell>{a.created_at ? new Date(a.created_at).toLocaleDateString() : 'N/A'}</TableCell>
                              <TableCell>
                                {a.status === 'DRAFT' && 'Draft'}
                                {a.status === 'S1_REVIEW' && 'With Supervisor 1'}
                                {a.status === 'S2_REVIEW' && 'With Supervisor 2'}
                                {a.status === 'COMPLETED' && 'Completed'}
                                {!a.status && 'Unknown'}
                              </TableCell>
                              <TableCell>{getPendingWith(a)}</TableCell>
                              <TableCell>
                                {a.documents && a.documents.length > 0 ? (
                                  <Badge className="bg-orange-100 text-orange-800">{a.documents.length} file(s)</Badge>
                                ) : (
                                  <span className="text-slate-400 text-sm">No files</span>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>

                    {/* Pagination */}
                    <div className="flex items-center justify-between mt-4">
                      <div className="text-sm text-slate-600">
                        Showing {(currentPage - 1) * pageSize + 1} - {Math.min(currentPage * pageSize, totalItems)} of {totalItems} cases
                      </div>

                      <div className="flex items-center gap-4">
                        <Pagination>
                          <PaginationContent>
                            <PaginationItem>
                              <PaginationPrevious onClick={() => currentPage > 1 && setCurrentPage(currentPage - 1)} />
                            </PaginationItem>

                            {/* show a few page links */}
                            {Array.from({ length: totalPages }).map((_, i) => {
                              const p = i + 1;
                              return (
                                <PaginationItem key={p}>
                                  <PaginationLink isActive={p === currentPage} onClick={() => setCurrentPage(p)}>{p}</PaginationLink>
                                </PaginationItem>
                              );
                            })}

                            <PaginationItem>
                              <PaginationNext onClick={() => currentPage < totalPages && setCurrentPage(currentPage + 1)} />
                            </PaginationItem>
                          </PaginationContent>
                        </Pagination>

                        <Select value={String(pageSize)} onValueChange={handlePageSizeChange}>
                          <SelectTrigger className="w-[120px]"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="20">20 / page</SelectItem>
                            <SelectItem value="50">50 / page</SelectItem>
                            <SelectItem value="100">100 / page</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-12 text-slate-500">
                    <FileText className="mx-auto h-12 w-12 mb-4 opacity-50 text-slate-400" />
                    <p>No cases assigned to you</p>
                    <p className="text-sm mt-2">Once Supervisor 1 assigns a case to you, it will appear here</p>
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

export default Supervisor2;