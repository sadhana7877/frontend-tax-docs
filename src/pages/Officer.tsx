import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { getCurrentUser, clearCurrentUser, getRecords, addRecord, type AuditRecord } from '@/lib/storage';
import { LogOut, Upload, FileText, Clock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const Officer = () => {
  const [user, setUser] = useState(getCurrentUser());
  const [records, setRecords] = useState<AuditRecord[]>([]);
  const [documentName, setDocumentName] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (!user || user.role !== 'officer') {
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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      if (!documentName) {
        setDocumentName(e.target.files[0].name);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!documentName.trim() || !notes.trim()) {
      toast({
        title: "Error",
        description: "Please fill in all fields",
        variant: "destructive"
      });
      return;
    }

    const newRecord: AuditRecord = {
      id: Date.now().toString(),
      documentName: documentName.trim(),
      documentUrl: file ? URL.createObjectURL(file) : '',
      uploadedBy: user?.name || 'Officer',
      uploadedAt: new Date().toISOString(),
      status: 'with_s1',
      officerNotes: notes.trim()
    };

    addRecord(newRecord);
    loadRecords();

    toast({
      title: "Success",
      description: "Document uploaded and sent to Supervisor 1"
    });

    // Reset form
    setDocumentName('');
    setNotes('');
    setFile(null);
    const fileInput = document.getElementById('file-upload') as HTMLInputElement;
    if (fileInput) fileInput.value = '';
  };

  const getStatusBadge = (status: AuditRecord['status']) => {
    const variants = {
      pending: 'secondary',
      with_s1: 'default',
      with_s2: 'default',
      completed: 'outline'
    } as const;

    const labels = {
      pending: 'Pending',
      with_s1: 'With Supervisor 1',
      with_s2: 'With Supervisor 2',
      completed: 'Completed'
    };

    return <Badge variant={variants[status]}>{labels[status]}</Badge>;
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Officer Dashboard</h1>
            <p className="text-sm opacity-90">Welcome, {user?.name}</p>
          </div>
          <Button variant="outline" onClick={handleLogout} className="bg-transparent border-primary-foreground text-primary-foreground hover:bg-primary-foreground hover:text-primary">
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 space-y-8">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Upload New Document
            </CardTitle>
            <CardDescription>Upload audit documents and add your notes</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="document-name">Document Name</Label>
                  <Input
                    id="document-name"
                    placeholder="Enter document name"
                    value={documentName}
                    onChange={(e) => setDocumentName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="file-upload">Upload File</Label>
                  <Input
                    id="file-upload"
                    type="file"
                    onChange={handleFileChange}
                    accept=".pdf,.doc,.docx"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Audit Notes</Label>
                <Textarea
                  id="notes"
                  placeholder="Enter your audit notes and observations..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={4}
                  required
                />
              </div>

              <Button type="submit" className="w-full md:w-auto">
                <Upload className="mr-2 h-4 w-4" />
                Upload & Send to Supervisor 1
              </Button>
            </form>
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
                    <TableHead>Document Name</TableHead>
                    <TableHead>Uploaded By</TableHead>
                    <TableHead>Uploaded At</TableHead>
                    <TableHead>Current Status</TableHead>
                    <TableHead>Pending With</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell className="font-medium">{record.documentName}</TableCell>
                      <TableCell>{record.uploadedBy}</TableCell>
                      <TableCell>{new Date(record.uploadedAt).toLocaleDateString()}</TableCell>
                      <TableCell>{getStatusBadge(record.status)}</TableCell>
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
    </div>
  );
};

export default Officer;
