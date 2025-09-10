import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';

function Login({ onLogin }) {
  const [formData, setFormData] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    console.log('Sending login request:', formData); // Debug
    try {
      const response = await fetch('http://localhost:5001/api/patients/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.log('Login error response:', errorData); // Debug
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      console.log('Login response:', data); // Debug

      if (data.user && data.token) {
        localStorage.setItem('token', data.token); // เก็บ token
        localStorage.setItem('user', JSON.stringify(data.user)); // เก็บ user
        console.log('Token stored:', data.token); // Debug
        console.log('User stored:', data.user); // Debug
        onLogin(data.user, data.token); // ส่ง user และ token ไป App.js

        // เพิ่ม delay เพื่อให้แน่ใจว่า localStorage ตั้งค่าเสร็จ
        setTimeout(() => {
          // Navigate ตาม role (ใช้ lowercase เพื่อ match กับ schema)
          switch (data.user.role.toLowerCase()) {
            case 'admin':
              navigate('/admin-dashboard');
              break;
            case 'doctor':
              navigate('/doctor-dashboard');
              break;
            case 'staff':
              navigate('/staff-dashboard');
              break;
            default:
              navigate('/patient-dashboard');
          }
        }, 100); // Delay 100ms
      } else {
        setError(data.error || 'Login failed. Please check your username or password.');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError(err.message || 'Network error or server unavailable. Please try again.');
    }
  };

  return (
    <div className="max-w-md mx-auto mt-10 p-6 bg-white rounded shadow">
      <h2 className="text-2xl font-bold mb-4">Login</h2>
      {error && <p className="text-red-500 mb-4">{error}</p>}
      <form onSubmit={handleSubmit}>
        <input
          type="text"
          name="username"
          value={formData.username}
          onChange={handleChange}
          placeholder="Username"
          className="w-full p-2 border rounded mb-4"
          required
        />
        <input
          type="password"
          name="password"
          value={formData.password}
          onChange={handleChange}
          placeholder="Password"
          className="w-full p-2 border rounded mb-4"
          required
        />
        <button type="submit" className="w-full bg-blue-500 text-white p-2 rounded">
          Login
        </button>
        <p className="mt-4 text-center">
          Don't have an account? <Link to="/register" className="text-blue-500">Sign Up</Link>
        </p>
      </form>
    </div>
  );
}

export default Login;