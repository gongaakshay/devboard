import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { Button } from '../components/ui/Button';

export function ProtectedRoute({ children }) {
  const { user, loading, loadError, refresh } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="min-h-full grid place-items-center text-[13px] text-ink-500">Checking session…</div>;
  }
  if (loadError) {
    return (
      <div className="min-h-full grid place-items-center p-6">
        <div className="db-card max-w-sm p-5 text-center space-y-3">
          <p className="text-[13px] text-danger">{loadError}</p>
          <Button onClick={refresh}>Try again</Button>
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}
