# FloatChat - AI-Powered Ocean Data Discovery Platform

🌊 **Modern oceanographic data visualization with AI integration**

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start development environment
npm run dev
```

Your application will be running at:
- **Frontend**: http://localhost:3000
- **Backend**: http://localhost:5000
- **WebSocket**: ws://localhost:5000/ws/ocean

## ✨ Features

- 🤖 **Conversational AI Interface** - Natural language ocean data queries
- 🌊 **Real-time ARGO Data** - Live oceanographic measurements
- 🗺️ **Interactive Visualization** - Beautiful animated maps with MSN Weather-style effects
- 📊 **Data Analytics** - Comprehensive ocean data analysis
- 🔄 **WebSocket Streaming** - Real-time data updates
- 📱 **Responsive Design** - Works on all devices

## 🛠️ Development

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development environment (frontend + backend) |
| `npm run dev:client` | Start frontend only |
| `npm run dev:server` | Start backend only |
| `npm run build` | Build for production |
| `npm start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run type-check` | TypeScript type checking |

### Environment Setup

1. Copy `.env.example` to `.env`
2. Configure your database and API keys
3. Run `npm run dev`

## 🌐 API Endpoints

- `GET /health` - Server health check
- `GET /api/ocean/health` - Ocean API status
- `GET /api/ocean/argo/floats` - ARGO float data
- `GET /api/ocean/search` - Search ocean data
- `WS /ws/ocean` - WebSocket connection

## 🏗️ Architecture

### Frontend (React + TypeScript)
- **React 18** with TypeScript
- **Vite** for fast development
- **Tailwind CSS** for styling
- **Leaflet** for interactive maps
- **WebSocket** for real-time updates

### Backend (Node.js + Express)
- **Express.js** server
- **PostgreSQL** database with PostGIS
- **Redis** for caching
- **WebSocket** for real-time communication
- **Winston** for logging

### Data Sources
- ARGO Global Data Assembly Centers
- ERDDAP servers
- Argovis platform
- NASA EarthData
- Marine weather APIs

## 🔧 Configuration

### Database Setup
```bash
# PostgreSQL with PostGIS extension
CREATE DATABASE floatchat;
CREATE EXTENSION postgis;
```

### Environment Variables
```env
# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/floatchat

# Redis
REDIS_URL=redis://localhost:6379

# API Keys (optional)
GEMINI_API_KEY=your_gemini_key
OPENROUTER_API_KEY=your_openrouter_key
```

## 🚀 Deployment

### Production Build
```bash
npm run build
npm start
```

### Environment
- Node.js 18+
- PostgreSQL 13+
- Redis 6+

## 📊 Data Processing

FloatChat processes oceanographic data from multiple sources:

1. **Real-time Ingestion** - Continuous data collection from ARGO networks
2. **Quality Control** - Data validation and error detection
3. **Spatial Indexing** - PostGIS for efficient geographic queries
4. **Caching** - Redis for performance optimization
5. **Real-time Streaming** - WebSocket for live updates

## 🎨 UI Features

- **MSN Weather-style Animations** - Beautiful particle effects and smooth transitions
- **Interactive Map Layers** - Temperature, salinity, pressure visualizations
- **Real-time Updates** - Live data streaming with WebSocket
- **Responsive Design** - Mobile-friendly interface
- **Dark/Light Themes** - Customizable appearance

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🌊 About

FloatChat democratizes access to oceanographic data through conversational AI, making complex ocean science accessible to researchers, educators, and policymakers worldwide.

---

**Built with ❤️ for ocean science and data accessibility**
- **Real-time Ocean Maps**: Live float positions and trajectories
- **Depth Profiles**: Temperature, salinity, and pressure visualization
- **Time Series Analysis**: Temporal data exploration
- **Statistical Overlays**: Mean, median, and anomaly displays

### 🔍 **Advanced Search & Discovery**
- **Semantic Search**: Vector-based similarity matching
- **Geospatial Queries**: Location-based data discovery
- **Temporal Filtering**: Time-based data exploration
- **Multi-parameter Analysis**: Cross-variable correlations

---

## 🏗️ **Architecture Overview**

### **Frontend Stack**
```
React 18 + TypeScript + Vite
├── 🎨 UI Framework: Shadcn/ui + Tailwind CSS
├── 🗺️ Mapping: React Leaflet + OpenStreetMap
├── 📊 Charts: Recharts + D3.js
├── 🔄 State: Zustand
├── ✨ Animations: Framer Motion
├── 📱 PWA: Service Worker + Offline Support
└── ⚡ Performance: Code Splitting + Lazy Loading
```

### **Backend Stack**
```
Node.js + Express.js + TypeScript
├── 🗄️ Database: PostgreSQL + pgvector
├── ⚡ Cache: Redis + Clustering
├── 🤖 AI: Google Gemini 1.5 Pro + RAG System
├── 📊 Data: NetCDF + ARGO Pipeline
├── 🔐 Auth: JWT + bcrypt
├── ✅ Validation: express-validator
├── 📝 Logging: Winston + Morgan
└── 🛡️ Security: Helmet + CORS + Rate Limiting
```

### **Infrastructure**
```
Production-Ready Deployment
├── 🐳 Containers: Docker + Multi-stage builds
├── ☸️ Orchestration: Kubernetes + Auto-scaling
├── ⚖️ Load Balancer: Nginx + SSL Termination
├── 📊 Monitoring: Prometheus + Grafana + ELK
├── 🔄 CI/CD: GitHub Actions + Automated Testing
└── ☁️ Cloud: AWS/Azure/GCP Ready
```

---

## 🚀 **Quick Start**

### **Prerequisites**
- Node.js 18+ and npm
- Docker and Docker Compose
- PostgreSQL 15+ with pgvector extension
- Redis 7+
- Google Gemini API key

### **1. Clone and Setup**
```bash
git clone https://github.com/your-org/floatchat.git
cd floatchat
cp .env.example .env
```

### **2. Configure Environment**
Edit `.env` file with your configuration:
```bash
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/floatchat

