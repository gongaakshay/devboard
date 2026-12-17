# DevBoard | Reliability-Focused DevSecOps & GitOps Platform

![Docker](https://img.shields.io/badge/Containers-Docker-2496ED?logo=docker&logoColor=white)
![Jenkins](https://img.shields.io/badge/CI-Jenkins-D24939?logo=jenkins&logoColor=white)
![Trivy](https://img.shields.io/badge/Security-Trivy-1904DA?logo=trivy&logoColor=white)
![Kubernetes](https://img.shields.io/badge/Kubernetes-kind-326CE5?logo=kubernetes&logoColor=white)
![Argo CD](https://img.shields.io/badge/GitOps-Argo%20CD-EF7B4D?logo=argo&logoColor=white)
![OpenTelemetry](https://img.shields.io/badge/Telemetry-OpenTelemetry-425CC7?logo=opentelemetry&logoColor=white)
![Prometheus](https://img.shields.io/badge/Monitoring-Prometheus-E6522C?logo=prometheus&logoColor=white)
![Grafana](https://img.shields.io/badge/Dashboards-Grafana-F46800?logo=grafana&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Terraform](https://img.shields.io/badge/IaC-Terraform-844FBA?logo=terraform&logoColor=white)
![AWS](https://img.shields.io/badge/AWS-S3%20Design-FF9900?logo=amazonwebservices&logoColor=white)

**Beyond deployment — engineering for security, observability and recovery.**

DevBoard is a full-stack project and task management application with a Kanban board and an optional AI assistant. This implementation turns the existing application into a hands-on DevSecOps and reliability engineering lab, covering automated validation, container optimization, controlled security decisions, GitOps delivery, application telemetry and database recovery.

Unlike a deployment-only project, the platform was exercised through deliberate workload failures, configuration drift, security gate failures and database restoration. The core application runs on local Kubernetes using kind; AWS backup infrastructure was designed separately using Terraform.

**DevOps implementation, application customization and reliability validation:** [Akshay Gonga](https://github.com/gongaakshay)

[![DevBoard application running on Kubernetes](docs/portfolio/04-kubernetes-application-running.png)](docs/portfolio/04-kubernetes-application-running.png)

<p align="center"><em>DevBoard application — recorded local Kubernetes deployment.</em></p>

<p align="center">
  <a href="#verified-project-outcomes">Engineering results</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#project-screenshots">Implementation evidence</a> ·
  <a href="docs/final-validation.md">Validation report</a>
</p>

## Live demo

Experience DevBoard through its publicly deployed application.

[![Live Demo](https://img.shields.io/badge/Launch-DevBoard-6366F1?style=for-the-badge&logo=vercel&logoColor=white)](https://devboard-two-delta.vercel.app)

### Demo access

| Role | Username | Password |
| --- | --- | --- |
| Manager | `mahesh` | `qwertyuiopqwe` |
| Employee | `akshay` | `qwertyuiopqwe` |
| Employee | `ajay` | `qwertyuiopqwe` |

Explore project management, task assignment, Kanban workflows,
employee notifications and role-based access.

### Public deployment

| Component | Platform |
| --- | --- |
| React frontend | Vercel |
| Go REST API | Render |
| PostgreSQL database | Neon |

[Application](https://devboard-two-delta.vercel.app) · [Backend health](https://devboard-backend-zqt2.onrender.com/health) · [Demo screenshots](docs/screenshots/11-public-demo)

> This is a shared demonstration environment containing sample data.
> Please do not enter sensitive information. The backend may experience
> a cold start after inactivity.

> The public demo is separate from the locally validated Kubernetes,
> GitOps and observability implementation. AI functionality is excluded.

### Published container images

| Service | Docker Hub | Release |
| --- | --- | --- |
| Frontend | [devboard-frontend](https://hub.docker.com/r/gongaakshay71/devboard-frontend) | `responsive-v1` |
| Backend | [devboard-backend](https://hub.docker.com/r/gongaakshay71/devboard-backend) | `security-v2` |

Both published images reported zero HIGH and CRITICAL vulnerabilities
in the December 17, 2026 Trivy validation scans.

The backend release includes remediation of two HIGH-severity
Go dependency vulnerabilities.

**Implementation evidence:** [Browse the complete phase-wise screenshot gallery](docs/screenshots)

---

## Verified project outcomes

Validation snapshot: **16 December 2026**. These are observed lab results, not live service status or a production availability guarantee.

| Verification | Observed result |
|---|---|
| Initial combined container image size | **1,088 MB → 170.3 MB (84.3% reduction)** |
| Jenkins CI | **66/66 automated tests passed** — frontend 45, backend 11, AI 10 |
| Frontend regression after responsive fix | **45/45 passed**; ESLint passed |
| Frontend and backend runtime security | **0 HIGH / 0 CRITICAL** in validated Trivy scans |
| AI container security reassessment | 55 → 53 HIGH findings; 0 CRITICAL; production release restricted |
| Kubernetes workload recovery and manual replica scaling | Verified |
| GitOps drift correction and rollback | Verified |
| Argo CD applications | **4/4 Synced and Healthy** at final platform check |
| Persistent volume claims | **4/4 Bound** at final platform check |
| Backend availability alert | Inactive → Firing → Inactive |
| PostgreSQL restore | Counts matched for **23 records across 5 tables**; task checksum matched |
| Backup automation | Manually triggered CronJob-derived Job completed |
| Application smoke / responsive checks | **5/5 + 5/5 passed**, manual browser validation |
| AWS infrastructure | 4 resources planned; S3 creation denied by an organization SCP |
| Latest validated frontend image | `devboard-local/frontend:responsive-v1` |
| Local GitOps deployment commit | `f0af717` (local GitOps repository) |

The application is demonstrated locally; no permanent public demo endpoint is advertised.

## Contents

[Live Demo](#live-demo) · [Architecture](#architecture) · [Stack](#technology-stack) · [Container optimization](#container-optimization) · [CI/CD](#cicd-workflow) · [Security](#devsecops-and-security-gates) · [Kubernetes](#kubernetes-and-gitops) · [Observability](#monitoring-and-alerting) · [Recovery](#database-backup-and-recovery) · [Terraform](#infrastructure-as-code) · [Troubleshooting](#troubleshooting-and-engineering-decisions) · [Testing](#automated-and-manual-testing) · [Screenshots](#project-screenshots) · [Setup](#run-and-verify)

## Architecture

### Software delivery and GitOps

```mermaid
flowchart LR
    DEV[Developer] --> GH[GitHub source repository]
    GH -->|Manual CI checkout| CI[Jenkins CI]
    CI --> TEST[Lint and automated tests]
    TEST --> BUILD[Multi-stage Docker builds]
    BUILD --> SCAN[Trivy vulnerability scans]
    SCAN --> GATE{Security gate}
    GATE -->|Blocking findings| STOP[Stop pipeline]
    GATE -->|Unfixed HIGH findings| REVIEW[Manual risk review]
    REVIEW -->|Denied or timed out| STOP
    REVIEW -->|Approved for local testing| IMG[Local candidate images]
    GATE -->|No blocking findings| IMG
    IMG -->|Manual load of core images| K8S[kind Kubernetes]
    DEV -->|Commit desired image and configuration| GIT[Local GitOps repository]
    GIT --> ARGO[Argo CD]
    ARGO -->|Sync and self-heal| K8S
```

Jenkins runs on the local Ubuntu/WSL host. It validates the application and builds commit-tagged candidate images. Image loading and desired-state updates are manual steps in this implementation; Argo CD reconciles the cluster from the separate local GitOps repository. No automated Docker Hub publication or Jenkins-to-cluster release is claimed.

### Application runtime, observability and recovery

```mermaid
flowchart TD
    USER[Browser] -->|Local kubectl port-forward| SVC[Frontend Service]
    subgraph K8S[Local kind Kubernetes cluster]
        SVC --> FE[React frontend / Nginx]
        FE -->|/api proxy| BE[Go backend Service and Deployment]
        BE --> DB[PostgreSQL StatefulSet]
        DB --> DATA[(Data PVC)]
        BE -->|OTLP| OTEL[OpenTelemetry Collector]
        OTEL -->|Span-derived metrics| PROM[Prometheus]
        KSM[kube-state-metrics] --> PROM
        PROM --> ALERT[Availability alert rule]
        GRAF[Grafana] -->|Query metrics| PROM
        CRON[Backup CronJob] -->|pg_dump| DB
        CRON --> BACKUP[(Backup PVC)]
        DB --> REC[Separate recovery database]
    end
    DB -->|Manual pg_dump| FILE[Local backup archive]
    FILE -->|pg_restore| REC
    subgraph OPTIONAL[Separate scope]
        AI[Python AI service and Ollama - local testing only]
        TF[Terraform backup design] -.-> S3[AWS S3 - provisioning blocked by SCP]
    end
```

The frontend serves the React application through Nginx and forwards `/api/` requests to the backend. PostgreSQL is internal to the cluster. The AI endpoint is not enabled in the validated Kubernetes deployment. The backup PVC is local storage, not an off-site disaster recovery solution.

See [implementation architecture](docs/architecture.md) for additional details. The upstream AWS EKS architecture is preserved separately as reference material; it is not the deployed architecture shown above.

## Technology stack

| Area | Tools / technologies |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, React Query, Nginx |
| Backend | Go, Gin, PostgreSQL driver |
| Database | PostgreSQL 16, `pg_dump`, `pg_restore` |
| AI (local only) | Python, Flask, Gunicorn, Ollama, `llama3.2:1b` |
| Containers | Docker, Docker Compose, multi-stage builds |
| Continuous integration | Jenkins, ESLint, Vitest, Go tests, pytest |
| Security | Trivy image scanning, custom Python security gate, non-root runtimes where configured |
| Orchestration | Kubernetes, kind, Deployments, StatefulSet, Services, PVCs, CronJob |
| GitOps | Argo CD, local Git repository, Git revert |
| Observability | OpenTelemetry Collector, Prometheus, Grafana, Helm, kube-state-metrics |
| Infrastructure as code | Terraform, AWS S3 backup design |
| Development environment | Ubuntu on WSL, Git, GitHub |

## Container optimization

Multi-stage builds separate compilation and dependency installation from runtime execution. The frontend serves compiled static assets through Nginx; the Go backend uses a compact runtime. The Compose implementation uses internal service networking, health checks, restart policies and persistent database storage.

| Component | Initial image | Optimized image | Reduction |
|---|---:|---:|---:|
| Frontend | 663 MB | 94.2 MB | 85.8% |
| Backend | 425 MB | 76.1 MB | 82.1% |
| **Combined** | **1,088 MB** | **170.3 MB** | **84.3%** |

These are initial optimization measurements, before later security hardening and rebuilds. They compare reported image sizes, not measured download times or production performance.

| Frontend optimization | Backend optimization |
| :---: | :---: |
| [![Frontend size comparison](docs/portfolio/01-frontend-image-size-comparison.png)](docs/portfolio/01-frontend-image-size-comparison.png) | [![Backend size comparison](docs/portfolio/03-backend-image-optimization.png)](docs/portfolio/03-backend-image-optimization.png) |

## CI/CD workflow

The Jenkins pipeline separates software validation from deployment reconciliation:

1. Check out the source and derive a short Git commit tag.
2. Validate the frontend with ESLint and Vitest, the backend with Go checks/tests, and the AI service with Python tests.
3. Build Docker images for the application components.
4. Scan candidate images with Trivy and evaluate the security policy.
5. Archive security reports and require explicit review where the policy permits local risk acceptance.
6. Manually load approved core application images into kind and commit the desired configuration in the local GitOps repository.
7. Argo CD synchronizes the desired state and Kubernetes performs the rollout.

The inherited GitHub Actions and EKS workflows are retained as reference configurations, not represented as the verified Jenkins delivery path.

[![Successful Jenkins pipeline](docs/portfolio/02-successful-ci-pipeline.png)](docs/portfolio/02-successful-ci-pipeline.png)

## DevSecOps and security gates

The custom gate in [`scripts/security-gate.py`](scripts/security-gate.py) distinguishes fixable security findings from findings that require risk review.

| Scan condition | Pipeline decision |
|---|---|
| Any CRITICAL finding | Block |
| HIGH finding with a fix available | Block |
| HIGH findings without available fixes | Explicit manual risk review for local testing only |
| No blocking findings | Proceed |
| Invalid scan report | Fail the gate |

Failed scans, approval timeouts and a controlled local approval were exercised. Security reports remain available for review in Jenkins artifacts from the demonstrated runs.

| Frontend runtime scan | Risk-based pipeline validation |
| :---: | :---: |
| [![Frontend scan](docs/portfolio/02-frontend-vulnerabilities-after.png)](docs/portfolio/02-frontend-vulnerabilities-after.png) | [![Risk-based pipeline](docs/portfolio/12-risk-based-pipeline-success.png)](docs/portfolio/12-risk-based-pipeline-success.png) |

### AI image remediation

A fresh AI image rebuild applied available OS patches. The comparable final rescan reduced HIGH findings from 55 to 53, with zero CRITICAL findings. The patched image started successfully as a non-root process and passed its standalone HTTP health check with telemetry disabled for that test.

[![AI image security reassessment](docs/portfolio/15-ai-service-security-rescan.png)](docs/portfolio/15-ai-service-security-rescan.png)

The remaining HIGH findings were not suppressed or treated as resolved. **The AI service is not approved for production release and was not deployed to Kubernetes.** Full inference and telemetry were not validated on the final patched image. Trivy results reflect the scanner's coverage and database at the time of the scan; they are not a guarantee of absence of vulnerabilities.

## Kubernetes and GitOps

| Resource | Demonstrated implementation |
|---|---|
| Kubernetes context | `kind-devboard` — single-node local cluster |
| Namespaces | `devboard`, `argocd`, `observability` |
| Frontend / backend | Separate Deployments; one replica each at final validation |
| Database | PostgreSQL StatefulSet; one replica |
| Networking | Internal Services; frontend exposed locally through port forwarding |
| Persistence | Local PVCs for PostgreSQL data, backups, Grafana and Prometheus |
| Image delivery | Local images loaded into kind; application image pull policy `Never` |
| Application GitOps | `devboard-local`; `main` branch, `k8s/local/` |
| Observability GitOps | `grafana-local`, `prometheus-local`, `otel-collector-local` |
| Reconciliation | Automated synchronization and self-healing for the application; automatic pruning disabled |
| Backup resources | Applied separately from the application GitOps reconciliation scope |

Workload deletion verified Kubernetes pod replacement. Manual scaling verified creation of additional backend replicas. Argo CD drift correction restored a manually changed replica count, and reverting a Git change restored the earlier desired configuration.

| Kubernetes self-healing | Argo CD GitOps rollback |
| :---: | :---: |
| [![Kubernetes workload recovery](docs/portfolio/05-kubernetes-self-healing.png)](docs/portfolio/05-kubernetes-self-healing.png) | [![Argo CD rollback](docs/portfolio/07-argocd-gitops-rollback.png)](docs/portfolio/07-argocd-gitops-rollback.png) |

The single-node cluster and single-replica database do not provide production high availability. Manual replica scaling is not an HPA or a load test.

## Monitoring and alerting

The Go backend exports telemetry to the OpenTelemetry Collector. The collector generates span-derived metrics and forwards them to Prometheus. Grafana visualizes application performance and cluster metrics.

| Signal | Dashboard coverage |
|---|---|
| Rate | Backend requests per second |
| Errors | HTTP 5xx rate query |
| Duration | P95 response latency from histogram metrics |
| Workload health | Available replicas and pod restarts |
| Resource utilization | CPU and memory metrics |

[![Grafana application performance](docs/portfolio/06-grafana-application-performance.png)](docs/portfolio/06-grafana-application-performance.png)

### Controlled failure and recovery

A Prometheus rule detects when the backend deployment has fewer than one available replica for one minute. To verify the rule, the backend was deliberately scaled to zero via Git, then the change was reverted.

```mermaid
flowchart LR
    A[Healthy backend] --> B[Git change: replicas 0]
    B --> C[Argo CD sync]
    C --> D[Prometheus alert firing]
    D --> E[Git revert]
    E --> F[Workload restored]
    F --> G[Alert inactive]
```

| Alert firing | Alert recovered |
| :---: | :---: |
| [![Prometheus firing alert](docs/portfolio/08-prometheus-alert-firing.png)](docs/portfolio/08-prometheus-alert-firing.png) | [![Prometheus recovered alert](docs/portfolio/09-prometheus-alert-recovered.png)](docs/portfolio/09-prometheus-alert-recovered.png) |

This validates the availability alert lifecycle, not external notification delivery. Alertmanager, dedicated trace/log storage, full AI telemetry integration and production traffic testing are outside the demonstrated scope. The HTTP error-rate dashboard was configured; a deliberate HTTP 5xx test was not performed.

## Database backup and recovery

A PostgreSQL custom-format backup was created using `pg_dump` and restored into a separate recovery database on the same PostgreSQL instance using `pg_restore`. The original database was not overwritten.

| Table | Original count | Restored count |
|---|---:|---:|
| Users | 3 | 3 |
| Projects | 3 | 3 |
| Tasks | 11 | 11 |
| Sessions | 2 | 2 |
| Notifications | 4 | 4 |
| **Total** | **23** | **23** |

Task data was additionally checked using a matching checksum. The other tables were compared by record count, not full row-by-row integrity checks.

[![PostgreSQL recovery validation](docs/portfolio/05-postgresql-data-integrity.png)](docs/portfolio/05-postgresql-data-integrity.png)

### Backup automation

[`k8s/backup/local/postgres-backup.yaml`](k8s/backup/local/postgres-backup.yaml) defines a daily backup CronJob at 02:00 Asia/Kolkata with a dedicated PVC, restricted backup file permissions, archive listing validation, retention cleanup and overlapping-job prevention.

A manually triggered Job from the CronJob completed successfully. The actual scheduled execution, retention over time and restoration of an archive produced by the automated job have not been verified. Backups remain local; no off-site recovery, RPO or RTO guarantee is claimed.

## Infrastructure as code

A separate Terraform lab in [`terraform/backup-lab/`](terraform/backup-lab/) defines four AWS resources for secure backup storage:

| Resource | Configuration |
|---|---|
| S3 bucket | Dedicated backup bucket |
| Public access block | All four public access controls enabled |
| Versioning | Enabled |
| Server-side encryption | SSE-S3 (AES256) |

Terraform initialization, formatting, validation and planning succeeded. The apply attempt was denied by an explicit AWS Organizations Service Control Policy (SCP) when creating the S3 bucket. The local Terraform state subsequently listed no resources. Live S3 upload and cloud recovery were not tested.

[![Terraform S3 infrastructure plan](docs/portfolio/01-terraform-infrastructure-plan.png)](docs/portfolio/01-terraform-infrastructure-plan.png)

The inherited EKS, VPC, Secrets Manager and related cloud configurations remain available for reference. They were not provisioned in this implementation. Use an authorized AWS account, review the plan and understand costs before any future deployment.

## Troubleshooting and engineering decisions

| Problem | Investigation and resolution |
|---|---|
| Large application images | Separated compilation from runtime using multi-stage builds; measured the initial combined size reduction. |
| AI image vulnerability findings blocked CI | Distinguished fixable from unfixed HIGH findings; validated failure and timeout behavior, applied available patches and restricted local risk acceptance. |
| Image loading into kind failed | Used a Linux/amd64 image archive instead of loading a multi-platform image index. |
| Kubernetes replica drift | Compared live and desired state; verified Argo CD self-healing and Git-driven rollback. |
| Application availability failure | Scaled backend to zero via Git, verified Prometheus firing, reverted Git and observed recovery. |
| Database recovery uncertainty | Restored a custom-format dump into a separate database, compared five table counts and verified the task checksum. |
| AWS S3 creation denied | Identified the organization SCP from the API error; documented the restriction and verified empty Terraform state. |
| Header overlap at smaller browser widths | Applied targeted flex sizing and breakpoint changes in `Topbar.jsx` and `CommandBar.jsx`; reran lint, 45 tests, image scan and GitOps rollout. |
| Browser reported failed requests after frontend rollout | Confirmed healthy pods, successful rollout and backend health. Identified the disconnected local port-forward and restarted it instead of rebuilding or rolling back. |

## Automated and manual testing

| Test area | Framework / method | Result |
|---|---|---:|
| Frontend | Vitest / React Testing Library | 45/45 |
| Backend | Go tests | 11/11 |
| AI service | pytest | 10/10 |
| **CI total** | Jenkins build validation | **66/66** |
| Frontend regression after responsive fix | Vitest and ESLint | 45/45, lint passed |
| Core application smoke checks | Manual browser | 5/5 |
| Responsive header checks | Manual browser | 5/5 |

Frontend coverage includes authentication, role-dependent project controls, Kanban interactions, authorized task search, notifications and reusable UI components. The final manual checks covered login, dashboard, projects, Kanban/tasks and logout, plus responsive header behavior and controls. These are functional lab checks, not comprehensive security, performance or browser-compatibility certification.

## Project screenshots

The images throughout this README document the actual engineering experiments. The following index also provides direct access to the selected implementation evidence without repeating the full images.

| Area | Implementation evidence |
|---|---|
| Application | [Running DevBoard](docs/portfolio/04-kubernetes-application-running.png) |
| Container optimization | [Frontend](docs/portfolio/01-frontend-image-size-comparison.png) · [Backend](docs/portfolio/03-backend-image-optimization.png) |
| Continuous integration | [Successful Jenkins pipeline](docs/portfolio/02-successful-ci-pipeline.png) |
| DevSecOps | [Frontend scan](docs/portfolio/02-frontend-vulnerabilities-after.png) · [Risk approval](docs/portfolio/12-risk-based-pipeline-success.png) · [AI rescan](docs/portfolio/15-ai-service-security-rescan.png) |
| Kubernetes & GitOps | [Self-healing](docs/portfolio/05-kubernetes-self-healing.png) · [Rollback](docs/portfolio/07-argocd-gitops-rollback.png) |
| Observability | [Grafana](docs/portfolio/06-grafana-application-performance.png) · [Alert firing](docs/portfolio/08-prometheus-alert-firing.png) · [Alert recovery](docs/portfolio/09-prometheus-alert-recovered.png) |
| Database recovery | [Data integrity](docs/portfolio/05-postgresql-data-integrity.png) |
| Terraform | [S3 infrastructure plan](docs/portfolio/01-terraform-infrastructure-plan.png) |
| Final validation | [Platform health](docs/portfolio/01-final-platform-health.png) |

### Final platform validation

[![Final DevBoard platform health](docs/portfolio/01-final-platform-health.png)](docs/portfolio/01-final-platform-health.png)

*Recorded Kubernetes, GitOps, storage and backup configuration status. Click any screenshot to view it at full size.*

## Repository structure

```text
.
├── frontend/                    # React frontend and Nginx runtime
├── backend/                     # Go API and telemetry
├── ai-service/                  # Python AI microservice (local testing)
├── init/postgres/               # Database initialization material
├── docker-compose.yml           # Local application stack
├── Makefile                     # Local and inherited deployment helpers
├── Jenkinsfile                  # Jenkins CI workflow
├── scripts/                     # Security gate and operational scripts
├── k8s/
│   ├── local/                   # Local GitOps application manifests
│   └── backup/local/             # Backup CronJob and storage configuration
├── gitops/
│   ├── argocd/                  # Argo CD application definitions
│   └── observability/local/      # Alert rules and dashboard exports
├── terraform/
│   └── backup-lab/               # Secure S3 backup infrastructure design
├── helm/                        # Inherited Helm deployment option
├── docs/                        # Implementation documentation
│   └── portfolio/                # Selected implementation evidence
├── README.upstream.md            # Preserved prior README and upstream guidance
└── Deploy.md                     # Inherited EKS deployment reference
```

## Run and verify

### Local Docker environment

Prerequisites: Git, Docker with Compose, and optionally Make. Review the current Compose configuration and `.env.example` before starting. Create your own local credentials and use a fresh development database or preserve the credentials that match an existing volume. The adapted application requires authentication; provision authorized local test users according to the current application setup rather than relying on upstream unauthenticated examples.

```bash
git clone https://github.com/gongaakshay/devboard.git
cd devboard
# Create .env only if it does not already exist.
[ -f .env ] || cp .env.example .env
# Review image references, build arguments, ports and credentials first.
docker compose config --services
```

Review whether the Compose services reference prebuilt images or local build contexts. For source-based testing, build the required images and set their references accordingly. After configuration and user provisioning:

```bash
docker compose up -d
docker compose ps
```

Use the configured gateway host port. In the demonstrated Compose lab it was `8082`; do not run Compose and the Kubernetes port-forward on the same port. The optional AI profile is for controlled local testing only and requires a locally available Ollama model. Do not publish the AI service or treat the local setup as a hardened deployment.

See [containerization notes](docs/docker-implementation.md) for the demonstrated configuration and [upstream guidance](README.upstream.md) for reference commands that may require adaptation.

### Kubernetes operational checks

The following commands target the demonstrated environment, not a complete fresh-cluster bootstrap script. A fresh cluster requires image builds and loading, generated Secrets, persistent storage, user provisioning, a reachable local GitOps repository and installation of Argo CD and the observability components. Follow the linked implementation guides before applying manifests. Do not apply the inherited EKS manifests to the local cluster indiscriminately.

```bash
kubectl --context kind-devboard get nodes
kubectl --context kind-devboard -n devboard get pods,svc,pvc
kubectl --context kind-devboard -n argocd get applications
kubectl --context kind-devboard -n observability get pods
kubectl --context kind-devboard -n devboard get cronjobs,jobs
kubectl --context kind-devboard -n devboard rollout status deployment/devboard-frontend-deployment
```

Expose the frontend privately:

```bash
kubectl --context kind-devboard -n devboard \
  port-forward svc/devboard-frontend-service 8082:8080
```

In another terminal:

```bash
curl -fsS http://localhost:8082/api/health
```

Open `http://localhost:8082` in a browser and sign in using your provisioned local test account. A pod replacement can terminate an existing port-forward; restart it after the rollout if necessary.

### Administrative interfaces (local only)

Run each command in a separate terminal and keep administrative interfaces bound to localhost.

| Interface | Port-forward command | Local URL |
|---|---|---|
| Argo CD | `kubectl --context kind-devboard -n argocd port-forward svc/argocd-server 8081:443` | `https://localhost:8081` |
| Grafana | `kubectl --context kind-devboard -n observability port-forward svc/grafana-local 3000:80` | `http://localhost:3000` |
| Prometheus | `kubectl --context kind-devboard -n observability port-forward svc/prometheus-operated 9090:9090` | `http://localhost:9090` |

Use credentials generated for your own environment. Do not expose administrative interfaces, databases or backup archives to the public internet.

## Implementation documentation

| Area | Engineering guide |
|---|---|
| System design | [Architecture](docs/architecture.md) |
| Containers | [Docker implementation](docs/docker-implementation.md) |
| Security and CI | [DevSecOps implementation](docs/devsecops-implementation.md) |
| Kubernetes | [Kubernetes implementation](docs/kubernetes-implementation.md) |
| GitOps | [Argo CD implementation](docs/gitops-implementation.md) |
| Telemetry | [Observability implementation](docs/observability-implementation.md) |
| Data protection | [Backup and recovery](docs/backup-recovery-implementation.md) |
| Cloud design | [AWS / Terraform implementation](docs/aws-terraform-implementation.md) |
| Final results | [Final engineering validation](docs/final-validation.md) |
| Inherited deployment reference | [Previous README](README.upstream.md) · [EKS guide](Deploy.md) |

## Security, cost and scope

- The implemented environment is a local engineering lab, not a production deployment or a multi-node HA platform. Local HTTP session configuration must not be reused for public production access.
- Use ignored local environment files and generated Kubernetes Secrets. Keep passwords, tokens, private keys, backup archives and Terraform state out of Git. Basic repository credential-pattern checks were performed; this is not a comprehensive secret or application security audit.
- The AI image has 53 remaining HIGH findings and no CRITICAL findings in the final recorded scan. Local risk approval is not a production release decision.
- Scheduled backup execution, automated archive restoration, long-term retention, off-site recovery and external alert delivery remain unverified or unimplemented as described above.
- No EKS cluster was provisioned for this project. AWS S3 creation was blocked by an organization policy; the design remains available for an authorized future deployment. AWS resources incur applicable charges if provisioned.
- Review inherited GitHub Actions, Helm and Terraform configurations separately before activating them. They are not evidence of services deployed in this lab.

## Author & Project Information

**Akshay Gonga** — [GitHub](https://github.com/gongaakshay)

DevOps implementation, application customization, infrastructure engineering, security automation, observability and reliability validation.

DevBoard is a hands-on engineering project focused on designing secure, efficient and recoverable application delivery workflows using modern DevSecOps, GitOps and SRE practices.

This repository documents the implementation, engineering decisions, troubleshooting scenarios and validated results in a controlled learning environment.

---

**Engineered for reliability. Designed for continuous improvement.**
