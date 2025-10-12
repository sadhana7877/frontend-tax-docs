import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUser } from '@/lib/storage';
import Login from './Login';

const Index = () => {
  const navigate = useNavigate();
  const user = getCurrentUser();

  useEffect(() => {
    if (user) {
      switch (user.role) {
        case 'officer':
          navigate('/officer');
          break;
        case 'supervisor1':
          navigate('/supervisor1');
          break;
        case 'supervisor2':
          navigate('/supervisor2');
          break;
      }
    }
  }, [user, navigate]);

  return <Login />;
};

export default Index;