# Redis
REDIS_URL=redis://localhost:6379

# Google Gemini AI
GEMINI_API_KEY=your_gemini_api_key_here

# JWT Secret (generate a secure 32+ character string)
JWT_SECRET=your_super_secure_jwt_secret_here
```

### **3. Start with Docker (Recommended)**
```bash
# Start all services
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f
```

### **4. Manual Setup (Alternative)**
```bash
# Install dependencies
npm install

# Start PostgreSQL and Redis
# (using your preferred method)

# Run database migrations
npm run migrate

# Seed sample data
npm run seed

# Start development servers
npm run dev        # Frontend (http://localhost:3000)
npm run server     # Backend (http://localhost:5000)
```

### **5. Verify Installation**
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000/api
- Health Check: http://localhost:5000/health
- API Documentation: http://localhost:5000/docs

---

## 📁 **Project Structure**

```
floatchat/
├── 📁 Frontend (React + TypeScript)
│   ├── src/
│   │   ├── components/          # React components
│   │   │   ├── chat/           # 💬 Conversational interface
│   │   │   ├── dashboard/      # 📊 Ocean data dashboard
│   │   │   ├── map/           # 🗺️ Interactive mapping
│   │   │   ├── pages/         # 📄 Application pages
│   │   │   └── ui/            # 🎨 Reusable UI components
│   │   ├── hooks/             # 🪝 Custom React hooks
│   │   ├── services/          # 🔌 API services
│   │   ├── store/             # 🗄️ State management
│   │   ├── types/             # 📝 TypeScript definitions
│   │   └── utils/             # 🛠️ Utility functions
│   ├── public/                # 📦 Static assets
│   └── index.html             # 🏠 Main HTML file
│
├── 📁 Backend (Node.js + Express)
│   └── server/
│       ├── config/            # ⚙️ Configuration
│       ├── middleware/        # 🔗 Express middleware
│       ├── routes/           # 🛤️ API routes
│       ├── services/         # 💼 Business logic
│       ├── utils/            # 🛠️ Utility functions
│       ├── workers/          # ⚙️ Background processors
│       ├── app.js            # 🚀 Express app
│       └── index.js          # 🎯 Server entry point
│
├── 📁 Database
│   ├── schema.sql            # 🗄️ Database schema
│   ├── enhanced-schema.sql   # 🔧 Enhanced schema with pgvector
│   └── seed.sql              # 🌱 Sample data
│
├── 📁 Infrastructure
│   ├── config/               # ⚙️ Production configs
│   │   ├── postgresql.conf   # 🐘 Database optimization
│   │   ├── redis-master.conf # 🔴 Cache configuration
│   │   └── prometheus.yml    # 📊 Monitoring setup
│   ├── k8s/                  # ☸️ Kubernetes manifests
│   │   └── production/       # 🚀 Production deployment
│   ├── scripts/              # 📜 Automation scripts
│   ├── Dockerfile.production # 🐳 Production container
│   ├── docker-compose.yml    # 🐳 Development services
│   ├── docker-compose.production.yml # 🚀 Production services
│   └── nginx.production.conf # ⚖️ Load balancer config
│
├── 📁 Documentation
│   ├── docs/
│   │   └── API.md            # 📖 API documentation
│   └── README.md             # 📚 This file
│
└── 📁 Configuration
    ├── .env.example          # 🔧 Environment template
    ├── .eslintrc.json        # 📏 Code linting
    ├── .prettierrc.json      # 💅 Code formatting
    ├── .gitignore            # 🚫 Git exclusions
    ├── package.json          # 📦 Dependencies
    ├── tsconfig.json         # 📝 TypeScript config
    ├── tailwind.config.js    # 🎨 Tailwind CSS config
    ├── vite.config.ts        # ⚡ Development build
    └── vite.config.production.ts # 🚀 Production build
