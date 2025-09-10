require('dotenv').config();
const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const SECRET_KEY = process.env.SECRET_KEY || 'your-secret-key';

// Test database connection
prisma.$connect()
  .then(() => console.log('Database connected successfully'))
  .catch((err) => console.error('Database connection failed:', err));

// Generate userId with year suffix (e.g., U250001 for 2025)
function getYearSuffix() {
  const year = new Date().getFullYear();
  return (year % 100).toString().padStart(2, '0');
}

async function generateUserId() {
  const yearSuffix = getYearSuffix();
  const usersThisYear = await prisma.user.count({
    where: { userId: { startsWith: `U${yearSuffix}` } },
  });

  let sequence = usersThisYear.toString().padStart(4, '0');
  let userId = `U${yearSuffix}${sequence}`;

  let existingUser = await prisma.user.findUnique({ where: { userId } });
  let newSequence = usersThisYear;

  while (existingUser) {
    newSequence++;
    sequence = newSequence.toString().padStart(4, '0');
    userId = `U${yearSuffix}${sequence}`;
    existingUser = await prisma.user.findUnique({ where: { userId } });
  }

  return userId;
}

// Generate receiptId with year suffix (e.g., R250001 for 2025)
async function generateReceiptId() {
  const yearSuffix = getYearSuffix();
  const receiptsThisYear = await prisma.receipt.count({
    where: { receiptId: { startsWith: `R${yearSuffix}` } },
  });

  let sequence = receiptsThisYear.toString().padStart(4, '0');
  let receiptId = `R${yearSuffix}${sequence}`;

  let existingReceipt = await prisma.receipt.findUnique({ where: { receiptId } });
  let newSequence = receiptsThisYear;

  while (existingReceipt) {
    newSequence++;
    sequence = newSequence.toString().padStart(4, '0');
    receiptId = `R${yearSuffix}${sequence}`;
    existingReceipt = await prisma.receipt.findUnique({ where: { receiptId } });
  }

  return receiptId;
}

// Register
router.post('/register', async (req, res) => {
  const {
    username,
    password,
    email,
    fullName,
    phone,
    birthDate,
    address,
    chronicDisease,
    drugAllergy,
    foodAllergy,
    role = 'patient',
  } = req.body;

  const requiredFields = ['username', 'password', 'email', 'fullName'];
  const emptyFields = requiredFields.filter(
    (field) => !req.body[field] || (typeof req.body[field] === 'string' && !req.body[field].trim())
  );
  if (emptyFields.length > 0) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: `Missing required fields: ${emptyFields.join(', ')}` };
    console.log('Registration log:', log);
    return res.status(400).json({ error: log.message, log });
  }

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(email)) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Invalid email format' };
    console.log('Registration log:', log);
    return res.status(400).json({ error: log.message, log });
  }

  if (phone && !/^\d{10}$/.test(phone)) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Phone must be 10 digits' };
    console.log('Registration log:', log);
    return res.status(400).json({ error: log.message, log });
  }

  if (birthDate) {
    const birthDateObj = new Date(birthDate);
    if (isNaN(birthDateObj) || birthDateObj > new Date()) {
      const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Invalid or future birth date' };
      console.log('Registration log:', log);
      return res.status(400).json({ error: log.message, log });
    }
  }

  try {
    const existingUser = await prisma.user.findFirst({ where: { OR: [{ username }, { email }] } });
    if (existingUser) {
      const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Username or email already exists' };
      console.log('Registration log:', log);
      return res.status(400).json({ error: log.message, log });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const userId = await generateUserId();

    const user = await prisma.user.create({
      data: {
        userId,
        username,
        password: hashedPassword,
        email,
        fullName,
        phone,
        birthDate: birthDate ? new Date(birthDate) : null,
        address,
        chronicDisease,
        drugAllergy,
        foodAllergy,
        role,
      },
    });

    const token = jwt.sign({ id: user.id, role: user.role }, SECRET_KEY, { expiresIn: '1h' });
    const log = { timestamp: new Date().toISOString(), status: 'success', message: 'Registration successful', userId };
    console.log('Registration log:', log);
    res.status(201).json({
      message: log.message,
      user: {
        id: user.id,
        userId: user.userId,
        username: user.username,
        email: user.email,
        role: user.role,
      },
      token,
      log,
    });
  } catch (error) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Registration failed', details: error.message };
    console.error('Registration log:', log);
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Username, email, or userId already exists', log });
    }
    res.status(500).json({ error: log.message, details: log.details, log });
  }
});

