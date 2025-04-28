import { useState, useEffect } from 'react';
import axios from 'axios';

function Quotes() {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Access token from local storage
  const token = localStorage.getItem('token');

  useEffect(() => {
    if (token) {
      fetchQuotes();
    }
  }, [token]);

  const fetchQuotes = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/quotes', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setQuotes(response.data);
      setError(null);
    } catch (err) {
      console.error('Error fetching quotes:', err);
      setError('Failed to load quotes. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'EUR'
    }).format(price);
  };

  const getStatusBadge = (status) => {
    const badges = {
      pending: 'bg-warning',
      confirmed: 'bg-success',
      cancelled: 'bg-danger'
    };
    return (
      <span className={`badge ${badges[status] || 'bg-secondary'}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  if (!token) {
    return <div className="alert alert-warning">Please log in to view quotes.</div>;
  }

  return (
    <div>
      <h1 className="mb-4">Quotes</h1>
      
      {error && <div className="alert alert-danger">{error}</div>}
      
      <div className="card">
        <div className="card-header d-flex justify-content-between align-items-center">
          <h5 className="mb-0">Quote List</h5>
          <a href="/quotes/new" className="btn btn-sm btn-primary">Create New Quote</a>
        </div>
        <div className="card-body">
          {loading ? (
            <p>Loading quotes...</p>
          ) : quotes.length === 0 ? (
            <p>No quotes found. Create your first quote to get started.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-striped">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Customer</th>
                    <th>Travel Date</th>
                    <th>Pax</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {quotes.map(quote => (
                    <tr key={quote.id}>
                      <td>{quote.id}</td>
                      <td>{quote.customer_name}</td>
                      <td>{formatDate(quote.travel_date)}</td>
                      <td>{quote.pax_count}</td>
                      <td>{formatPrice(quote.total_price)}</td>
                      <td>{getStatusBadge(quote.status)}</td>
                      <td>
                        <button 
                          className="btn btn-sm btn-outline-primary me-2"
                          onClick={() => window.location.href = `/quote/${quote.id}`}
                        >
                          View
                        </button>
                        <button 
                          className="btn btn-sm btn-outline-success me-2"
                          onClick={() => window.location.href = `/api/quotes/${quote.id}/pdf`}
                        >
                          PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Quotes;