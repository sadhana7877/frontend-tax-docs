import { useState, useEffect, useMemo } from 'react';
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
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';
import { AuditFilters } from '@/components/AuditFilters';
import { getCurrentUser, clearCurrentUser, getRecords, addRecord, updateRecord, type AuditRecord, type DocumentAttachment } from '@/lib/storage';
import { applyAllFilters, type FilterOptions } from '@/lib/filters';
import { paginate, getPageNumbers } from '@/lib/pagination';
import { LogOut, Upload, FileText, Clock, ClipboardList, CheckCircle2, ChevronDown } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const Officer = () => {
  const [user, setUser] = useState(getCurrentUser());
  const [audits, setAudits] = useState<AuditRecord[]>([]);
  const [myAssignedAudits, setMyAssignedAudits] = useState<AuditRecord[]>([]);
  
  // Filter and pagination state
  const [filters, setFilters] = useState<FilterOptions>({
    dateRange: 'month',
    status: 'all',
    searchQuery: ''
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  
  const [caseName, setCaseName] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [assessmentYear, setAssessmentYear] = useState('');
  const [caseNo, setCaseNo] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [reviewingCase, setReviewingCase] = useState<AuditRecord | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [isAllAuditsOpen, setIsAllAuditsOpen] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  // Generate assessment years (last 25 years)
  const generateAssessmentYears = () => {
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let i = 0; i < 25; i++) {
      const startYear = currentYear - i;
      const endYear = startYear + 1;
      years.push(`${startYear}-${endYear.toString().slice(-2)}`);
    }
    return years;
  };

  useEffect(() => {
    if (!user || user.role !== 'officer') {
      navigate('/');
      return;
    }
    loadRecords();
  }, [user, navigate]);

  const loadRecords = () => {
    const allAudits = getRecords();
    // Filter audits by user's unit
    const unitAudits = allAudits.filter(a => a.unit === user?.unit);
    setAudits(unitAudits);
    // Filter audits assigned to this officer
    setMyAssignedAudits(
      unitAudits.filter(a => 
        a.status === 'pending_with_officer' && 
        (a.assignedOfficer === user?.name || a.createdBy === user?.name)
      )
    );
  };

  // Apply filters and pagination
  const filteredAudits = useMemo(() => applyAllFilters(audits, filters), [audits, filters]);
  const paginatedAudits = useMemo(() => paginate(filteredAudits, currentPage, pageSize), [filteredAudits, currentPage, pageSize]);
  const pageNumbers = useMemo(() => getPageNumbers(currentPage, paginatedAudits.totalPages), [currentPage, paginatedAudits.totalPages]);

  const handleFilterChange = (newFilters: FilterOptions) => {
    setFilters(newFilters);
    setCurrentPage(1); // Reset to first page when filters change
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handlePageSizeChange = (value: string) => {
    setPageSize(Number(value));
    setCurrentPage(1); // Reset to first page
  };

  const handleLogout = () => {
    clearCurrentUser();
    navigate('/');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;
    
    const MAX_SIZE = 3 * 1024 * 1024; // 3MB limit per file
    const oversizedFiles = selectedFiles.filter(f => f.size > MAX_SIZE);
    
    if (oversizedFiles.length > 0) {
      toast({
        title: "File too large",
        description: `${oversizedFiles.length} file(s) exceed 3MB limit. Please upload smaller files.`,
        variant: "destructive",
      });
      return;
    }
    
    setFiles(selectedFiles);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!caseName.trim() || !panNumber.trim() || !assessmentYear || !caseNo.trim()) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }

    const documents: DocumentAttachment[] = [];
    
    if (files.length > 0) {
      for (const file of files) {
        const reader = new FileReader();
        const filePromise = new Promise<string>((resolve) => {
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.readAsDataURL(file);
        });
        const data = await filePromise;
        documents.push({
          data,
          name: file.name,
          type: file.type
        });
      }
    }

    const newRecord: AuditRecord = {
      id: Date.now().toString(),
      caseName: caseName.trim(),
      panNumber: panNumber.trim(),
      assessmentYear,
      caseNo: caseNo.trim(),
      documentUrl: '',
      documents,
      createdBy: user?.name || 'Officer',
      createdAt: new Date().toISOString(),
      status: 'pending_with_officer',
      assignedOfficer: user?.name,
      unit: user?.unit || 1
    };

    addRecord(newRecord);
    loadRecords();

    toast({
      title: "Success",
      description: "Case created successfully and assigned to you for review"
    });

    setCaseName('');
    setPanNumber('');
    setAssessmentYear('');
    setCaseNo('');
    setFiles([]);
    const fileInput = document.getElementById('file-upload') as HTMLInputElement;
    if (fileInput) fileInput.value = '';
  };

  const handleReviewCase = (record: AuditRecord) => {
    setReviewingCase(record);
    setReviewNotes(record.officerNotes || '');
  };

  const handleAssignToS1 = () => {
    if (!reviewingCase || !reviewNotes.trim()) {
      toast({
        title: "Error",
        description: "Please add your review notes",
        variant: "destructive"
      });
      return;
    }

    updateRecord(reviewingCase.id, {
      status: 'with_s1',
      officerNotes: reviewNotes.trim(),
      officerReviewedAt: new Date().toISOString()
    });

    loadRecords();
    setReviewingCase(null);
    setReviewNotes('');

    toast({
      title: "Success",
      description: "Case reviewed and assigned to Supervisor 1"
    });
  };

  const getStatusBadge = (status: AuditRecord['status']) => {
    const variants = {
      pending_with_officer: 'secondary',
      with_s1: 'default',
      with_s2: 'default',
      completed: 'outline'
    } as const;

    const labels = {
      pending_with_officer: 'Pending with Officer',
      with_s1: 'With Supervisor 1',
      with_s2: 'With Supervisor 2',
      completed: 'Completed'
    };

    return <Badge variant={variants[status]}>{labels[status]}</Badge>;
  };

  const availableStatuses = [
    { value: 'all', label: 'All Statuses' },
    { value: 'pending_with_officer', label: 'Pending with Officer' },
    { value: 'with_s1', label: 'With Supervisor 1' },
    { value: 'with_s2', label: 'With Supervisor 2' },
    { value: 'completed', label: 'Completed' }
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Officer Dashboard - Unit {user?.unit}</h1>
            <p className="text-sm opacity-90">Welcome, {user?.name}</p>
          </div>
          <Button variant="outline" onClick={handleLogout} className="bg-transparent border-primary-foreground text-primary-foreground hover:bg-primary-foreground hover:text-primary">
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 space-y-8">
        <Card className="bg-muted/30">
          <CardHeader>
            <CardTitle>Unit {user?.unit} Dashboard Summary</CardTitle>
            <CardDescription>Overview of all roles in your unit</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <h3 className="font-semibold text-lg mb-2">Officer</h3>
                <div className="space-y-1">
                  <p className="text-sm">
                    Reviewed Audits: <span className="font-bold">{audits.filter(a => a.status !== 'pending_with_officer').length}</span>
                  </p>
                  <p className="text-sm">
                    New Audits: <span className="font-bold text-orange-600">{audits.filter(a => a.status === 'pending_with_officer').length}</span>
                  </p>
                </div>
              </div>
              <div>
                <h3 className="font-semibold text-lg mb-2">Supervisor 1</h3>
                <div className="space-y-1">
                  <p className="text-sm">
                    Reviewed Audits: <span className="font-bold">{audits.filter(a => a.s1Comments).length}</span>
                  </p>
                  <p className="text-sm">
                    New Audits: <span className="font-bold text-orange-600">{audits.filter(a => a.status === 'with_s1' && !a.s1Comments).length}</span>
                  </p>
                </div>
              </div>
              <div>
                <h3 className="font-semibold text-lg mb-2">Supervisor 2</h3>
                <div className="space-y-1">
                  <p className="text-sm">
                    Reviewed Audits: <span className="font-bold">{audits.filter(a => a.s2Comments).length}</span>
                  </p>
                  <p className="text-sm">
                    New Audits: <span className="font-bold text-orange-600">{audits.filter(a => a.status === 'with_s2' && !a.s2Comments).length}</span>
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Create New Case
            </CardTitle>
            <CardDescription>Create a new audit case and upload documents</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="case-name">Case Name *</Label>
                  <Input
                    id="case-name"
                    placeholder="Enter case name"
                    value={caseName}
                    onChange={(e) => setCaseName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pan-number">PAN Number *</Label>
                  <Input
                    id="pan-number"
                    placeholder="Enter PAN number"
                    value={panNumber}
                    onChange={(e) => setPanNumber(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="assessment-year">Assessment Year *</Label>
                  <Select value={assessmentYear} onValueChange={setAssessmentYear} required>
                    <SelectTrigger id="assessment-year">
                      <SelectValue placeholder="Select assessment year" />
                    </SelectTrigger>
                    <SelectContent>
                      {generateAssessmentYears().map((year) => (
                        <SelectItem key={year} value={year}>
                          {year}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="case-no">Case No *</Label>
                  <Input
                    id="case-no"
                    placeholder="Ex: LIR-39548934/df45rfef"
                    value={caseNo}
                    onChange={(e) => setCaseNo(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="file-upload">Audit Documents (Multiple PDFs allowed)</Label>
                <Input
                  id="file-upload"
                  type="file"
                  onChange={handleFileChange}
                  accept=".pdf,.doc,.docx"
                  multiple
                />
                {files.length > 0 && (
                  <p className="text-sm text-muted-foreground">
                    {files.length} file(s) selected: {files.map(f => f.name).join(', ')}
                  </p>
                )}
              </div>

              <Button type="submit" className="w-full md:w-auto">
                <Upload className="mr-2 h-4 w-4" />
                Create Case
              </Button>
            </form>
          </CardContent>
        </Card>

        {myAssignedAudits.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5" />
                My Assigned Audits
              </CardTitle>
              <CardDescription>Audits assigned to you for review</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Case Name</TableHead>
                    <TableHead>PAN Number</TableHead>
                    <TableHead>Case No</TableHead>
                    <TableHead>Assessment Year</TableHead>
                    <TableHead>Created At</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {myAssignedAudits.map((audit) => (
                    <TableRow key={audit.id}>
                      <TableCell className="font-medium">{audit.caseName}</TableCell>
                      <TableCell>{audit.panNumber}</TableCell>
                      <TableCell>{audit.caseNo}</TableCell>
                      <TableCell>{audit.assessmentYear}</TableCell>
                      <TableCell>{new Date(audit.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <Button 
                          size="sm" 
                          onClick={() => handleReviewCase(audit)}
                          variant="outline"
                        >
                          Review & Assign
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {reviewingCase && (
          <Card className="border-primary">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5" />
                Review Case: {reviewingCase.caseName}
              </CardTitle>
              <CardDescription>Add your review notes and assign to Supervisor 1</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2 text-sm">
                <div>
                  <span className="font-semibold">PAN:</span> {reviewingCase.panNumber}
                </div>
                <div>
                  <span className="font-semibold">Case No:</span> {reviewingCase.caseNo}
                </div>
                <div>
                  <span className="font-semibold">Assessment Year:</span> {reviewingCase.assessmentYear}
                </div>
                <div>
                  <span className="font-semibold">Created:</span> {new Date(reviewingCase.createdAt).toLocaleDateString()}
                </div>
              </div>
              
              {(reviewingCase.documents && reviewingCase.documents.length > 0) && (
                <div className="space-y-2">
                  <Label>Attached Documents ({reviewingCase.documents.length})</Label>
                  <div className="space-y-2">
                    {reviewingCase.documents.map((doc, idx) => (
                      <div key={idx} className="border rounded-lg p-4 bg-muted/50">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium">{doc.name}</span>
                          <div className="flex items-center gap-2">
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => window.open(doc.data, '_blank')}
                            >
                              Open in new tab
                            </Button>
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => {
                                const link = document.createElement('a');
                                link.href = doc.data;
                                link.download = doc.name;
                                link.click();
                              }}
                            >
                              Download
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="review-notes">Your Review Notes *</Label>
                <Textarea
                  id="review-notes"
                  placeholder="Enter your audit notes and observations..."
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  rows={4}
                  required
                />
              </div>

              <div className="flex gap-2">
                <Button onClick={handleAssignToS1}>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Assign to Supervisor 1
                </Button>
                <Button variant="outline" onClick={() => {
                  setReviewingCase(null);
                  setReviewNotes('');
                }}>
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <Collapsible open={isAllAuditsOpen} onOpenChange={setIsAllAuditsOpen}>
          <Card>
            <CardHeader>
              <CollapsibleTrigger asChild>
                <div className="flex items-center justify-between cursor-pointer">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      All Audits Status
                    </CardTitle>
                    <CardDescription>View and filter all audits across the workflow</CardDescription>
                  </div>
                  <ChevronDown className={`h-5 w-5 transition-transform ${isAllAuditsOpen ? 'rotate-180' : ''}`} />
                </div>
              </CollapsibleTrigger>
            </CardHeader>
            <CollapsibleContent>
              <CardContent className="space-y-4">
                <AuditFilters
                  onFilterChange={handleFilterChange}
                  availableStatuses={availableStatuses}
                  defaultFilters={filters}
                  showFilters={true}
                />

                {paginatedAudits.totalItems === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Clock className="mx-auto h-12 w-12 mb-4 opacity-50" />
                    <p>No audits found matching your filters</p>
                    <p className="text-sm mt-2">Try adjusting your filters or clearing them</p>
                  </div>
                ) : (
                  <>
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
                          <TableHead>Document</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedAudits.items.map((audit) => (
                          <TableRow key={audit.id}>
                            <TableCell className="font-medium">{audit.caseName}</TableCell>
                            <TableCell>{audit.panNumber}</TableCell>
                            <TableCell>{audit.caseNo}</TableCell>
                            <TableCell>{audit.assessmentYear}</TableCell>
                            <TableCell>{new Date(audit.createdAt).toLocaleDateString()}</TableCell>
                            <TableCell>{getStatusBadge(audit.status)}</TableCell>
                            <TableCell>
                              {audit.status === 'pending_with_officer' && (
                                <span className="text-yellow-600 font-medium">Officer</span>
                              )}
                              {audit.status === 'with_s1' && !audit.s1Comments && (
                                <span className="text-yellow-600 font-medium">Supervisor 1</span>
                              )}
                              {audit.status === 'with_s2' && !audit.s2Comments && (
                                <span className="text-yellow-600 font-medium">Supervisor 2</span>
                              )}
                              {audit.status === 'completed' && (
                                <span className="text-green-600 font-medium">Completed</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {audit.documents && audit.documents.length > 0 ? (
                                <div className="flex flex-col gap-1">
                                  {audit.documents.map((doc, idx) => (
                                    <Button 
                                      key={idx}
                                      size="sm" 
                                      variant="outline"
                                      onClick={() => window.open(doc.data, '_blank')}
                                    >
                                      <FileText className="mr-1 h-3 w-3" />
                                      {doc.name}
                                    </Button>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-muted-foreground text-sm">No documents</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>

                    {/* Pagination Controls */}
                    <div className="flex items-center justify-between mt-4">
                      <div className="text-sm text-muted-foreground">
                        Showing {paginatedAudits.startIndex}-{paginatedAudits.endIndex} of {paginatedAudits.totalItems} audits
                      </div>
                      
                      {paginatedAudits.totalPages > 1 && (
                        <Pagination>
                          <PaginationContent>
                            <PaginationItem>
                              <PaginationPrevious 
                                onClick={() => paginatedAudits.hasPreviousPage && handlePageChange(currentPage - 1)}
                                className={!paginatedAudits.hasPreviousPage ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                              />
                            </PaginationItem>
                            
                            {pageNumbers.map((pageNum, idx) => (
                              pageNum === 'ellipsis' ? (
                                <PaginationItem key={`ellipsis-${idx}`}>
                                  <PaginationEllipsis />
                                </PaginationItem>
                              ) : (
                                <PaginationItem key={pageNum}>
                                  <PaginationLink
                                    onClick={() => handlePageChange(pageNum)}
                                    isActive={pageNum === currentPage}
                                    className="cursor-pointer"
                                  >
                                    {pageNum}
                                  </PaginationLink>
                                </PaginationItem>
                              )
                            ))}
                            
                            <PaginationItem>
                              <PaginationNext 
                                onClick={() => paginatedAudits.hasNextPage && handlePageChange(currentPage + 1)}
                                className={!paginatedAudits.hasNextPage ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                              />
                            </PaginationItem>
                          </PaginationContent>
                        </Pagination>
                      )}
                      
                      <Select value={pageSize.toString()} onValueChange={handlePageSizeChange}>
                        <SelectTrigger className="w-[120px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="20">20 / page</SelectItem>
                          <SelectItem value="50">50 / page</SelectItem>
                          <SelectItem value="100">100 / page</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </>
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
