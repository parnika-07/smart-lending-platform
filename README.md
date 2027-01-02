# AI-Powered Blockchain-Based Smart Lending and Financial Trust Platform

An intelligent and transparent digital lending platform that combines Artificial Intelligence, Blockchain, Smart Contracts, and Decentralized Storage to improve the security, explainability, and traceability of the lending process.

## About the Project

Traditional lending systems often involve lengthy verification processes, limited transparency, and difficulty in understanding credit-risk decisions.

This project aims to address these challenges through an integrated platform where borrowers can submit loan applications, AI/ML models assess credit risk, and lenders can make informed lending decisions. Blockchain-based records provide tamper-evident transaction tracking, while IPFS supports decentralized document storage.

## Key Features

- **Role-Based Authentication:** Separate access for borrowers, lenders, administrators, and auditors.
- **Loan Application Management:** Borrowers can submit applications and track their status.
- **AI-Based Credit Risk Prediction:** ML models assess borrower credit risk and generate risk classifications.
- **Explainable AI:** SHAP provides explanations of the factors influencing credit-risk predictions.
- **Smart Contract Integration:** Solidity smart contracts support loan approval, disbursement, and repayment workflows.
- **Blockchain Audit Trail:** Maintains tamper-evident records of important loan-related events.
- **Decentralized Document Storage:** IPFS stores documents and provides Content Identifiers (CIDs) for retrieval.
- **Lender Dashboard:** Enables lenders to review applications, assess risk, and manage loan decisions.
- **Borrower Dashboard:** Allows borrowers to manage applications, documents, and repayment information.

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS |
| Backend | Java, Spring Boot |
| Database | PostgreSQL |
| Machine Learning | Python, Scikit-learn, SHAP |
| Blockchain | Ethereum, Solidity, Hardhat |
| Decentralized Storage | IPFS |
| Authentication | Spring Security, JWT |
| API Integration | REST APIs |

## Project Structure

```text
smart-lending-platform/
│
├── backend/              # Spring Boot backend
├── blockchain/           # Smart contracts and blockchain logic
├── borrower-frontend/    # Borrower portal
├── frontend/             # Lender dashboard
├── ml-service/           # Credit risk prediction service
├── infrastructure/       # Docker and infrastructure configuration
├── documentation/        # Project documentation and design
│
└── README.md
```

## System Workflow

1. Borrowers register and authenticate through the platform.
2. Borrowers submit loan applications with the required information.
3. The AI/ML service evaluates the application and generates a credit-risk prediction.
4. SHAP explanations provide insights into the model's prediction.
5. Lenders review the application and make approval or rejection decisions.
6. Smart contracts support the loan disbursement and repayment process.
7. Documents are stored using IPFS, with their CIDs recorded for retrieval.
8. Loan events and transaction history can be reviewed through the platform's audit functionality.

## Running the Project

The project consists of multiple independent services.

### Prerequisites

- Node.js and npm
- Java JDK 21
- Maven
- Python 3.x
- PostgreSQL
- Hardhat
- IPFS (Kubo)

### Setup

Clone the repository:

```bash
git clone https://github.com/YOUR_USERNAME/smart-lending-platform.git
cd smart-lending-platform
```

Configure the required environment variables using the provided `.env.example` files, if available. Do not commit actual credentials or private keys.

Install frontend dependencies and start the frontend applications:

```bash
cd frontend
npm install
npm run dev
```

For the borrower portal:

```bash
cd borrower-frontend
npm install
npm run dev
```

Backend, ML service, blockchain, PostgreSQL, and IPFS should be configured and started according to their respective project configurations.

Refer to the individual folders for service-specific setup instructions.

## Project Objective

The primary objective is to demonstrate how AI-driven credit-risk assessment, explainable predictions, blockchain-based auditability, smart contracts, and decentralized storage can work together in a digital lending ecosystem.

**Note:** This is an academic/hackathon prototype using demonstration workflows and synthetic or permitted sample data. It is not intended for real financial transactions or production lending decisions.

## Contributors
- Bhimavarapu Parnika
- Vishnu Priya Yenumula
- Mendem Rishitha
- VUNNA AVINASH

---

**Project Type:** 24-Hour Hackathon Project  
**Domain:** Artificial Intelligence | Blockchain | FinTech | Machine Learning
