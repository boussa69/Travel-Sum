import { useState, useEffect } from 'react';
import './App.css';

export default function App() {
  const [token, setTok] = useState("");
  const [tours, setTours] = useState([]);

  const login = async () => {
    const res = await fetch("/login", {
      method: "POST",
      headers: {"Content-Type":"application/x-www-form-urlencoded"},
      body: new URLSearchParams({username:"admin@example.com", password:"secret"})
    });
    const js = await res.json();
    setTok(js.access_token);
  };

  const fetchTours = async () => {
    const res = await fetch("/api/tours", {
      headers: {Authorization:`Bearer ${token}`}
    });
    const js = await res.json();
    setTours(js);
  };

  useEffect(() => { 
    if(token) fetchTours(); 
  }, [token]);

  if(!token) return (
    <div className="p-4">
      <h1 className="text-xl mb-4">Travel Quote System</h1>
      <button 
        onClick={login}
        className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
      >
        Login
      </button>
    </div>
  );

  return (
    <div className="p-4">
      <h1 className="text-xl mb-4">Tours</h1>
      <table className="border">
        <thead>
          <tr>
            <th className="border px-4 py-2">ID</th>
            <th className="border px-4 py-2">Title</th>
            <th className="border px-4 py-2">Pax</th>
          </tr>
        </thead>
        <tbody>
          {tours.length === 0 ? (
            <tr>
              <td colSpan="3" className="border px-4 py-2 text-center">No tours found</td>
            </tr>
          ) : (
            tours.map(t => (
              <tr key={t.id}>
                <td className="border px-4 py-2">{t.id}</td>
                <td className="border px-4 py-2">{t.title}</td>
                <td className="border px-4 py-2">{t.pax_count}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
