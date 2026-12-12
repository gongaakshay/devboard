# DevBoard — GitOps Implementation

## Objective

Implement declarative application delivery using Argo CD
and validate automated synchronization, configuration
drift correction and Git-based rollback.

## Architecture

Local Git Working Repository
           |
       Git Push
           |
    Local Git Server
           |
        Argo CD
           |
    Kind Kubernetes Cluster
           |
    Frontend and Backend

## Technologies

- Argo CD v3.6.6
- Git
- Kubernetes (Kind)
- Docker
- WSL Ubuntu

## Managed Resources

- Backend Deployment
- Frontend Deployment
- Backend Service
- Frontend Service
- Nginx ConfigMap

PostgreSQL, persistent storage and secrets are managed
separately from this Argo CD application.

## Synchronization Policy

- Automated Sync: Enabled
- Self-Heal: Enabled
- Automatic Pruning: Disabled

The Application manifest is maintained at:

gitops/argocd/devboard-local.yaml

## Implementation and Testing

### 1. Initial Synchronization

Successfully synchronized all five existing Kubernetes
resources without changing application source code.

Initial Git revision: 7611809

### 2. Configuration Drift Detection

Manually scaled the backend from one to two replicas.

Argo CD detected the configuration drift and automatically
restored the desired state of one replica.

Result: PASSED

### 3. Git-Driven Deployment

Updated the desired backend replica count from one to two
in the local Git repository.

Commit: 57fafaf

Argo CD synchronized the new configuration automatically.

Result: Two backend replicas ready and available.

### 4. Git-Based Rollback

Reverted the scaling commit using git revert.

Revert commit: 7b75e9e

Argo CD automatically restored the backend to one replica.

Result: PASSED

## Final Validation

- Argo CD application: Healthy and Synced
- Backend: 1/1 Running
- Frontend: 1/1 Running
- PostgreSQL: 1/1 Running
- Backend API health: OK

## Challenges and Solutions

### Existing Kubernetes Resource Adoption

Existing resources initially appeared OutOfSync because
Argo CD tracking annotations were missing.

Reviewed configuration differences before performing
the initial manual synchronization.

### Configuration Drift

Manual Kubernetes changes were corrected automatically
using Argo CD self-healing.

### Configuration Rollback

Used Git revert instead of manually modifying Kubernetes,
preserving Git as the desired-state source of truth.

## Limitations

- Local single-node Kubernetes environment.
- Local Git server without authentication or encryption.
- Git server connectivity depends on the Docker network.
- Container images are loaded locally.
- GitOps repository is separate from the main repository.
- Scaling validation does not establish production HA.
- AI workloads are currently deferred.
- No production deployment or public release performed.

## Screenshots

Implementation evidence is maintained locally under:

docs/screenshots/06-gitops/

## Outcome

Successfully demonstrated declarative application
delivery, automated synchronization, configuration
drift correction and Git-based rollback using Argo CD.
