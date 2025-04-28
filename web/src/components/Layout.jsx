import { Outlet, Link } from "react-router-dom";

function Layout() {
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
            <ul className="navbar-nav">
              <li className="nav-item">
                <Link className="nav-link" to="/tours">Tours</Link>
              </li>
              <li className="nav-item">
                <Link className="nav-link" to="/quotes">Quotes</Link>
              </li>
            </ul>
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