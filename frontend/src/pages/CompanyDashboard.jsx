import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';

const CompanyDashboard = () => {
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);

  useEffect(() => {
    Promise.all([api.get('/jobs'), api.get('/applications/company')])
      .then(([jobsRes, appsRes]) => {
        setJobs(jobsRes.data);
        setApplications(appsRes.data);
      })
      .catch(() => toast.error('Failed to load dashboard'));
  }, []);

  const removeJob = async (id) => {
    if (!window.confirm('Delete this job and all its applications?')) return;
    try {
      await api.delete(`/jobs/${id}`);
      setJobs((list) => list.filter((job) => job._id !== id));
      setApplications((list) => list.filter((app) => app.job?._id !== id));
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to delete job');
    }
  };

  const cards = [
    ['Job postings', jobs.length],
    ['Applicants', applications.length],
    ['Shortlisted', applications.filter((app) => app.status === 'shortlisted').length],
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Company Dashboard</h1>
        <Link to="/company/post-job" className="btn-primary">Post New Job</Link>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {cards.map(([label, value]) => (
          <div key={label} className="card p-6">
            <p className="text-sm font-medium text-gray-500">{label}</p>
            <p className="text-2xl font-semibold text-gray-900">{value}</p>
          </div>
        ))}
      </div>
      <div className="card overflow-x-auto">
        <div className="p-6 flex justify-between">
          <h2 className="text-lg font-medium text-gray-900">Your Jobs</h2>
          <Link to="/company/applicants" className="text-primary-600 font-medium">Review applicants</Link>
        </div>
        <table className="w-full text-left text-sm text-gray-500">
          <thead className="text-xs text-gray-700 uppercase bg-gray-50">
            <tr>{['Job', 'Location', 'Applicants', 'Deadline', ''].map((h) => <th key={h} className="px-6 py-3">{h}</th>)}</tr>
          </thead>
          <tbody>
            {jobs.map((job) => (
              <tr key={job._id} className="border-b">
                <td className="px-6 py-4 font-medium text-gray-900">{job.title}</td>
                <td className="px-6 py-4">{job.location}</td>
                <td className="px-6 py-4">{applications.filter((app) => app.job?._id === job._id).length}</td>
                <td className="px-6 py-4">{job.deadline ? new Date(job.deadline).toLocaleDateString() : 'None'}</td>
                <td className="px-6 py-4">
                  <button aria-label={`Delete ${job.title}`} onClick={() => removeJob(job._id)} className="text-red-600"><Trash2 size={18} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CompanyDashboard;
