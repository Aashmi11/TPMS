import React, { useState, useEffect } from 'react';
import { Users, Briefcase, CheckCircle, Building2, FileText, Award } from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';

const CARDS = [
  ['students', 'Students', Users], ['companies', 'Companies', Building2], ['jobs', 'Jobs', Briefcase],
  ['applications', 'Applications', FileText], ['placements', 'Placement records', Award], ['placedStudents', 'Placed students', CheckCircle],
];

const AdminDashboard = () => {
  const [stats, setStats] = useState({});
  const [applications, setApplications] = useState([]);

  useEffect(() => {
    Promise.all([api.get('/stats'), api.get('/applications')])
      .then(([statsRes, appsRes]) => {
        setStats(statsRes.data);
        setApplications(appsRes.data);
      })
      .catch(() => toast.error('Failed to load dashboard'));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {CARDS.map(([key, label, Icon]) => (
          <div key={key} className="card p-6 flex items-center space-x-4">
            <div className="p-3 rounded-full bg-primary-100 text-primary-600"><Icon size={24} /></div>
            <div>
              <p className="text-sm font-medium text-gray-500">{label}</p>
              <p className="text-2xl font-semibold text-gray-900">{stats[key] ?? '...'}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="card overflow-x-auto">
        <h2 className="p-6 text-lg font-medium text-gray-900">Recent Applications</h2>
        <table className="w-full text-left text-sm text-gray-500">
          <thead className="text-xs text-gray-700 uppercase bg-gray-50">
            <tr>{['Student', 'Job', 'Company', 'Status'].map((h) => <th key={h} className="px-6 py-3">{h}</th>)}</tr>
          </thead>
          <tbody>
            {applications.slice(0, 8).map((app) => (
              <tr key={app._id} className="border-b">
                <td className="px-6 py-4 font-medium text-gray-900">{app.student?.name}</td>
                <td className="px-6 py-4">{app.job?.title}</td>
                <td className="px-6 py-4">{app.job?.company?.name}</td>
                <td className="px-6 py-4 capitalize">{app.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminDashboard;
