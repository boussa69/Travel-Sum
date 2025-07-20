import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import DayPlanner from '../components/DayPlanner';
import SidebarCost from '../components/SidebarCost';

function TourDetail() {
  const { id } = useParams();
  const [tour, setTour] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshCount, setRefreshCount] = useState(0);

  // Access token from local storage
  const token = localStorage.getItem('token');

  useEffect(() => {
    const fetchTour = async () => {
      try {
        setLoading(true);
        const response = await axios.get(`/api/v1/tours/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setTour(response.data);
        setError(null);
      } catch (err) {
        console.error('Error fetching tour details:', err);
        setError('Failed to load tour details. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    if (token && id) {
      fetchTour();
    }
  }, [id, token]);

  const handlePlannerChange = () => {
    // Increment refresh count to trigger cost sidebar to refresh
    setRefreshCount(prev => prev + 1);
  };

  if (!token) {
    return <div className="alert alert-warning">Please log in to view tour details.</div>;
  }

  if (loading) {
    return <div>Loading tour details...</div>;
  }

  if (error) {
    return <div className="alert alert-danger">{error}</div>;
  }

  if (!tour) {
    return <div className="alert alert-warning">Tour not found.</div>;
  }

  return (
    <div>
      <h1 className="mb-4">{tour.title}</h1>
      <div className="mb-3">
        <span className="badge bg-info me-2">{tour.pax_count} Passengers</span>
        <span className="badge bg-secondary">{(tour.margin_pct * 100).toFixed(1)}% Margin</span>
      </div>

      <div className="row">
        <div className="col">
          <div className="card mb-4">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h5 className="mb-0">Day Planner</h5>
              <a href="/tours" className="btn btn-sm btn-outline-secondary">Back to Tours</a>
            </div>
            <div className="card-body">
              <div className="d-flex">
                <div className="flex-grow-1">
                  <DayPlanner 
                    tourId={id} 
                    token={token} 
                    onChanged={handlePlannerChange}
                  />
                </div>
                <div className="ms-3">
                  <SidebarCost 
                    tourId={id} 
                    token={token} 
                    key={refreshCount} // Force refresh when planner changes
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TourDetail;