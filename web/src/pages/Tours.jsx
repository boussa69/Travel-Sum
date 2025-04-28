import { useState, useEffect } from 'react';
import axios from 'axios';

function Tours() {
  const [tours, setTours] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [newTour, setNewTour] = useState({
    title: '',
    pax_count: 2,
    margin_pct: 0.18
  });

  // Access token from local storage
  const token = localStorage.getItem('token');

  useEffect(() => {
    fetchTours();
  }, []);

  const fetchTours = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/tours', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTours(response.data);
      setError(null);
    } catch (err) {
      console.error('Error fetching tours:', err);
      setError('Failed to load tours. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewTour({
      ...newTour,
      [name]: name === 'pax_count' ? parseInt(value, 10) : 
              name === 'margin_pct' ? parseFloat(value) : value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post('/api/tours', newTour, {
        headers: { Authorization: `Bearer ${token}` }
      });
      // Reset form
      setNewTour({
        title: '',
        pax_count: 2,
        margin_pct: 0.18
      });
      // Refresh tour list
      fetchTours();
    } catch (err) {
      console.error('Error creating tour:', err);
      setError('Failed to create tour. Please try again.');
    }
  };

  if (!token) {
    return <div className="alert alert-warning">Please log in to view tours.</div>;
  }

  return (
    <div>
      <h1 className="mb-4">Tours</h1>
      
      {error && <div className="alert alert-danger">{error}</div>}
      
      <div className="card mb-4">
        <div className="card-header">
          <h5 className="mb-0">Create New Tour</h5>
        </div>
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label htmlFor="title" className="form-label">Tour Title</label>
              <input
                type="text"
                className="form-control"
                id="title"
                name="title"
                value={newTour.title}
                onChange={handleInputChange}
                required
              />
            </div>
            <div className="mb-3">
              <label htmlFor="pax_count" className="form-label">Number of Passengers</label>
              <input
                type="number"
                className="form-control"
                id="pax_count"
                name="pax_count"
                min="1"
                value={newTour.pax_count}
                onChange={handleInputChange}
                required
              />
            </div>
            <div className="mb-3">
              <label htmlFor="margin_pct" className="form-label">Margin Percentage</label>
              <input
                type="number"
                className="form-control"
                id="margin_pct"
                name="margin_pct"
                step="0.01"
                min="0"
                max="1"
                value={newTour.margin_pct}
                onChange={handleInputChange}
              />
              <div className="form-text">Enter decimal value (e.g., 0.18 for 18%)</div>
            </div>
            <button type="submit" className="btn btn-primary">Create Tour</button>
          </form>
        </div>
      </div>
      
      <div className="card">
        <div className="card-header">
          <h5 className="mb-0">Your Tours</h5>
        </div>
        <div className="card-body">
          {loading ? (
            <p>Loading tours...</p>
          ) : tours.length === 0 ? (
            <p>No tours found. Create your first tour above.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-striped">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Title</th>
                    <th>Passengers</th>
                    <th>Margin</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tours.map(tour => (
                    <tr key={tour.id}>
                      <td>{tour.id}</td>
                      <td>{tour.title}</td>
                      <td>{tour.pax_count}</td>
                      <td>{(tour.margin_pct * 100).toFixed(1)}%</td>
                      <td>
                        <button 
                          className="btn btn-sm btn-outline-primary me-2"
                          onClick={() => window.location.href = `/tour/${tour.id}`}
                        >
                          View Details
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

export default Tours;