```

---

## 🔧 **Development Guide**

### **Available Scripts**
```bash
# Development
npm run dev          # Start development servers
npm run build        # Build for production
npm run preview      # Preview production build
npm run test         # Run test suite

# Database
npm run migrate      # Run database migrations
npm run seed         # Seed sample data
npm run db:reset     # Reset database

# Code Quality
npm run lint         # Run ESLint
npm run lint:fix     # Fix ESLint issues
npm run format       # Format with Prettier
npm run type-check   # TypeScript type checking

# Docker
npm run docker:dev   # Start development containers
npm run docker:prod  # Start production containers
npm run docker:build # Build production images

# Deployment
npm run deploy:staging    # Deploy to staging
npm run deploy:production # Deploy to production
```

### **Environment Variables**

#### **Required Variables**
```bash
# Database Configuration
DATABASE_URL=postgresql://user:password@host:5432/database
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_USER=floatchat_user
POSTGRES_PASSWORD=secure_password
POSTGRES_DB=floatchat

# Redis Configuration
REDIS_URL=redis://localhost:6379
REDIS_HOST=localhost
REDIS_PORT=6379

# Google Gemini AI Configuration
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-1.5-pro
GEMINI_EMBEDDING_MODEL=text-embedding-004

# Security
JWT_SECRET=your-super-secure-jwt-secret-minimum-32-characters
```

#### **Optional Variables**
```bash
# Application
NODE_ENV=development
PORT=5000
LOG_LEVEL=info

# Frontend
VITE_API_URL=http://localhost:5000/api
VITE_WS_URL=ws://localhost:5000

# ARGO Data
ARGO_DATA_URL=https://data-argo.ifremer.fr
GDAC_SERVERS=https://data-argo.ifremer.fr,https://usgodae.org

# Monitoring
ENABLE_METRICS=true
METRICS_PORT=9090
```

---

## 🐳 **Docker Deployment**

### **Development Environment**
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f floatchat-api

# Stop services
docker-compose down
```

### **Production Environment**
```bash
# Build and start production services
docker-compose -f docker-compose.production.yml up -d

# Scale API servers
docker-compose -f docker-compose.production.yml up -d --scale floatchat-api=3

# Monitor services
docker-compose -f docker-compose.production.yml ps
```

### **Custom Build**
```bash
# Build production image
docker build -f Dockerfile.production -t floatchat:latest .

# Run container
docker run -d \
  --name floatchat \
  -p 3000:3000 \
  -p 5000:5000 \
  --env-file .env.production \
  floatchat:latest
```

---

## ☸️ **Kubernetes Deployment**

### **Prerequisites**
- Kubernetes cluster (1.24+)
- kubectl configured
- Helm 3.x (optional)

### **Quick Deployment**
```bash
# Create namespace
kubectl create namespace floatchat-production

# Create secrets
kubectl create secret generic floatchat-secrets \
  --from-literal=database-url="postgresql://user:pass@host:5432/db" \
  --from-literal=redis-url="redis://host:6379" \
  --from-literal=jwt-secret="your-jwt-secret" \
  --from-literal=gemini-api-key="your-gemini-key" \
  -n floatchat-production

# Deploy application
kubectl apply -f k8s/production/ -n floatchat-production

# Check deployment
kubectl get pods -n floatchat-production
kubectl get services -n floatchat-production
kubectl get ingress -n floatchat-production
```

