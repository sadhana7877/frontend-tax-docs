import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getCurrentUser, clearCurrentUser, getRecords, addRecord, updateRecord, type AuditRecord } from '@/lib/storage';
import { LogOut, Upload, FileText, Clock, ClipboardList, CheckCircle2, BarChart3 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const Officer = () => {
  const [user, setUser] = useState(getCurrentUser());
  const [audits, setAudits] = useState<AuditRecord[]>([]);
  const [myAssignedAudits, setMyAssignedAudits] = useState<AuditRecord[]>([]);
  const [caseName, setCaseName] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [assessmentYear, setAssessmentYear] = useState('');
  const [caseNo, setCaseNo] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [reviewingCase, setReviewingCase] = useState<AuditRecord | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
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

  const handleLogout = () => {
    clearCurrentUser();
    navigate('/');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const MAX_SIZE = 3 * 1024 * 1024; // 3MB limit to ensure reliable storage
    if (f.size > MAX_SIZE) {
      toast({
        title: "File too large",
        description: "Please upload a file under 3MB for inline viewing.",
        variant: "destructive",
      });
      const input = document.getElementById('file-upload') as HTMLInputElement | null;
      if (input) input.value = '';
      setFile(null);
      return;
    }
    setFile(f);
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

    let documentData = '';
    let documentName = '';
    let documentType = '';

    if (file) {
      // Convert file to base64
      const reader = new FileReader();
      const filePromise = new Promise<string>((resolve) => {
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.readAsDataURL(file);
      });
      documentData = await filePromise;
      documentName = file.name;
      documentType = file.type;
    }

    const newRecord: AuditRecord = {
      id: Date.now().toString(),
      caseName: caseName.trim(),
      panNumber: panNumber.trim(),
      assessmentYear,
      caseNo: caseNo.trim(),
      documentUrl: file ? URL.createObjectURL(file) : '',
      documentData,
      documentName,
      documentType,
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

    // Reset form
    setCaseName('');
    setPanNumber('');
    setAssessmentYear('');
    setCaseNo('');
    setFile(null);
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

  // Unit-wide stats for dashboard
  const officerReviewedAudits = audits.filter(a => a.officerReviewedAt);
  const officerNewAudits = audits.filter(a => !a.officerReviewedAt);
  const s1ReviewedAudits = audits.filter(a => a.s1Comments);
  const s1NewAudits = audits.filter(a => a.status === 'with_s1' && !a.s1Comments);
  const s2ReviewedAudits = audits.filter(a => a.s2Comments);
  const s2NewAudits = audits.filter(a => a.status === 'with_s2' && !a.s2Comments);

  const pendingAudits = audits.filter(a => a.status === 'pending_with_officer');
  const reviewedAudits = audits.filter(a => a.status !== 'pending_with_officer' && a.status !== 'completed');
  const newAudits = audits.filter(a => !a.officerReviewedAt);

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
          <Card className="border-l-4 border-l-yellow-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="h-5 w-5 text-yellow-600" />
                Pending Audits
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold text-yellow-600">{pendingAudits.length}</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-primary">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                Reviewed Audits
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold text-primary">{reviewedAudits.length}</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-accent">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-accent" />
                New Audits
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold text-accent">{newAudits.length}</p>
            </CardContent>
          </Card>
        </div>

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
                <Label htmlFor="file-upload">Audit Documents</Label>
                <Input
                  id="file-upload"
                  type="file"
                  onChange={handleFileChange}
                  accept=".pdf,.doc,.docx"
                />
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
              
              {reviewingCase.documentData && (
                <div className="space-y-2">
                  <Label>Attached Document</Label>
                  <div className="border rounded-lg p-4 bg-muted/50">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium">{reviewingCase.documentName}</span>
                      <div className="flex items-center gap-2">
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => window.open(reviewingCase.documentData!, '_blank')}
                        >
                          Open in new tab
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => {
                            const link = document.createElement('a');
                            link.href = reviewingCase.documentData!;
                            link.download = reviewingCase.documentName || 'document';
                            link.click();
                          }}
                        >
                          Download
                        </Button>
                      </div>
                    </div>
                    {reviewingCase.documentType?.includes('pdf') && (
                      <embed 
                        src={reviewingCase.documentData} 
                        type="application/pdf"
                        className="w-full h-96 border rounded"
                        title="Document Preview"
                      />
                    )}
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

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              All Audits Status
            </CardTitle>
            <CardDescription>View the current status of all audit documents across the workflow</CardDescription>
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
                  {audits.map((audit) => (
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
    </div>
  );
};

export default Officer;
