# DevBoard - Implementation Architecture

## CI/CD and GitOps

```mermaid
flowchart LR
    A[GitHub] --> B[Jenkins CI]
    B --> C[Automated Tests]
    C --> D[Docker Builds]
    D --> E[Trivy Security Gate]
    E --> F[Local Docker Images]
    F -->|Manual Loading| G[kind Kubernetes]
    H[Local GitOps Repository] --> I[Argo CD]
    I -->|Reconciliation| G
```

## Application Runtime

```mermaid
flowchart TD
    U[User Browser] --> F[React Frontend]
    F --> B[Go Backend]
    B --> P[PostgreSQL]
    P --> V[(Data PVC)]

    B --> O[OpenTelemetry Collector]
    O --> M[Prometheus]
    M --> G[Grafana]
    M --> A[Availability Alert]

    P --> C[Backup CronJob]
    C --> S[(Backup PVC)]

    P --> D[Manual Database Backup]
    D --> R[Recovery Database]

    T[Terraform] -.-> AWS[AWS S3 - Blocked by SCP]
```

## Implementation Notes

- Local Kubernetes deployment using kind.
- Jenkins automates tests, builds and security checks.
- Image loading and GitOps updates involve manual steps.
- Argo CD handles reconciliation and rollback.
- Prometheus and Grafana provide observability.
- Scheduled PostgreSQL backups use a local PVC.
- Manual database recovery was independently validated.
- AI service was tested locally, not on Kubernetes.
- AWS S3 was planned but not provisioned.