### **Scaling**
```bash
# Scale API servers
kubectl scale deployment floatchat-api --replicas=5 -n floatchat-production

# Enable auto-scaling
kubectl autoscale deployment floatchat-api \
  --cpu-percent=70 \
  --min=3 \
  --max=10 \
  -n floatchat-production
```

---

## 📊 **API Documentation**

### **Authentication Endpoints**
```bash
POST /api/auth/register    # User registration
POST /api/auth/login       # User login
POST /api/auth/refresh     # Refresh JWT token
GET  /api/auth/profile     # Get user profile
PUT  /api/auth/profile     # Update user profile
```

### **Chat Endpoints**
```bash
POST /api/chat/message     # Send chat message
GET  /api/chat/history     # Get chat history
POST /api/chat/feedback    # Provide feedback
```

### **Data Endpoints**
```bash
GET  /api/floats           # Get ARGO float data
GET  /api/floats/:id       # Get specific float
GET  /api/measurements     # Get measurements
GET  /api/data/summary     # Get data summary
POST /api/data/query       # Custom data query
```

### **System Endpoints**
```bash
GET  /health               # Health check
GET  /metrics              # Prometheus metrics
GET  /api/status           # System status
```

### **Example API Usage**
```javascript
// Send a natural language query
const response = await fetch('/api/chat/message', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  },
  body: JSON.stringify({
    message: "Show me temperature data near Mumbai from last month",
    conversation_id: "uuid-here"
  })
});

const data = await response.json();
console.log(data.response); // AI-generated response
console.log(data.visualizations); // Chart/map data
```

---

## 🔒 **Security Features**

### **Authentication & Authorization**
- **JWT Tokens**: Secure token-based authentication
- **Refresh Tokens**: Long-lived refresh mechanism
- **Role-Based Access**: User roles and permissions
- **Session Management**: Secure session handling

### **Data Protection**
- **Input Validation**: Comprehensive request validation
- **SQL Injection Prevention**: Parameterized queries
- **XSS Protection**: Content Security Policy
- **CORS Configuration**: Secure cross-origin requests

### **Infrastructure Security**
- **TLS Encryption**: End-to-end HTTPS
- **Rate Limiting**: API endpoint protection
- **Security Headers**: Helmet.js security middleware
- **Container Security**: Non-root user execution

---

## 📈 **Performance & Monitoring**

### **Performance Features**
- **Code Splitting**: Lazy loading for optimal bundle size
- **Image Optimization**: Compressed and lazy-loaded images
- **Caching Strategy**: Multi-layer caching with Redis
- **Database Optimization**: Connection pooling and query optimization
- **CDN Ready**: Optimized for content delivery networks

### **Monitoring Stack**
- **Prometheus**: Metrics collection and alerting
- **Grafana**: Real-time dashboards and visualization
- **ELK Stack**: Centralized logging (Elasticsearch, Logstash, Kibana)
- **Health Checks**: Automated system health monitoring

### **Key Metrics**
- **Response Times**: API endpoint performance
- **Error Rates**: System reliability tracking
- **User Activity**: Engagement and usage patterns
- **Resource Usage**: CPU, memory, and disk utilization
- **Business Metrics**: Query success rates and user satisfaction

---

## 🧪 **Testing**

### **Test Types**
- **Unit Tests**: Component and function testing
- **Integration Tests**: API endpoint testing
- **E2E Tests**: Full user workflow testing
- **Performance Tests**: Load and stress testing

### **Running Tests**
```bash
# Run all tests
npm test

# Run specific test suites
npm run test:unit
npm run test:integration
npm run test:e2e

# Run with coverage
npm run test:coverage

# Run performance tests
npm run test:performance
```

---

## 🚀 **Production Deployment**

### **Pre-Deployment Checklist**
- [ ] Environment variables configured
- [ ] Database migrations completed
- [ ] SSL certificates installed
- [ ] Monitoring and alerting setup
- [ ] Backup procedures tested
- [ ] Load testing completed

### **Deployment Options**

#### **Option 1: Docker Compose (Single Server)**
```bash
# Production deployment
docker-compose -f docker-compose.production.yml up -d

# Verify deployment
curl https://your-domain.com/health
```

#### **Option 2: Kubernetes (Multi-Server)**
```bash
# Deploy to production cluster
kubectl apply -f k8s/production/

# Monitor deployment
kubectl rollout status deployment/floatchat-api -n production
```

#### **Option 3: Cloud Platforms**
- **AWS**: EKS + RDS + ElastiCache
- **Azure**: AKS + PostgreSQL + Redis Cache
- **GCP**: GKE + Cloud SQL + Memorystore

