import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';
import { AuditFilters } from '@/components/AuditFilters';
import { getCurrentUser, clearCurrentUser, getRecords, updateRecord, type AuditRecord } from '@/lib/storage';
import { applyAllFilters, type FilterOptions } from '@/lib/filters';
import { paginate, getPageNumbers } from '@/lib/pagination';
import { LogOut, CheckCircle, Clock, FileText, Send, ChevronDown } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const Supervisor2 = () => {
  const [user, setUser] = useState(getCurrentUser());
  const [audits, setAudits] = useState<AuditRecord[]>([]);
  const [selectedAudit, setSelectedAudit] = useState<AuditRecord | null>(null);
  const [comments, setComments] = useState('');
  const [isAllAuditsOpen, setIsAllAuditsOpen] = useState(false);
  
  // Filter and pagination state
  const [filters, setFilters] = useState<FilterOptions>({
    dateRange: 'month',
    status: 'all',
    searchQuery: ''
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (!user || user.role !== 'supervisor2') {
      navigate('/');
      return;
    }
    loadRecords();
  }, [user, navigate]);

  const loadRecords = () => {
    const allAudits = getRecords();
    setAudits(allAudits.filter(a => a.unit === user?.unit));
  };

  // Apply filters and pagination
  const filteredAudits = useMemo(() => applyAllFilters(audits, filters), [audits, filters]);
  const paginatedAudits = useMemo(() => paginate(filteredAudits, currentPage, pageSize), [filteredAudits, currentPage, pageSize]);
  const pageNumbers = useMemo(() => getPageNumbers(currentPage, paginatedAudits.totalPages), [currentPage, paginatedAudits.totalPages]);

  const handleFilterChange = (newFilters: FilterOptions) => {
    setFilters(newFilters);
    setCurrentPage(1);
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handlePageSizeChange = (value: string) => {
    setPageSize(Number(value));
    setCurrentPage(1);
  };

  const handleLogout = () => {
    clearCurrentUser();
    navigate('/');
  };

  const openReviewDialog = (audit: AuditRecord) => {
    setSelectedAudit(audit);
    setComments(audit.s2Comments || '');
  };

  const handleComplete = () => {
    if (!selectedAudit || !comments.trim()) {
      toast({
        title: "Error",
        description: "Please add your final remarks",
        variant: "destructive"
      });
      return;
    }

    updateRecord(selectedAudit.id, {
      status: 'completed',
      s2Comments: comments.trim(),
      s2ReviewedAt: new Date().toISOString()
    });

    loadRecords();
    setSelectedAudit(null);
    setComments('');

    toast({
      title: "Success",
      description: "Audit completed and sent back to Audit Department"
    });
  };

  const myAudits = audits.filter(a => a.status === 'with_s2' || a.s2Comments);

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
            <h1 className="text-2xl font-bold">Supervisor 2 Dashboard - Unit {user?.unit}</h1>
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
                <FileText className="h-5 w-5" />
                My Assigned Audits
              </CardTitle>
              <CardDescription>Final review and approval of audits assigned to you</CardDescription>
            </CardHeader>
            <CardContent>
              {myAudits.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Clock className="mx-auto h-12 w-12 mb-4 opacity-50" />
                  <p>No audits assigned yet</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Case Name</TableHead>
                      <TableHead>Created By</TableHead>
                      <TableHead>S1 Comments</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {myAudits.map((audit) => (
                      <TableRow key={audit.id}>
                        <TableCell className="font-medium">{audit.caseName}</TableCell>
                        <TableCell>{audit.createdBy}</TableCell>
                        <TableCell className="max-w-xs truncate">{audit.s1Comments}</TableCell>
                        <TableCell>
                          {audit.s2Comments ? (
                            <span className="text-green-600 font-medium">Completed</span>
                          ) : (
                            <span className="text-yellow-600 font-medium">Pending</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {!audit.s2Comments && audit.status === 'with_s2' && (
                            <Button size="sm" onClick={() => openReviewDialog(audit)}>
                              <CheckCircle className="mr-2 h-4 w-4" />
                              Complete
                            </Button>
                          )}
                          {audit.s2Comments && (
                            <Button size="sm" variant="outline" onClick={() => openReviewDialog(audit)}>
                              View Details
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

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
                          <TableHead>Created By</TableHead>
                          <TableHead>Created At</TableHead>
                          <TableHead>Current Status</TableHead>
                          <TableHead>Pending With</TableHead>
                          <TableHead>Document</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedAudits.items.map((audit) => (
                          <TableRow key={audit.id}>
                            <TableCell className="font-medium">{audit.caseName}</TableCell>
                            <TableCell>{audit.createdBy}</TableCell>
                            <TableCell>{new Date(audit.createdAt).toLocaleDateString()}</TableCell>
                            <TableCell>
                              {audit.status === 'pending_with_officer' && 'Pending with Officer'}
                              {audit.status === 'with_s1' && !audit.s1Comments && 'With Supervisor 1'}
                              {audit.status === 'with_s2' && !audit.s2Comments && 'With Supervisor 2'}
                              {audit.status === 'completed' && 'Completed'}
                            </TableCell>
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

      <Dialog open={!!selectedAudit} onOpenChange={(open) => !open && setSelectedAudit(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Final Review</DialogTitle>
            <DialogDescription>
              {selectedAudit?.caseName}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {selectedAudit?.documents && selectedAudit.documents.length > 0 && (
              <div>
                <h4 className="font-semibold mb-2">Attached Documents ({selectedAudit.documents.length}):</h4>
                <div className="space-y-2">
                  {selectedAudit.documents.map((doc, idx) => (
                    <div key={idx} className="border rounded-lg p-4 bg-muted/50">
                      <div className="flex items-center justify-between">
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

            <div>
              <h4 className="font-semibold mb-2">Officer's Notes:</h4>
              <p className="text-sm text-muted-foreground bg-muted p-3 rounded">
                {selectedAudit?.officerNotes}
              </p>
            </div>

            <div>
              <h4 className="font-semibold mb-2">Supervisor 1 Comments:</h4>
              <p className="text-sm text-muted-foreground bg-muted p-3 rounded">
                {selectedAudit?.s1Comments}
              </p>
            </div>

            <div>
              <h4 className="font-semibold mb-2">Final Remarks:</h4>
              <Textarea
                placeholder="Add your final approval remarks..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                rows={4}
                disabled={!!selectedAudit?.s2Comments}
              />
            </div>

            {selectedAudit?.s2Comments && selectedAudit?.s2ReviewedAt && (
              <p className="text-sm text-muted-foreground">
                Completed on: {new Date(selectedAudit.s2ReviewedAt).toLocaleString()}
              </p>
            )}
          </div>

          <DialogFooter>
            {!selectedAudit?.s2Comments ? (
              <Button onClick={handleComplete} className="bg-green-600 hover:bg-green-700">
                <Send className="mr-2 h-4 w-4" />
                Complete & Send to Audit Dept
              </Button>
            ) : (
              <Button variant="outline" onClick={() => setSelectedAudit(null)}>
                Close
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Supervisor2;
