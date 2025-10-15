import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getCurrentUser, clearCurrentUser, getRecords, updateRecord, type AuditRecord } from '@/lib/storage';
import { LogOut, CheckCircle, Clock, FileText, Send } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const Supervisor2 = () => {
  const [user, setUser] = useState(getCurrentUser());
  const [audits, setAudits] = useState<AuditRecord[]>([]);
  const [selectedAudit, setSelectedAudit] = useState<AuditRecord | null>(null);
  const [comments, setComments] = useState('');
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
    // Filter audits by user's unit
    setAudits(allAudits.filter(a => a.unit === user?.unit));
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

  // Unit-wide stats for dashboard
  const officerReviewedAudits = audits.filter(a => a.officerReviewedAt);
  const officerNewAudits = audits.filter(a => !a.officerReviewedAt);
  const s1ReviewedAudits = audits.filter(a => a.s1Comments);
  const s1NewAudits = audits.filter(a => a.status === 'with_s1' && !a.s1Comments);
  const s2ReviewedAudits = audits.filter(a => a.s2Comments);
  const s2NewAudits = audits.filter(a => a.status === 'with_s2' && !a.s2Comments);

  const myAudits = audits.filter(a => a.status === 'with_s2' || a.s2Comments);
  const newAudits = myAudits.filter(a => a.status === 'with_s2' && !a.s2Comments);
  const completedAudits = myAudits.filter(a => a.s2Comments);
  const pendingAudits = myAudits.filter(a => a.status === 'with_s2');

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
        {/* Unit Dashboard - All Roles Summary */}
        <Card className="bg-gradient-to-r from-primary/10 to-accent/10">
          <CardHeader>
            <CardTitle className="text-xl">Unit {user?.unit} Dashboard Summary</CardTitle>
            <CardDescription>Overview of all roles in your unit</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-6 md:grid-cols-3">
              <div className="space-y-2">
                <h3 className="font-semibold text-lg">Officer</h3>
                <div className="space-y-1">
                  <p className="text-sm">Reviewed Audits: <span className="font-bold text-primary">{officerReviewedAudits.length}</span></p>
                  <p className="text-sm">New Audits: <span className="font-bold text-accent">{officerNewAudits.length}</span></p>
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="font-semibold text-lg">Supervisor 1</h3>
                <div className="space-y-1">
                  <p className="text-sm">Reviewed Audits: <span className="font-bold text-primary">{s1ReviewedAudits.length}</span></p>
                  <p className="text-sm">New Audits: <span className="font-bold text-accent">{s1NewAudits.length}</span></p>
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="font-semibold text-lg">Supervisor 2</h3>
                <div className="space-y-1">
                  <p className="text-sm">Reviewed Audits: <span className="font-bold text-primary">{s2ReviewedAudits.length}</span></p>
                  <p className="text-sm">New Audits: <span className="font-bold text-accent">{s2NewAudits.length}</span></p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="border-l-4 border-l-accent">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="h-5 w-5 text-accent" />
                New Audits
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold text-accent">{newAudits.length}</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-green-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                Completed Audits
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold text-green-600">{completedAudits.length}</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-yellow-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-yellow-600" />
                Pending Audits
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold text-yellow-600">{pendingAudits.length}</p>
            </CardContent>
          </Card>
        </div>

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

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              All Audits Status
            </CardTitle>
            <CardDescription>View the current status of all audits across the workflow</CardDescription>
          </CardHeader>
          <CardContent>
            {audits.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Clock className="mx-auto h-12 w-12 mb-4 opacity-50" />
                <p>No audits in the system yet</p>
              </div>
            ) : (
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
                  {audits.map((audit) => (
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
                          {audit.documentData ? (
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => window.open(audit.documentData!, '_blank')}
                            >
                              <FileText className="mr-1 h-3 w-3" />
                              View
                            </Button>
                          ) : (
                            <span className="text-muted-foreground text-sm">No document</span>
                          )}
                        </TableCell>
                      </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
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
            {selectedAudit?.documentData && (
              <div>
                <h4 className="font-semibold mb-2">Attached Document:</h4>
                <div className="border rounded-lg p-4 bg-muted/50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">{selectedAudit.documentName}</span>
                    <div className="flex items-center gap-2">
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => window.open(selectedAudit.documentData!, '_blank')}
                      >
                        Open in new tab
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => {
                          const link = document.createElement('a');
                          link.href = selectedAudit.documentData!;
                          link.download = selectedAudit.documentName || 'document';
                          link.click();
                        }}
                      >
                        Download
                      </Button>
                    </div>
                  </div>
                  {selectedAudit.documentType?.includes('pdf') && (
                    <embed 
                      src={selectedAudit.documentData} 
                      type="application/pdf"
                      className="w-full h-96 border rounded"
                      title="Document Preview"
                    />
                  )}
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
