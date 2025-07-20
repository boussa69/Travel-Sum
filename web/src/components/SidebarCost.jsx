import { useEffect, useState } from 'react';

export default function SidebarCost({ tourId, token }) {
  const [fig, setFig] = useState({ net_pp: 0, sell_pp: 0 });
  
  const fetchCost = () => fetch(`/api/v1/tours/${tourId}/draft`, {
    headers: { Authorization: `Bearer ${token}` }
  })
    .then(r => r.json())
    .then(setFig);
    
  useEffect(() => { fetchCost() }, []);
  
  return (
    <div style={{ border: '1px solid #999', padding: 10, minWidth: 180 }}>
      <h4>Cost</h4>
      <p>Net € pp: {fig.net_pp}</p>
      <p><strong>Sell € pp: {fig.sell_pp}</strong></p>
      <button onClick={fetchCost} className="btn btn-sm btn-outline-secondary">Refresh</button>
    </div>
  );
}