### **CI/CD Pipeline**
The project includes GitHub Actions workflows for:
- **Automated Testing**: Unit, integration, and E2E tests
- **Security Scanning**: Vulnerability assessment
- **Build Optimization**: Production-ready builds
- **Deployment Automation**: Staging and production deployment
- **Monitoring Integration**: Post-deployment health checks

---

## 🤝 **Contributing**

### **Development Setup**
1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Install dependencies: `npm install`
4. Start development environment: `npm run dev`
5. Make your changes and test thoroughly
6. Commit your changes: `git commit -m 'Add amazing feature'`
7. Push to the branch: `git push origin feature/amazing-feature`
8. Open a Pull Request

### **Code Standards**
- **TypeScript**: Strict mode enabled
- **ESLint**: Comprehensive linting rules
- **Prettier**: Consistent code formatting
- **Conventional Commits**: Semantic commit messages
- **Testing**: Maintain test coverage above 80%

### **Pull Request Guidelines**
- Clear description of changes
- Include relevant tests
- Update documentation if needed
- Ensure all CI checks pass
- Request review from maintainers

---

## 📚 **Additional Resources**

### **Documentation**
- [API Documentation](docs/API.md) - Complete API reference
- [Deployment Guide](PRODUCTION-DEPLOYMENT.md) - Production deployment instructions
- [Architecture Overview](docs/ARCHITECTURE.md) - System architecture details

### **External Resources**
- [ARGO Data Portal](https://argo.ucsd.edu/) - Official ARGO float data
- [Google Gemini API](https://ai.google.dev/docs) - AI integration documentation
- [React Leaflet](https://react-leaflet.js.org/) - Mapping library documentation
- [Shadcn/ui](https://ui.shadcn.com/) - UI component library

### **Community**
- [GitHub Discussions](https://github.com/floatchat/floatchat/discussions) - Community forum
- [Issue Tracker](https://github.com/floatchat/floatchat/issues) - Bug reports and feature requests
- [Discord Server](https://discord.gg/floatchat) - Real-time community chat

---

## 📄 **License**

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🙏 **Acknowledgments**

### **Special Thanks**
- **ARGO Program**: For providing open access to ocean data
- **Google**: For Gemini AI API enabling natural language processing
- **React Community**: For the amazing ecosystem of tools and libraries
- **Open Source Contributors**: For the countless libraries that make this possible

### **Data Sources**
- [ARGO Global Data Assembly Centers](https://argo.ucsd.edu/data/data-from-gdacs/)
- [INCOIS](https://www.incois.gov.in/) - Indian National Centre for Ocean Information Services
- [Global Ocean Observing System](https://www.goosocean.org/)

### **Technology Partners**
- **Vercel**: Frontend hosting and deployment
- **Railway**: Backend hosting and databases
- **GitHub**: Version control and CI/CD
- **Docker**: Containerization platform

---

## 📞 **Support & Contact**

### **Getting Help**
- **Documentation**: Check this README and docs/ folder
- **GitHub Issues**: Report bugs and request features
- **Community Forum**: Ask questions and share ideas
- **Email Support**: support@floatchat.org

### **Enterprise Support**
For enterprise deployments, custom integrations, or commercial support:
- **Email**: enterprise@floatchat.org
- **Website**: https://floatchat.org/enterprise
- **Phone**: +1-XXX-XXX-XXXX

---

## 🌟 **Star History**

If you find FloatChat useful, please consider giving it a star on GitHub! ⭐

[![Star History Chart](https://api.star-history.com/svg?repos=floatchat/floatchat&type=Date)](https://star-history.com/#floatchat/floatchat&Date)

---

## 🎯 **Mission Statement**

**"Making ocean data as accessible as asking a question."**

FloatChat represents a paradigm shift in oceanographic data accessibility. By democratizing access to ARGO ocean data through natural language processing, we're enabling researchers, policymakers, and educators to unlock the secrets of our oceans with unprecedented ease.

**The ocean has stories to tell. FloatChat helps you listen.** 🌊

---

<div align="center">

### 🌊 **Ready to Explore the Ocean's Data?** 🌊

**[Get Started](https://floatchat.org) • [Documentation](docs/) • [Community](https://discord.gg/floatchat) • [Support](mailto:support@floatchat.org)**

---

**Built with ❤️ for the global oceanographic community**

**FloatChat - Where Ocean Data Meets Conversation** 🌊🤖

</div>
