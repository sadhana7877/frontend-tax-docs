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

const Supervisor1 = () => {
  const [user, setUser] = useState(getCurrentUser());
  const [records, setRecords] = useState<AuditRecord[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<AuditRecord | null>(null);
  const [comments, setComments] = useState('');
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (!user || user.role !== 'supervisor1') {
      navigate('/');
      return;
    }
    loadRecords();
  }, [user, navigate]);

  const loadRecords = () => {
    setRecords(getRecords());
  };

  const handleLogout = () => {
    clearCurrentUser();
    navigate('/');
  };

  const openReviewDialog = (record: AuditRecord) => {
    setSelectedRecord(record);
    setComments(record.s1Comments || '');
  };

  const handleReview = () => {
    if (!selectedRecord || !comments.trim()) {
      toast({
        title: "Error",
        description: "Please add your comments",
        variant: "destructive"
      });
      return;
    }

    updateRecord(selectedRecord.id, {
      status: 'with_s2',
      s1Comments: comments.trim(),
      s1ReviewedAt: new Date().toISOString()
    });

    loadRecords();
    setSelectedRecord(null);
    setComments('');

    toast({
      title: "Success",
      description: "Document reviewed and forwarded to Supervisor 2"
    });
  };

  const myRecords = records.filter(r => r.status === 'with_s1' || r.s1Comments);
  const newRecords = myRecords.filter(r => r.status === 'with_s1' && !r.s1Comments);
  const reviewedRecords = myRecords.filter(r => r.s1Comments);
  const pendingRecords = myRecords.filter(r => r.status === 'with_s1');

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Supervisor 1 Dashboard</h1>
            <p className="text-sm opacity-90">Welcome, {user?.name}</p>
          </div>
          <Button variant="outline" onClick={handleLogout} className="bg-transparent border-primary-foreground text-primary-foreground hover:bg-primary-foreground hover:text-primary">
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 space-y-8">
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="border-l-4 border-l-accent">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="h-5 w-5 text-accent" />
                New Records
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold text-accent">{newRecords.length}</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-primary">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-primary" />
                Reviewed
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold text-primary">{reviewedRecords.length}</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-yellow-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-yellow-600" />
                Pending
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold text-yellow-600">{pendingRecords.length}</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              My Assigned Records
            </CardTitle>
            <CardDescription>Review and approve audit documents assigned to you</CardDescription>
          </CardHeader>
          <CardContent>
            {myRecords.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Clock className="mx-auto h-12 w-12 mb-4 opacity-50" />
                <p>No records assigned yet</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Document Name</TableHead>
                    <TableHead>Uploaded By</TableHead>
                    <TableHead>Officer Notes</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {myRecords.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell className="font-medium">{record.caseName}</TableCell>
                      <TableCell>{record.createdBy}</TableCell>
                      <TableCell className="max-w-xs truncate">{record.officerNotes}</TableCell>
                      <TableCell>
                        {record.s1Comments ? (
                          <span className="text-green-600 font-medium">Reviewed</span>
                        ) : (
                          <span className="text-yellow-600 font-medium">Pending</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {!record.s1Comments && record.status === 'with_s1' && (
                          <Button size="sm" onClick={() => openReviewDialog(record)}>
                            <CheckCircle className="mr-2 h-4 w-4" />
                            Review
                          </Button>
                        )}
                        {record.s1Comments && (
                          <Button size="sm" variant="outline" onClick={() => openReviewDialog(record)}>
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
            <CardDescription>View the current status of all audit documents across the workflow</CardDescription>
          </CardHeader>
          <CardContent>
            {records.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Clock className="mx-auto h-12 w-12 mb-4 opacity-50" />
                <p>No documents in the system yet</p>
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
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell className="font-medium">{record.caseName}</TableCell>
                      <TableCell>{record.createdBy}</TableCell>
                      <TableCell>{new Date(record.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell>
                        {record.status === 'with_s1' && !record.s1Comments && 'With Supervisor 1'}
                        {record.status === 'with_s2' && !record.s2Comments && 'With Supervisor 2'}
                        {record.status === 'completed' && 'Completed'}
                      </TableCell>
                      <TableCell>
                        {record.status === 'with_s1' && !record.s1Comments && (
                          <span className="text-yellow-600 font-medium">Supervisor 1</span>
                        )}
                        {record.status === 'with_s2' && !record.s2Comments && (
                          <span className="text-yellow-600 font-medium">Supervisor 2</span>
                        )}
                        {record.status === 'completed' && (
                          <span className="text-green-600 font-medium">Completed</span>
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

      <Dialog open={!!selectedRecord} onOpenChange={(open) => !open && setSelectedRecord(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Review Case</DialogTitle>
            <DialogDescription>
              {selectedRecord?.caseName}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {selectedRecord?.documentData && (
              <div>
                <h4 className="font-semibold mb-2">Attached Document:</h4>
                <div className="border rounded-lg p-4 bg-muted/50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">{selectedRecord.documentName}</span>
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = selectedRecord.documentData!;
                        link.download = selectedRecord.documentName || 'document';
                        link.click();
                      }}
                    >
                      Download
                    </Button>
                  </div>
                  {selectedRecord.documentType?.includes('pdf') && (
                    <iframe 
                      src={selectedRecord.documentData} 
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
                {selectedRecord?.officerNotes}
              </p>
            </div>

            <div>
              <h4 className="font-semibold mb-2">Your Comments:</h4>
              <Textarea
                placeholder="Add your review comments..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                rows={4}
                disabled={!!selectedRecord?.s1Comments}
              />
            </div>

            {selectedRecord?.s1Comments && selectedRecord?.s1ReviewedAt && (
              <p className="text-sm text-muted-foreground">
                Reviewed on: {new Date(selectedRecord.s1ReviewedAt).toLocaleString()}
              </p>
            )}
          </div>

          <DialogFooter>
            {!selectedRecord?.s1Comments ? (
              <Button onClick={handleReview}>
                <Send className="mr-2 h-4 w-4" />
                Review & Forward to Supervisor 2
              </Button>
            ) : (
              <Button variant="outline" onClick={() => setSelectedRecord(null)}>
                Close
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Supervisor1;
