import { Link, Outlet } from 'react-router-dom';
import { SectionErrorBoundary } from './SectionErrorBoundary';
import ChatWidget from './ChatWidget';

export default function Layout() {
  // TODO: Replace with actual authentication state from auth store
  const isAuthenticated = false;

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-center h-16">
            <Link to="/" className="text-2xl font-bold text-blue-600">
              Travel India AI
            </Link>
            <div className="flex items-center gap-6">
              <Link to="/search" className="text-gray-700 hover:text-blue-600 transition-colors">
                Search
              </Link>
              {isAuthenticated ? (
                <>
                  <Link
                    to="/dashboard"
                    className="text-gray-700 hover:text-blue-600 transition-colors"
                  >
                    Dashboard
                  </Link>
                  <button className="text-gray-700 hover:text-blue-600 transition-colors">
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="text-gray-700 hover:text-blue-600 transition-colors">
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>
      <main>
        <Outlet />
      </main>
      
      {/* Floating Chat Widget */}
      <SectionErrorBoundary sectionName="Chat Assistant">
        <ChatWidget />
      </SectionErrorBoundary>
    </div>
  );
}
