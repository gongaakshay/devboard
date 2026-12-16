# DevBoard

### A Reliability-Focused DevSecOps & GitOps Platform

Containerization | CI/CD | Security | GitOps | Observability | Recovery

## Overview

DevBoard is a Kanban-based task management application
with an integrated AI assistant.

This implementation focuses on building a reliable,
secure and cost-conscious application delivery platform
using practical DevOps engineering principles.

The project demonstrates the application lifecycle from
source code validation and containerization to Kubernetes
deployment, monitoring, failure detection and recovery.

## Architecture

[View implementation architecture](docs/architecture.md)

## Engineering Objectives

- Optimize container images and resource consumption.
- Automate application testing and image builds.
- Implement vulnerability scanning and security gates.
- Deploy workloads using Kubernetes.
- Automate reconciliation and rollback using GitOps.
- Monitor application performance and availability.
- Implement database backup and recovery.
- Design secure AWS backup infrastructure using Terraform.

## Technology Stack

| Category | Technologies |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS |
| Backend | Go, Gin |
| Database | PostgreSQL |
| AI | Python, Flask, Ollama |
| Containerization | Docker, Docker Compose |
| Continuous Integration | Jenkins |
| Security | Trivy |
| Orchestration | Kubernetes, kind |
| GitOps | Argo CD |
| Observability | OpenTelemetry, Prometheus, Grafana |
| Infrastructure as Code | Terraform |
| Cloud Infrastructure Design | AWS S3 |
| Version Control | Git, GitHub |

## Implementation Highlights

- Multi-stage Docker builds and image optimization.
- Jenkins pipeline covering frontend, backend and AI services.
- Risk-based vulnerability scanning and security gates.
- Resource-conscious local Kubernetes deployment.
- Persistent PostgreSQL storage.
- Git-driven deployment, self-healing and rollback.
- Application request rate, latency and error metrics.
- Availability alerting and controlled failure simulation.
- PostgreSQL backup and validated database recovery.
- Scheduled backups using Kubernetes CronJobs.
- Secure S3 infrastructure design using Terraform.

## Engineering Results

| Validation | Result |
| --- | --- |
| Automated application tests | 66 tests |
| Initial container image optimization | Over 84% combined size reduction |
| Frontend and backend image scans | Zero HIGH and CRITICAL findings in validated scans |
| Kubernetes workload recovery | Verified |
| GitOps drift correction | Verified |
| GitOps rollback | Verified |
| Backend availability alert | Verified |
| PostgreSQL recovery | 23 records matched across five tables |
| Scheduled backup configuration | Manual CronJob execution verified |
| Terraform infrastructure plan | 4 AWS resources planned |

## Implementation Scope and Limitations

The core application was deployed and validated on a
local Kubernetes cluster.

The AI service was tested locally but was not deployed
to Kubernetes.

Unfixed AI image vulnerabilities required manual risk
approval for local testing only.

AWS S3 deployment was blocked by an organization-level
Service Control Policy. Terraform validation and planning
were successful, but live cloud storage and recovery
testing were not completed.

The original EKS infrastructure remains available in
the repository and was not provisioned as part of
this implementation.

## Implementation Documentation

| Area | Documentation |
| --- | --- |
| Docker | [Containerization](docs/docker-implementation.md) |
| Security | [DevSecOps](docs/devsecops-implementation.md) |
| Kubernetes | [Deployment](docs/kubernetes-implementation.md) |
| GitOps | [Argo CD](docs/gitops-implementation.md) |
| Monitoring | [Observability](docs/observability-implementation.md) |
| Recovery | [Backup and Recovery](docs/backup-recovery-implementation.md) |
| AWS | [Terraform Infrastructure](docs/aws-terraform-implementation.md) |

## Credits

Original DevBoard application and learning project by
[Shubham Londhe](https://github.com/LondheShubham153/devboard).

DevOps implementation, reliability testing,
infrastructure adaptations and documentation by
Akshay Gonga.

The previous README and original deployment guidance
are preserved in [README.upstream.md](README.upstream.md).

## Final Engineering Validation

- Application smoke tests: 5/5 passed.
- Responsive layout checks: 5/5 passed.
- Frontend regression tests: 45/45 passed.
- Updated frontend image: zero HIGH or CRITICAL findings.
- Remaining AI image findings: 53 HIGH, 0 CRITICAL.

[View detailed validation report](docs/final-validation.md)
