import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Login from './Login';

const Index = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check localStorage instead of making API call
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    
    if (token && userData) {
      try {
        const user = JSON.parse(userData);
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
          default:
            // Stay on login page if role is invalid
            setLoading(false);
        }
      } catch (error) {
        console.error('Invalid user data in localStorage:', error);
        setLoading(false);
      }
    } else {
      setLoading(false);
    }
  }, [navigate]);

  if (loading) {
    return <div className="p-6 text-center text-gray-500">Loading...</div>;
  }

  return <Login />;
};

export default Index;