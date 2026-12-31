import React, { useState, useEffect } from 'react';
import { Trash2 } from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';

const EMPTY = { student: '', company: '', role: '', salary: '' };
const fail = (error) => toast.error(error.response?.data?.error || 'Something went wrong');

const AdminPlacements = () => {
  const [placements, setPlacements] = useState([]);
  const [students, setStudents] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [form, setForm] = useState(EMPTY);

  useEffect(() => {
    Promise.all([api.get('/placements'), api.get('/users'), api.get('/companies')])
      .then(([placementsRes, usersRes, companiesRes]) => {
        setPlacements(placementsRes.data);
        setStudents(usersRes.data.filter((user) => user.role === 'student'));
        setCompanies(companiesRes.data);
      })
      .catch(fail);
  }, []);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const add = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/placements', form);
      setPlacements((list) => [res.data, ...list]);
      setForm(EMPTY);
      toast.success('Placement added');
    } catch (error) { fail(error); }
  };

  const setStatus = async (id, status) => {
    try {
      const res = await api.put(`/placements/${id}`, { status });
      setPlacements((list) => list.map((item) => (item._id === id ? res.data : item)));
    } catch (error) { fail(error); }
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this placement record?')) return;
    try {
      await api.delete(`/placements/${id}`);
      setPlacements((list) => list.filter((item) => item._id !== id));
    } catch (error) { fail(error); }
  };

  const picker = (name, label, options) => (
    <select name={name} aria-label={label} required value={form[name]} onChange={change} className="input-field">
      <option value="">{label}</option>
      {options.map((option) => <option key={option._id} value={option._id}>{option.name}</option>)}
    </select>
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Placements</h1>
      <form onSubmit={add} className="card p-6 grid grid-cols-1 md:grid-cols-5 gap-4">
        {picker('student', 'Student', students)}
        {picker('company', 'Company', companies)}
        <input name="role" required placeholder="Role" value={form.role} onChange={change} className="input-field" />
        <input name="salary" required type="number" min="0" placeholder="Salary per year" value={form.salary} onChange={change} className="input-field" />
        <button type="submit" className="btn-primary">Add</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm text-gray-500">
          <thead className="text-xs text-gray-700 uppercase bg-gray-50">
            <tr>{['Student', 'Company', 'Role', 'Salary', 'Status', ''].map((h) => <th key={h} className="px-6 py-3">{h}</th>)}</tr>
          </thead>
          <tbody>
            {placements.map((item) => (
              <tr key={item._id} className="border-b">
                <td className="px-6 py-4 font-medium text-gray-900">{item.student?.name}</td>
                <td className="px-6 py-4">{item.company?.name}</td>
                <td className="px-6 py-4">{item.role}</td>
                <td className="px-6 py-4">{item.salary?.toLocaleString('en-IN')}</td>
                <td className="px-6 py-4">
                  <select aria-label="Status" value={item.status} onChange={(e) => setStatus(item._id, e.target.value)}>
                    {['offered', 'accepted', 'rejected'].map((status) => <option key={status}>{status}</option>)}
                  </select>
                </td>
                <td className="px-6 py-4">
                  <button aria-label="Delete placement" onClick={() => remove(item._id)} className="text-red-600"><Trash2 size={18} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminPlacements;
