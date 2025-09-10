require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const jwt = require('jsonwebtoken');
const patientRoutes = require('./routes/patientRoutes');

const app = express();
const prisma = new PrismaClient();
const SECRET_KEY = process.env.SECRET_KEY || 'your-secret-key';

// Middleware
app.use(cors({ 
  origin: 'http://localhost:3000', 
  credentials: true 
}));
app.use(express.json());

// Authentication middleware
const auth = async (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  console.log(`Auth middleware - Path: ${req.path}, Received token: ${token}`); // Debug
  if (!token) return res.status(401).json({ error: 'Unauthorized: No token provided' });
  try {
    const decoded = jwt.verify(token, SECRET_KEY);
    req.user = decoded; // { id, role }
    next();
  } catch (error) {
    console.error('Token verification error:', error);
    res.status(401).json({ error: 'Invalid token' });
  }
};

// Role check middleware
const checkRole = (roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Forbidden: Insufficient role' });
  next();
};

// Routes
app.use('/api/patients', (req, res, next) => {
  if (['/login', '/register'].includes(req.path)) {
    console.log(`Public endpoint accessed: ${req.path}`); // Debug
    return next(); // ข้าม auth สำหรับ /login และ /register
  }
  return auth(req, res, () => checkRole(['patient', 'admin', 'doctor', 'staff'])(req, res, next));
}, patientRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal server error', details: err.message });
});

// Server
const PORT = 5001;
app.listen(PORT, async () => {
  console.log(`✅ Backend running on http://localhost:${PORT}`);
  try {
    await prisma.$connect();
    console.log('✅ Connected to PostgreSQL');
  } catch (error) {
    console.error('❌ Database connection failed:', error);
  }
});

// Cleanup on shutdown
process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});