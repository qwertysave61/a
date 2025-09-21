const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const investmentRoutes = require('./routes/investments');
const marketplaceRoutes = require('./routes/marketplace');
const installmentRoutes = require('./routes/installments');
const piggyBankRoutes = require('./routes/piggyBank');
const transactionRoutes = require('./routes/transactions');
const budgetRoutes = require('./routes/budget');
const adminRoutes = require('./routes/admin');
const financeRoutes = require('./routes/finance');
const featureRoutes = require('./routes/features');
const subFeatureRoutes = require('./routes/sub-features');
const appVersionRoutes = require('./routes/appVersion');
const financialHealthRoutes = require('./routes/financialHealth');

const errorHandler = require('./middleware/errorHandler');
const { authenticateToken } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// Body parsing middleware
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging
app.use(morgan('combined'));

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', authenticateToken, userRoutes);
app.use('/api/investments', authenticateToken, investmentRoutes);
app.use('/api/marketplace', marketplaceRoutes);
app.use('/api/installments', authenticateToken, installmentRoutes);
app.use('/api/piggy-bank', authenticateToken, piggyBankRoutes);
app.use('/api/transactions', authenticateToken, transactionRoutes);
app.use('/api/budget', authenticateToken, budgetRoutes);
app.use('/api/admin', authenticateToken, adminRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/admin/features', featureRoutes);
app.use('/api/admin/sub-features', subFeatureRoutes);
app.use('/api/app-version', appVersionRoutes);
app.use('/api/financial-health', authenticateToken, financialHealthRoutes);

// Swagger documentation
if (process.env.NODE_ENV !== 'production') {
  const swaggerUi = require('swagger-ui-express');
  const swaggerSpec = require('./config/swagger');
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
}

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.originalUrl
  });
});

// Error handling middleware
app.use(errorHandler);

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received. Shutting down gracefully...');
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`🚀 IMANUM API Server running on port ${PORT}`);
  console.log(`📚 API Documentation: http://localhost:${PORT}/api-docs`);
  console.log(`🏥 Health Check: http://localhost:${PORT}/health`);
});

module.exports = app;