// Login
router.post('/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Username and password are required' };
    console.log('Login log:', log);
    return res.status(400).json({ error: log.message, log });
  }

  console.log(`Attempting login for username: ${username}`);
  try {
    if (!prisma.user) {
      throw new Error('Prisma User model is undefined. Check schema.prisma.');
    }
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) {
      const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Invalid username or password' };
      console.log('Login log:', log);
      return res.status(401).json({ error: log.message, log });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Invalid username or password' };
      console.log('Login log:', log);
      return res.status(401).json({ error: log.message, log });
    }

    const token = jwt.sign({ id: user.id, role: user.role }, SECRET_KEY, { expiresIn: '1h' });
    const log = { timestamp: new Date().toISOString(), status: 'success', message: 'Login successful', userId: user.id };
    console.log('Login log:', log);
    res.status(200).json({
      user: {
        id: user.id,
        userId: user.userId,
        username: user.username,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
      token,
      log,
    });
  } catch (error) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Server error', details: error.message };
    console.error('Login log:', log);
    res.status(500).json({ error: log.message, details: log.details, log });
  }
});

// Dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        patientAppointments: {
          include: { doctor: true, treatment: true },
        },
      },
    });

    if (!user) {
      const log = { timestamp: new Date().toISOString(), status: 'error', message: 'User not found' };
      console.log('Dashboard log:', log);
      return res.status(404).json({ error: log.message, log });
    }

    const appointment = user.patientAppointments?.[0] || {};
    const dashboardData = {
      userId: user.userId,
      fullName: user.fullName,
      birthDate: user.birthDate,
      phone: user.phone,
      address: user.address,
      chronicDisease: user.chronicDisease,
      drugAllergy: user.drugAllergy,
      foodAllergy: user.foodAllergy,
      role: user.role,
      appointmentDate: appointment.dateTime || null,
      status: appointment.status || 'pending',
      doctorName: appointment.doctor ? `${appointment.doctor.fullName}` : null,
      treatmentName: appointment.treatment ? appointment.treatment.name : null,
    };

    const log = { timestamp: new Date().toISOString(), status: 'success', message: 'Dashboard data fetched', userId: user.id };
    console.log('Dashboard log:', log);
    res.status(200).json({ data: dashboardData, log });
  } catch (error) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Failed to fetch dashboard data', details: error.message };
    console.error('Dashboard log:', log);
    res.status(500).json({ error: log.message, details: log.details, log });
  }
});

// Get appointments
router.get('/appointments', async (req, res) => {
  const { userId } = req.query;
  if (!userId) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'userId is required' };
    console.log('Appointments log:', log);
    return res.status(400).json({ error: log.message, log });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: parseInt(userId) } });
    if (!user) {
      const log = { timestamp: new Date().toISOString(), status: 'error', message: 'User not found' };
      console.log('Appointments log:', log);
      return res.status(404).json({ error: log.message, log });
    }

    const appointments = await prisma.appointment.findMany({
      where: { patientId: user.id },
      include: {
        doctor: { select: { fullName: true } },
        treatment: { select: { name: true } },
      },
    });

    const log = { timestamp: new Date().toISOString(), status: 'success', message: 'Appointments fetched', userId: user.id };
    console.log('Appointments log:', log);
    res.json({
      appointments: appointments.map((appt) => ({
        id: appt.appointId,
        dateTime: appt.dateTime,
        status: appt.status,
        doctorName: appt.doctor ? appt.doctor.fullName : null,
        treatmentName: appt.treatment ? appt.treatment.name : null,
      })),
      log,
    });
  } catch (error) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Failed to fetch appointments', details: error.message };
    console.error('Appointments log:', log);
    res.status(500).json({ error: log.message, details: log.details, log });
  }
});

