import { Link } from 'react-router-dom';

function Home() {
  const isLoggedIn = localStorage.getItem('token');

  return (
    <div className="px-4 py-5 my-5 text-center">
      <h1 className="display-5 fw-bold">Travel Quote System</h1>
      <div className="col-lg-6 mx-auto">
        <p className="lead mb-4">
          Create and manage transportation quotes based on routes and vehicle types.
          Streamline your travel planning process with our comprehensive quote management system.
        </p>
        <div className="d-grid gap-2 d-sm-flex justify-content-sm-center">
          {isLoggedIn ? (
            <>
              <Link to="/tours" className="btn btn-primary btn-lg px-4 gap-3">
                View Tours
              </Link>
              <Link to="/quotes" className="btn btn-outline-secondary btn-lg px-4">
                Manage Quotes
              </Link>
            </>
          ) : (
            <Link to="/login" className="btn btn-primary btn-lg px-4 gap-3">
              Login to Get Started
            </Link>
          )}
        </div>
      </div>
      
      <div className="row mt-5">
        <div className="col-md-4">
          <div className="card mb-4">
            <div className="card-body">
              <h3 className="card-title h5">Create Tours</h3>
              <p className="card-text">Build multi-city itineraries with customizable segments and pricing.</p>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card mb-4">
            <div className="card-body">
              <h3 className="card-title h5">Vehicle Selection</h3>
              <p className="card-text">Automatic vehicle selection based on passenger count and optimal pricing.</p>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card mb-4">
            <div className="card-body">
              <h3 className="card-title h5">Export Quotes</h3>
              <p className="card-text">Generate professional PDF quotes ready to share with your clients.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Home;