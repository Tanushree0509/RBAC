const express = require('express');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Dummy user database with username and password
const users = [
  { id: 1, username: 'ankit', password: 'password123', role: 'admin' },
  { id: 2, username: 'tanushree', password: 'password123', role: 'employee' },
  { id: 3, username: 'neeraj', password: 'password123', role: 'user' }
];

// Dummy data resource that we will read and modify
let companyData = {
  publicInfo: "We build great software.",
  announcements: "Welcome to the company!",
  financials: "Q1 Profit: $10,000"
};

// Store active tokens (mocking JWT or Session)
const activeTokens = {}; // mapping: token -> userId

// Generate a simple random token
const generateToken = () => Math.random().toString(36).substring(2);

// --- 1. Login Route (No auth required to login) ---
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  
  // Find user by username and password
  const user = users.find(u => u.username === username && u.password === password);
  
  if (!user) {
    return res.status(401).json({ message: 'Invalid username or password' });
  }
  
  // Generate a token and store it
  const token = generateToken();
  activeTokens[token] = user.id;
  
  res.json({ 
    message: 'Login successful', 
    token: token, 
    role: user.role 
  });
});

// --- 2. Middleware ---

// Authentication: Checks if the user provided a valid token
const authenticate = (req, res, next) => {
  const authHeader = req.headers['authorization']; // Expects "Bearer <token>"
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Unauthorized: Missing or invalid Authorization header' });
  }
  
  const token = authHeader.split(' ')[1];
  const userId = activeTokens[token];
  
  if (!userId) {
    return res.status(401).json({ message: 'Unauthorized: Invalid or expired token. Please login again.' });
  }
  
  // Attach full user object to the request
  req.user = users.find(u => u.id === userId);
  next();
};

// Authorization (RBAC): Checks if the user has required role
const authorize = (allowedRoles = []) => {
  if (typeof allowedRoles === 'string') {
    allowedRoles = [allowedRoles];
  }

  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: `Forbidden: Access requires one of these roles: ${allowedRoles.join(', ')}.` 
      });
    }
    next();
  };
};

// Apply authentication middleware to all routes below this line
app.use(authenticate);

// --- 3. Protected Routes (Viewing Data) ---

// Any authenticated user can see public info
app.get('/api/data/public', (req, res) => {
  res.json({ data: companyData.publicInfo });
});

// Only Employees and Admins can see announcements
app.get('/api/data/announcements', authorize(['employee', 'admin']), (req, res) => {
  res.json({ data: companyData.announcements });
});

// Only Admins can see financials
app.get('/api/data/financials', authorize('admin'), (req, res) => {
  res.json({ data: companyData.financials });
});

// --- 4. Protected Routes (Changing Data) ---

// Both Employees and Admins can change announcements
app.put('/api/data/announcements', authorize(['employee', 'admin']), (req, res) => {
  const { newAnnouncement } = req.body;
  if (!newAnnouncement) {
    return res.status(400).json({ message: 'Please provide newAnnouncement in the request body' });
  }
  
  companyData.announcements = newAnnouncement;
  res.json({ message: 'Announcement updated successfully', data: companyData.announcements });
});

// ONLY Admins can change financials
app.put('/api/data/financials', authorize('admin'), (req, res) => {
  const { newFinancials } = req.body;
  if (!newFinancials) {
    return res.status(400).json({ message: 'Please provide newFinancials in the request body' });
  }
  
  companyData.financials = newFinancials;
  res.json({ message: 'Financials updated successfully', data: companyData.financials });
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