// Book appointment
router.post('/appointments/book', async (req, res) => {
  const { userId, dateTime, treatmentId } = req.body;
  if (!userId || !dateTime) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'userId and dateTime are required' };
    console.log('Book log:', log);
    return res.status(400).json({ error: log.message, log });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: parseInt(userId) } });
    if (!user) {
      const log = { timestamp: new Date().toISOString(), status: 'error', message: 'User not found' };
      console.log('Book log:', log);
      return res.status(404).json({ error: log.message, log });
    }

    const dateTimeObj = new Date(dateTime);
    if (isNaN(dateTimeObj) || dateTimeObj < new Date()) {
      const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Invalid or past date' };
      console.log('Book log:', log);
      return res.status(400).json({ error: log.message, log });
    }

    const appointId = `A${getYearSuffix()}${Math.floor(1000 + Math.random() * 9000)}`;
    const appt = await prisma.appointment.create({
      data: {
        appointId,
        patientId: user.id,
        dateTime: dateTimeObj,
        status: 'pending',
        treatmentId: treatmentId ? parseInt(treatmentId) : null,
      },
    });

    const log = { timestamp: new Date().toISOString(), status: 'success', message: 'Appointment booked', appointId: appt.appointId };
    console.log('Book log:', log);
    res.json({
      id: appt.appointId,
      dateTime: appt.dateTime,
      status: appt.status,
      log,
    });
  } catch (error) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Failed to book appointment', details: error.message };
    console.error('Book log:', log);
    res.status(500).json({ error: log.message, details: log.details, log });
  }
});

// Confirm appointment
router.post('/appointments/confirm/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const appt = await prisma.appointment.findFirst({
      where: { appointId: id, patientId: req.user.id },
    });
    if (!appt) {
      const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Appointment not found' };
      console.log('Confirm log:', log);
      return res.status(404).json({ error: log.message, log });
    }

    const updatedAppt = await prisma.appointment.update({
      where: { appointId: id },
      data: { status: 'confirmed' },
    });

    const log = { timestamp: new Date().toISOString(), status: 'success', message: 'Appointment confirmed', appointId: updatedAppt.appointId };
    console.log('Confirm log:', log);
    res.json({
      id: updatedAppt.appointId,
      dateTime: updatedAppt.dateTime,
      status: updatedAppt.status,
      log,
    });
  } catch (error) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Failed to confirm appointment', details: error.message };
    console.error('Confirm log:', log);
    res.status(500).json({ error: log.message, details: log.details, log });
  }
});

// Postpone appointment
router.post('/appointments/postpone/:id', async (req, res) => {
  const { id } = req.params;
  const { newDate } = req.body;
  if (!newDate) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'newDate is required' };
    console.log('Postpone log:', log);
    return res.status(400).json({ error: log.message, log });
  }

  try {
    const appt = await prisma.appointment.findFirst({
      where: { appointId: id, patientId: req.user.id },
    });
    if (!appt) {
      const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Appointment not found' };
      console.log('Postpone log:', log);
      return res.status(404).json({ error: log.message, log });
    }

    const newDateObj = new Date(newDate);
    if (isNaN(newDateObj) || newDateObj < new Date()) {
      const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Invalid or past date' };
      console.log('Postpone log:', log);
      return res.status(400).json({ error: log.message, log });
    }

    const updatedAppt = await prisma.appointment.update({
      where: { appointId: id },
      data: { dateTime: newDateObj },
    });

    const log = { timestamp: new Date().toISOString(), status: 'success', message: 'Appointment postponed', appointId: updatedAppt.appointId };
    console.log('Postpone log:', log);
    res.json({
      id: updatedAppt.appointId,
      dateTime: updatedAppt.dateTime,
      status: updatedAppt.status,
      log,
    });
  } catch (error) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Failed to postpone appointment', details: error.message };
    console.error('Postpone log:', log);
    res.status(500).json({ error: log.message, details: log.details, log });
  }
});

