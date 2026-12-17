# DevBoard

**DevSecOps and GitOps on Kubernetes** · Automated testing, release controls and failure recovery

<p>
  <a href="https://devboard-two-delta.vercel.app"><img src="https://img.shields.io/badge/Launch%20live%20demo-5845CC?style=for-the-badge&amp;logo=vercel&amp;logoColor=white" height="34" alt="Launch live demo"></a>
  <a href="#live-demo"><img src="https://img.shields.io/badge/Demo%20credentials-25344D?style=for-the-badge" height="34" alt="Demo credentials"></a>
</p>

[Architecture](#architecture) · [Security gates](#devsecops-and-security-gates) · [Recovery drill](#controlled-failure-and-recovery) · [Docker Hub](#published-container-images) · [Evidence](#project-screenshots) · [Run locally](#run-and-verify)

I built a delivery pipeline around DevBoard, a React and Go task tracker backed by PostgreSQL. Jenkins tests each service and evaluates Trivy reports. Argo CD reconciles Kubernetes manifests from a separate Git repository.

**A deployment can be synced and still be unavailable.** I tested this by setting the backend replica count to zero in Git. Argo CD applied the change and Prometheus fired an alert. When I reverted the commit, the backend recovered and the alert cleared.

| CI tests passed | Initial image reduction | Argo CD applications | PostgreSQL restore |
| :---: | :---: | :---: | :---: |
| **[66 / 66](#automated-and-manual-testing)** | **[84.3%](#container-optimization)** | **[4 / 4 healthy](#kubernetes-and-gitops)** | **[23 records](#database-backup-and-recovery)** |

*Recorded in the local engineering lab. The [public demo](#live-demo) runs separately on Vercel, Render and Neon.*

## Architecture

### Build and deploy

```mermaid
flowchart TD
    SRC[GitHub source] --> CI[Jenkins: lint and test]
    CI --> BUILD[Docker builds]
    BUILD --> GATE{Trivy security gate}
    GATE -->|Block| STOP[Stop pipeline]
    GATE -->|Unfixed HIGH only| REVIEW[Manual risk review]
    REVIEW -->|Reject or timeout| STOP
    REVIEW -->|Local approval| IMG[Eligible local images]
    GATE -->|Pass| IMG
    IMG -->|Manually load core images| NODE[kind node]
    GIT[Local GitOps repository] --> ARGO[Argo CD]
    ARGO -->|Reconcile manifests| NODE
    classDef gate fill:#4338ca,color:#fff,stroke:#818cf8
    classDef stop fill:#881337,color:#fff,stroke:#fb7185
    classDef run fill:#115e59,color:#fff,stroke:#2dd4bf
    class GATE gate
    class STOP stop
    class NODE run
```

**The release handoff is manual.** Jenkins runs on Ubuntu under WSL and builds commit-tagged images. I load the approved frontend and backend images into kind, then commit the image references under `k8s/local/` in the GitOps repository. Argo CD takes over from that commit. I publish images to Docker Hub separately.

### Runtime and observability

```mermaid
flowchart TD
    Browser -->|Local port-forward| FE[React and Nginx]
    FE -->|API proxy| BE[Go API]
    BE --> DB[(PostgreSQL)]
    DB --> DATA[(Data PVC)]
    JOB[Backup CronJob] -->|pg_dump| DB
    JOB --> STORE[(Backup PVC)]
    BE -->|OTLP spans| OTEL[OpenTelemetry Collector]
    OTEL -->|Span metrics| PROM[Prometheus]
    KSM[kube-state-metrics] -->|Available replicas| PROM
    PROM --> RULE[Availability alert]
    GRAF[Grafana] -->|PromQL| PROM
```

The core application runs on a single-node kind cluster. Nginx proxies `/api/` to the internal Go service. PostgreSQL uses its own volume, and the backup job writes to a second local volume. Both volumes depend on the local environment.

[Architecture notes](docs/architecture.md) · [Application manifests](k8s/local/) · [Backup configuration](k8s/backup/local/postgres-backup.yaml)

## Verified project outcomes

| Experiment | Observed result | Evidence |
| --- | --- | --- |
| Delete a backend pod | Kubernetes created a replacement pod. | [Pod recovery](docs/portfolio/05-kubernetes-self-healing.png) |
| Change replicas outside Git | Argo CD restored the declared count. A Git revert also restored an earlier configuration. | [Rollback](docs/portfolio/07-argocd-gitops-rollback.png) |
| Scale the backend to zero in Git | The availability alert fired and returned to inactive after recovery. | [Firing](docs/portfolio/08-prometheus-alert-firing.png) · [Recovered](docs/portfolio/09-prometheus-alert-recovered.png) |
| Restore a PostgreSQL archive | Counts matched across five tables. Task checksums matched. | [Data comparison](docs/portfolio/05-postgresql-data-integrity.png) |
| Rebuild the backend after a dependency alert | Trivy reported two HIGH findings in the earlier build and zero in the published backend image. | [Security report](docs/devsecops-implementation.md) |

The [local validation report](docs/final-validation.md) records the 16 December 2026 lab checks. The [published image results](#published-container-images) reflect scans on 17 December 2026.

## Live demo

**[Open DevBoard](https://devboard-two-delta.vercel.app)** · [API health](https://devboard-backend-zqt2.onrender.com/health) · [Demo screenshots](docs/screenshots/11-public-demo)

**Try both sides of a task assignment.** Sign in as `mahesh`, create a sample task and assign it to `ajay`. Open the demo in a private window as `ajay` to check notifications and move the task across the Kanban board.

| Role | Username | Shared demo password |
| --- | --- | --- |
| Manager | `mahesh` | `qwertyuiopqwe` |
| Employee | `akshay` or `ajay` | `qwertyuiopqwe` |

> [!NOTE]
> Everyone shares this workspace. Use sample data only and expect other visitors to see or change it. The first request after inactivity may take a moment. The AI assistant is disabled in the public demo.

<details>
<summary>Preview the manager dashboard and employee views</summary>

[![Open the live DevBoard demo from the manager dashboard preview](docs/screenshots/11-public-demo/01-public-demo-manager-dashboard.png)](https://devboard-two-delta.vercel.app)

<p align="center">
  <a href="docs/screenshots/11-public-demo/02-public-demo-employee-notifications.png">Employee notifications</a> ·
  <a href="docs/screenshots/11-public-demo/03-public-demo-role-based-access.png">Employee board</a>
</p>

</details>

### Public deployment

```mermaid
flowchart LR
    B[Browser] --> V[React on Vercel]
    V -->|API rewrite| R[Go API on Render]
    R --> N[(Neon PostgreSQL)]
```

Vercel serves the frontend from the `frontend/` directory. The [Vercel configuration](frontend/vercel.json) forwards `/api/health` to the backend's `/health` endpoint. The public demo uses its own database. The GitOps, alerting and recovery experiments ran locally.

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

Jenkins owns steps 1–5. The operator and Argo CD handle the rollout.

1. Check out the source and derive a short Git commit tag.
2. Validate the frontend with ESLint and Vitest, the backend with Go checks/tests, and the AI service with Python tests.
3. Build Docker images for the application components.
4. Scan candidate images with Trivy and evaluate the security policy.
5. Archive security reports and require explicit review where the policy permits local risk acceptance.
6. Manually load approved core application images into kind and commit the desired configuration in the local GitOps repository.
7. Argo CD synchronizes the desired state and Kubernetes performs the rollout.

[Jenkinsfile](Jenkinsfile) · [Security gate](scripts/security-gate.py) · [Pipeline screenshots](docs/screenshots/03-jenkins)

[![Successful Jenkins pipeline](docs/portfolio/02-successful-ci-pipeline.png)](docs/portfolio/02-successful-ci-pipeline.png)

## DevSecOps and security gates

The custom gate in [`scripts/security-gate.py`](scripts/security-gate.py) distinguishes fixable security findings from findings that require risk review.

| Scan condition | Pipeline decision |
|---|---|
| Any CRITICAL finding | Block |
| HIGH finding with a fix available | Block |
| HIGH findings without available fixes | Explicit manual risk review for local testing only |
| No blocking findings and no review required | Proceed |
| Invalid scan report | Fail the gate |

Failed scans, approval timeouts and a controlled local approval were exercised. Security reports remain available for review in Jenkins artifacts from the demonstrated runs.

| Frontend runtime scan | Risk-based pipeline validation |
| :---: | :---: |
| [![Frontend scan](docs/portfolio/02-frontend-vulnerabilities-after.png)](docs/portfolio/02-frontend-vulnerabilities-after.png) | [![Risk-based pipeline](docs/portfolio/12-risk-based-pipeline-success.png)](docs/portfolio/12-risk-based-pipeline-success.png) |

### AI image remediation

A fresh AI image rebuild applied available OS patches. The comparable final rescan reduced HIGH findings from 55 to 53, with zero CRITICAL findings. The patched image started successfully as a non-root process and passed its standalone HTTP health check with telemetry disabled for that test.

[![AI image security reassessment](docs/portfolio/15-ai-service-security-rescan.png)](docs/portfolio/15-ai-service-security-rescan.png)

The remaining HIGH findings were not suppressed or treated as resolved. **The AI service is not approved for production release and was not deployed to Kubernetes.** Full inference and telemetry were not validated on the final patched image. Trivy results reflect the scanner's coverage and database at the time of the scan; they are not a guarantee of absence of vulnerabilities.

## Published container images

| Service | Docker Hub | Release |
| --- | --- | --- |
| Frontend | [devboard-frontend](https://hub.docker.com/r/gongaakshay71/devboard-frontend) | `responsive-v1` |
| Backend | [devboard-backend](https://hub.docker.com/r/gongaakshay71/devboard-backend) | `security-v2` |

I published both images manually. The Render backend uses `security-v2`. The frontend image packages React with Nginx for container deployments. Vercel builds the public frontend from source.

```bash
docker pull gongaakshay71/devboard-frontend:responsive-v1
docker pull gongaakshay71/devboard-backend:security-v2
```

On 17 December 2026, Trivy reported two HIGH findings in `golang.org/x/net` in the earlier backend image. I upgraded the dependency from `v0.62.0` to `v0.64.0`, reran the backend tests and rebuilt the image. The scans of both published runtime images reported **0 HIGH and 0 CRITICAL findings** that day.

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

The validated frontend rollout used `devboard-local/frontend:responsive-v1` at commit `f0af717` in the local GitOps repository.

## Monitoring and alerting

The OpenTelemetry Collector turns backend spans into request metrics. Grafana queries Prometheus for request rate, error rate and latency alongside Kubernetes health signals.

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

[Browse all implementation screenshots](docs/screenshots) or open a specific result below.

| Area | Implementation evidence |
|---|---|
| Public demo | [Manager dashboard](docs/screenshots/11-public-demo/01-public-demo-manager-dashboard.png) · [Notifications](docs/screenshots/11-public-demo/02-public-demo-employee-notifications.png) · [Employee board](docs/screenshots/11-public-demo/03-public-demo-role-based-access.png) |
| Local Kubernetes | [Running DevBoard](docs/portfolio/04-kubernetes-application-running.png) |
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

*Recorded Kubernetes, GitOps, storage and backup configuration status. Select the image above to view it at full size.*

## Run and verify

### Local Docker environment

Prerequisites: Git, Docker with Compose, and optionally Make. Review the current Compose configuration and `.env.example` before starting. Create your own local credentials and use a fresh development database or preserve the credentials that match an existing volume. The adapted application requires a local account. Use the project’s customized backend build for the provisioning step below.

```bash
git clone https://github.com/gongaakshay/devboard.git
cd devboard
# Create .env only if it does not already exist.
[ -f .env ] || cp .env.example .env
# Review image references, build arguments, ports and credentials first.
docker compose config --services
```

Review whether the Compose services reference prebuilt images or local build contexts. For source-based testing, build the required images and set their references accordingly. Once the configuration is ready, start the services and check their status.

```bash
docker compose up -d
docker compose ps
```

Once PostgreSQL is initialized, provision local accounts with the adapted backend image. Run this only on a fresh local database because it can reset existing account passwords.

```bash
docker compose run --rm --entrypoint /app/devboard-backend backend provision-users
```

Use the configured gateway host port. In the demonstrated Compose lab it was `8082`; do not run Compose and the Kubernetes port-forward on the same port. The optional AI profile is for controlled local testing only and requires a locally available Ollama model. Do not publish the AI service or treat the local setup as a hardened deployment.

See [containerization notes](docs/docker-implementation.md) for the demonstrated configuration and [upstream guidance](README.upstream.md) for reference commands that may require adaptation.

### Kubernetes operational checks

These commands assume an existing kind environment. A fresh cluster requires image builds and loading, generated Secrets, persistent storage, user provisioning, a reachable local GitOps repository and installation of Argo CD and the observability components. Follow the linked implementation guides before applying manifests. Do not apply the inherited EKS manifests to the local cluster indiscriminately.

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

<details>
<summary>Technology stack</summary>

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

</details>

<details>
<summary>Repository structure</summary>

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
│   ├── portfolio/               # Selected implementation evidence
│   └── screenshots/             # Phase-by-phase gallery and public demo
├── README.upstream.md            # Preserved prior README and upstream guidance
└── Deploy.md                     # Inherited EKS deployment reference
```

</details>

## Security and scope

- **Local lab.** All four PVCs were bound at validation. Single-node Kubernetes and a single PostgreSQL replica leave a shared point of failure.
- **Public demo.** Use the shared accounts only for sample data. Keep database credentials, private keys, infrastructure tokens, backup archives and Terraform state out of Git.
- **AI service.** The patched image retained 53 HIGH findings. It remains restricted to local testing.
- **Cloud infrastructure.** AWS blocked S3 creation. EKS, Helm and GitHub Actions configurations from the original project remain available for reference. Review permissions and costs before using them.

## Project information

[**Akshay Gonga**](https://github.com/gongaakshay) · DevOps implementation, application customization, security automation, observability and recovery testing.

This work builds on the [DevBoard learning project by Shubham Londhe](https://github.com/LondheShubham153/devboard). The [original deployment guide](README.upstream.md) is preserved for reference.

[Open the live demo](https://devboard-two-delta.vercel.app) · [Browse all screenshots](docs/screenshots) · [Back to top](#devboard)
