import { Outlet, Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";

function Layout() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Check authentication status on component mount and when localStorage changes
    const checkAuth = () => {
      const token = localStorage.getItem('token');
      setIsLoggedIn(!!token);
    };

    checkAuth();
    window.addEventListener('storage', checkAuth);
    
    return () => {
      window.removeEventListener('storage', checkAuth);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    setIsLoggedIn(false);
    navigate('/');
  };

  return (
    <div className="container-fluid">
      <nav className="navbar navbar-expand-lg navbar-dark bg-dark mb-4">
        <div className="container-fluid">
          <Link className="navbar-brand" to="/">Travel Quote System</Link>
          <button 
            className="navbar-toggler" 
            type="button" 
            data-bs-toggle="collapse" 
            data-bs-target="#navbarNav"
          >
            <span className="navbar-toggler-icon"></span>
          </button>
          <div className="collapse navbar-collapse" id="navbarNav">
            <ul className="navbar-nav me-auto">
              {isLoggedIn && (
                <>
                  <li className="nav-item">
                    <Link className="nav-link" to="/tours">Tours</Link>
                  </li>
                  <li className="nav-item">
                    <Link className="nav-link" to="/quotes">Quotes</Link>
                  </li>
                </>
              )}
            </ul>
            <div className="d-flex">
              {isLoggedIn ? (
                <button 
                  className="btn btn-outline-light" 
                  onClick={handleLogout}
                >
                  Logout
                </button>
              ) : (
                <Link className="btn btn-outline-light" to="/login">
                  Login
                </Link>
              )}
            </div>
          </div>
        </div>
      </nav>
      
      <main className="container">
        <Outlet />
      </main>
      
      <footer className="mt-5 p-4 text-center border-top">
        <p>&copy; {new Date().getFullYear()} Travel Quote System</p>
      </footer>
    </div>
  );
}

export default Layout;