// Cancel appointment
router.delete('/appointments/cancel/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const appt = await prisma.appointment.findFirst({
      where: { appointId: id, patientId: req.user.id },
    });
    if (!appt) {
      const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Appointment not found' };
      console.log('Cancel log:', log);
      return res.status(404).json({ error: log.message, log });
    }

    await prisma.appointment.update({
      where: { appointId: id },
      data: { status: 'cancelled' },
    });

    const log = { timestamp: new Date().toISOString(), status: 'success', message: 'Appointment cancelled', appointId: id };
    console.log('Cancel log:', log);
    res.json({ success: true, log });
  } catch (error) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Failed to cancel appointment', details: error.message };
    console.error('Cancel log:', log);
    res.status(500).json({ error: log.message, details: log.details, log });
  }
});

// Get receipts
router.get('/receipts', async (req, res) => {
  const { userId } = req.query;
  if (!userId) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'userId is required' };
    console.log('Receipts log:', log);
    return res.status(400).json({ error: log.message, log });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: parseInt(userId) } });
    if (!user) {
      const log = { timestamp: new Date().toISOString(), status: 'error', message: 'User not found' };
      console.log('Receipts log:', log);
      return res.status(404).json({ error: log.message, log });
    }

    const receipts = await prisma.receipt.findMany({
      where: { patientId: user.id },
      include: {
        appointment: {
          include: { treatment: { select: { name: true } } },
        },
      },
    });

    const log = { timestamp: new Date().toISOString(), status: 'success', message: 'Receipts fetched', userId: user.id };
    console.log('Receipts log:', log);
    res.json({
      receipts: receipts.map((receipt) => ({
        id: receipt.receiptId,
        amount: receipt.amount,
        date: receipt.date,
        treatmentName: receipt.appointment?.treatment?.name || null,
      })),
      log,
    });
  } catch (error) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Failed to fetch receipts', details: error.message };
    console.error('Receipts log:', log);
    res.status(500).json({ error: log.message, details: log.details, log });
  }
});

// Create receipt (ตัวอย่าง endpoint สำหรับสร้าง receipt)
router.post('/receipts', async (req, res) => {
  const { userId, appointmentId, amount, date } = req.body;
  if (!userId || !amount || !date) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'userId, amount, and date are required' };
    console.log('Create receipt log:', log);
    return res.status(400).json({ error: log.message, log });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: parseInt(userId) } });
    if (!user) {
      const log = { timestamp: new Date().toISOString(), status: 'error', message: 'User not found' };
      console.log('Create receipt log:', log);
      return res.status(404).json({ error: log.message, log });
    }

    if (appointmentId) {
      const appointment = await prisma.appointment.findUnique({ where: { id: parseInt(appointmentId) } });
      if (!appointment) {
        const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Appointment not found' };
        console.log('Create receipt log:', log);
        return res.status(404).json({ error: log.message, log });
      }
    }

    const dateObj = new Date(date);
    if (isNaN(dateObj)) {
      const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Invalid date' };
      console.log('Create receipt log:', log);
      return res.status(400).json({ error: log.message, log });
    }

    const receiptId = await generateReceiptId();
    const receipt = await prisma.receipt.create({
      data: {
        receiptId,
        patientId: parseInt(userId),
        appointmentId: appointmentId ? parseInt(appointmentId) : null,
        amount: parseFloat(amount),
        date: dateObj,
      },
    });

    const log = { timestamp: new Date().toISOString(), status: 'success', message: 'Receipt created', receiptId };
    console.log('Create receipt log:', log);
    res.status(201).json({
      receipt: {
        id: receipt.receiptId,
        amount: receipt.amount,
        date: receipt.date,
        patientId: receipt.patientId,
        appointmentId: receipt.appointmentId,
      },
      log,
    });
  } catch (error) {
    const log = { timestamp: new Date().toISOString(), status: 'error', message: 'Failed to create receipt', details: error.message };
    console.error('Create receipt log:', log);
    res.status(500).json({ error: log.message, details: log.details, log });
  }
});

module.exports = router;