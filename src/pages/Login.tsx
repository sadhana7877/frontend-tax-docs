import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Shield } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import api from '@/lib/api';

// --- Type Definitions ---
type Unit = { id: number; name: string; description?: string };
type User = { id: number; role: string; username: string; unit_id: number; name: string };


// --- Login Component ---
const Login = (): JSX.Element => {
  const [units, setUnits] = useState<Unit[]>([]);
  const [roles, setRoles] = useState<string[]>([]);
  const [unit, setUnit] = useState('');
  const [role, setRole] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  // Effect to fetch available units from REAL API
  useEffect(() => {
    const fetchUnits = async () => {
      try {
        const res = await api.get<Unit[]>('/api/units/');
        setUnits(Array.isArray(res.data) ? res.data : []);
      } catch (err: any) {
        toast({
          title: 'Failed to load units',
          description: err?.response?.data?.detail ?? err?.message,
          variant: 'destructive',
        });
      }
    };
    fetchUnits();
  }, [toast]);

  // Effect to fetch roles based on selected unit from REAL API
  useEffect(() => {
    const fetchRoles = async () => {
      if (!unit) {
        setRoles([]);
        setRole('');
        return;
      }
      try {
        const res = await api.get(`/api/units/${unit}/available-roles`);
        const data = res.data;
        
        const rawRoles = (() => {
          if (typeof data !== 'object' || data === null) return [];
          const key = ['available_roles', 'availableRoles', 'roles'].find(k => k in data);
          const raw = key ? (data as any)[key] : [];
          return Array.isArray(raw)
            ? raw.map((r: any) => (typeof r === 'string' ? r : r?.name ?? '')).filter(Boolean)
            : [];
        })();

        setRoles(rawRoles);
        setRole(rawRoles.includes(role) ? role : '');
      } catch {
        setRoles([]);
        setRole('');
        toast({
          title: 'Failed to load roles',
          description: 'Could not fetch roles for selected unit',
          variant: 'destructive',
        });
      }
    };
    fetchRoles();
  }, [unit, role, toast]);

  // --- FIXED Login Handler: VERIFIES credentials match selected unit/role ---
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!unit || !role || !username || !password) {
      toast({
        title: 'Missing fields',
        description: 'Please select unit, role, enter username and password',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      console.log('Attempting login with:', { username, unit, role });

      // REAL API CALL: Login to get token
      const loginRes = await api.post('/api/auth/login', { username, password });
      const data = loginRes.data;
      console.log('Login response data:', data);

      const token = data.access_token;
      if (!token) {
        toast({
          title: 'Login failed',
          description: 'No token returned from server',
          variant: 'destructive',
        });
        setLoading(false);
        return;
      }

      // ✅ CRITICAL CHECK: Verify the user's REAL unit/role matches selected unit/role
      const realUnitId = data.unit_id;
      const realRole = data.role;
      const selectedUnitId = parseInt(unit);
      
      console.log('Verifying credentials:', {
        selectedUnit: selectedUnitId,
        selectedRole: role,
        realUnit: realUnitId,
        realRole: realRole
      });

      // 🔒 SECURITY CHECK: Only allow login if REAL credentials match selected unit/role
      if (realUnitId !== selectedUnitId || realRole !== role) {
        toast({
          title: 'Access Denied',
          description: 'Your credentials do not match the selected unit and role',
          variant: 'destructive',
        });
        setLoading(false);
        return;
      }

      // Create user data from REAL API response
      const userData: User = {
        id: data.user_id,
        username: data.username,
        role: data.role,
        unit_id: data.unit_id,
        name: data.username
      };
      
      console.log('User data to save:', userData);

      // Save token and user data to localStorage
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(userData));
      console.log('Saved token and user data to localStorage');

      // Show success message
      toast({ 
        title: 'Login successful',
        description: `Welcome, ${userData.name}! Redirecting...`
      });

      // ✅ PROPER REDIRECT BASED ON REAL API ROLE
      console.log('Redirecting based on role:', userData.role);
      
      if (userData.role.toLowerCase().includes('officer')) {
        console.log('Navigating to /officer');
        navigate('/officer', { replace: true });
      } else if (userData.role.toLowerCase().includes('supervisor1') || userData.role.toLowerCase().includes('supervisor 1')) {
        console.log('Navigating to /supervisor1');
        navigate('/supervisor1', { replace: true });
      } else if (userData.role.toLowerCase().includes('supervisor2') || userData.role.toLowerCase().includes('supervisor 2')) {
        console.log('Navigating to /supervisor2');
        navigate('/supervisor2', { replace: true });
      } else {
        console.log('Unknown role, navigating to home');
        navigate('/', { replace: true });
      }

    } catch (err: any) {
      console.error('Login error:', err);
      const detail = err?.response?.data?.detail ?? err?.message;
      toast({
        title: 'Login failed',
        description: detail || 'Invalid username or password',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  // --- JSX Render ---
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-accent/5 p-4">
      <Card className="w-full max-w-md shadow-lg border-2">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 bg-primary rounded-full flex items-center justify-center">
            <Shield className="w-10 h-10 text-primary-foreground" />
          </div>
          <div>
            <CardTitle className="text-2xl font-bold">Income Tax Department</CardTitle>
            <CardDescription className="text-base mt-2">Audit Management System</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            {/* Unit Selection */}
            <div className="space-y-2">
              <Label htmlFor="unit">Unit</Label>
              <Select value={unit} onValueChange={setUnit} required>
                <SelectTrigger id="unit">
                  <SelectValue placeholder="Select unit" />
                </SelectTrigger>
                <SelectContent>
                  {units.map(u => (
                    <SelectItem key={u.id} value={u.id.toString()} className="whitespace-normal">
                      {u.name} {u.description ? `– ${u.description}` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Role Selection */}
            <div className="space-y-2">
              <Label htmlFor="role">Role</Label>
              <Select value={role} onValueChange={setRole} required disabled={roles.length === 0}>
                <SelectTrigger id="role">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map(r => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Username Input */}
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                type="text"
                placeholder="Enter your username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            {/* Password Input */}
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            {/* Sign In Button */}
            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading ? 'Please wait...' : 'Sign In'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default Login;