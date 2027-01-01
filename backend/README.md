# VeriLend Backend — Spring Boot 3 + PostgreSQL + Web3j + IPFS + ML Integration

Spring Boot 3.4.4 / Java 21 REST backend for the AI-Powered Blockchain-Based Smart Lending and Financial Trust Platform.

---

## Architecture & Package Layout

```text
src/main/java/com/verilend/smartlending/
  audit/         # Deterministic SHA-256 tamper-evident audit hash-chain service
  config/        # SecurityConfig (JWT + RBAC + CORS), AppConfig (WebClient + Swagger), DevSeedConfig
  controller/    # AuthController, LoanController, DocumentController, AuditAndTransactionController, AdminController
  dto/           # ApiResponse<T>, AuthDtos, LoanDtos, RiskDtos, AuditDtos
  entity/        # JPA entities mapped to PostgreSQL schema (BigDecimal money, UTC timestamps)
  enums/         # UserRole, ApplicationStatus, RiskCategory, BlockchainStatus, etc.
  exception/     # GlobalExceptionHandler + domain exceptions
  integration/
    blockchain/  # Web3j Ethereum smart-contract integration layer (no fake addresses/ABIs)
    identity/    # Hackathon-safe demo digital identity verification + optional RSA signature verification
    ipfs/        # IPFS Kubo HTTP API client (/api/v0/add & /api/v0/cat)
    ml/          # WebClient adapter for Python ML Credit Risk & SHAP service (/predict)
  repository/    # Spring Data JPA repositories
  security/      # JwtService, JwtAuthenticationFilter, AuthenticatedUser, CustomUserDetailsService
  service/       # AuthService, LoanApplicationService, RiskAssessmentService, LoanDecisionService,
                 # DisbursementAndRepaymentService, DocumentService, TransactionService
  util/          # HashUtil (SHA-256)
src/main/resources/
  db/migration/V1__init_schema.sql
  application.yml, application-dev.yml, application-test.yml
```

---

## Exact Startup Commands

### 1. Start PostgreSQL & IPFS Kubo (Docker Compose)
```bash
cd smart-lending-platform/infrastructure
docker compose up -d postgres ipfs
```

### 2. Configure Environment Variables
```bash
cd smart-lending-platform/backend
cp .env.example .env
```
Ensure PostgreSQL database `smart_lending_db` is running on `localhost:5432`.

### 3. Run Spring Boot Backend
With PostgreSQL running (`dev` profile):
```bash
cd smart-lending-platform/backend
mvn spring-boot:run
```
Or without Docker/PostgreSQL installed locally (`local` profile using file-backed H2 in PostgreSQL compatibility mode with Flyway):
```bash
cd smart-lending-platform/backend
mvn spring-boot:run -Dspring-boot.run.profiles=local
```
(In this workspace, Maven 3.9.9 and Java 21 are also pre-installed locally under `smart-lending-platform/.tools/apache-maven-3.9.9` and Eclipse JustJ 21.)

- **API Base URL**: `http://localhost:8080/api`
- **Swagger UI**: `http://localhost:8080/swagger-ui.html`
- **Actuator Health**: `http://localhost:8080/actuator/health`

### 4. Seeded Dev Accounts (`dev` profile)
- **Lender**: `lender@verilend.local` / `LenderPass123!`
- **Borrower**: `borrower@verilend.local` / `BorrowerPass123!`
- **Auditor**: `auditor@verilend.local` / `AuditorPass123!`
- **Admin**: `admin@verilend.local` / `AdminPass123!`

### 5. Run All Backend Unit & Integration Tests
```bash
cd smart-lending-platform/backend
mvn test
```

---

## External Integration Contracts

### Python ML Service (`ML_SERVICE_URL=http://127.0.0.1:5000`)
- Integrated with `ml-service/credit_risk_ml/` (`POST /explain-risk`).
- `RiskAssessmentService` maps VeriLend borrower/loan fields (`duration_months`, `credit_amount`, `installment_rate`, `checking_status`, `credit_history`, `purpose`, `savings_status`, `employment_since`, etc.) to the 15 German-Credit features and stores the Random Forest score, category, disclaimer, and SHAP contributions in PostgreSQL/H2.
- If unreachable, `POST /api/loans/{id}/risk-assessment` returns HTTP `503 SERVICE_UNAVAILABLE` (`ML_SERVICE_UNAVAILABLE`) without fabricating predictions.

### Ethereum Smart Contract (Web3j)
- Configure `ETHEREUM_RPC_URL`, `ETHEREUM_CHAIN_ID`, `SMART_CONTRACT_ADDRESS`, `SMART_CONTRACT_ABI_PATH`, `BLOCKCHAIN_PRIVATE_KEY`.
- If unconfigured, `BlockchainIntegrationService` records `blockchainStatus = NOT_CONFIGURED` and never fabricates a confirmed transaction hash.

### IPFS Kubo (`IPFS_API_URL=http://localhost:5001`)
- Uses `POST /api/v0/add?pin=true` and `POST /api/v0/cat?arg=<CID>`.
- If unreachable, returns HTTP `503 SERVICE_UNAVAILABLE` (`IPFS_UNAVAILABLE`) without inventing placeholder CIDs.
