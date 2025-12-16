const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const app = express();
app.use(express.json());
app.use(cors());

// --- CONFIGURATION ---
// Ideally put these in a .env file for production
const MONGO_URI = "mongodb+srv://raldincasidar:dindin23@accounting-system.haaem.mongodb.net/handspeak?retryWrites=true&w=majority";
const JWT_SECRET = "handspeak_super_secret_key_123";

// --- DB CONNECTION ---
let isConnected = false;
const connectToDb = async () => {
  if (isConnected) return;
  try {
    await mongoose.connect(MONGO_URI);
    isConnected = true;
    console.log("MongoDB Connected");
  } catch (err) {
    console.error("DB Connection Error:", err);
  }
};

// --- ROUTES ---

// 1. Signup
app.post('/api/signup', async (req, res) => {
  await connectToDb();
  const { username, password } = req.body;
  try {
    const existingUser = await User.findOne({ username });
    if (existingUser) return res.status(400).json({ error: "Username taken" });

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({ username, password: hashedPassword });

    const token = jwt.sign({ id: user._id, username: user.username }, JWT_SECRET, { expiresIn: '1d' });
    res.json({ status: 'ok', token });
  } catch (error) {
    res.status(500).json({ error: "Error creating user" });
  }
});

// 2. Login
app.post('/api/login', async (req, res) => {
  await connectToDb();
  const { username, password } = req.body;
  try {
    const user = await User.findOne({ username });
    if (!user) return res.status(400).json({ error: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ error: "Invalid credentials" });

    const token = jwt.sign({ id: user._id, username: user.username }, JWT_SECRET, { expiresIn: '1d' });
    res.json({ status: 'ok', token });
  } catch (error) {
    res.status(500).json({ error: "Login failed" });
  }
});

// 3. Get User (Includes Progress)
app.get('/api/me', async (req, res) => {
  const token = req.headers['authorization'];
  if (!token) return res.status(401).json({ error: "No token found" });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    await connectToDb();
    const user = await User.findById(decoded.id).select('-password');
    res.json({ status: 'ok', user });
  } catch (error) {
    res.status(401).json({ error: "Invalid token" });
  }
});

// 4. Update Training Progress
app.post('/api/progress', async (req, res) => {
    const token = req.headers['authorization'];
    if (!token) return res.status(401).json({ error: "No token found" });
    
    const { letter } = req.body; // e.g., "A"
  
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      await connectToDb();
      
      // Use $addToSet to ensure no duplicates in the array
      await User.findByIdAndUpdate(decoded.id, {
          $addToSet: { masteredLetters: letter }
      });
  
      res.json({ status: 'ok', message: "Progress saved" });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to save progress" });
    }
});

module.exports = app;

// Local Development Server
if (require.main === module) {
  app.listen(3000, () => console.log('Server running on port 3000'));
}