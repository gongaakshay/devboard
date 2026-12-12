# DevBoard - Kubernetes Implementation

## Objective

Deploy the existing DevBoard application on a local Kubernetes
cluster without additional AWS costs or application source changes.

## Environment

- Kubernetes: Kind, single-node cluster
- Cluster: devboard
- Namespace: devboard
- Container runtime: containerd
- Host environment: Ubuntu on WSL2
- Storage class: standard

## Architecture

Browser -> Nginx Frontend -> Backend Service -> Go Backend -> PostgreSQL

## Implementation

- Deployed PostgreSQL using a StatefulSet and a 1 GiB PVC.
- Managed database credentials using Kubernetes Secrets.
- Used ConfigMaps for database initialization and Nginx configuration.
- Deployed locally built and scanned frontend and backend images.
- Configured ClusterIP Services for internal communication.
- Used readiness and liveness probes.
- Accessed the application through local port forwarding.
- Mounted existing profile pictures using a read-only volume.
- Preserved the original application source code.

## Challenges and Solutions

### 1. Container image loading failure

Kind failed to import the PostgreSQL multi-platform image.
Exporting and loading a platform-specific image archive resolved
the issue.

### 2. Authentication failure

Login requests returned HTTP 403 despite healthy pods.

Configured Nginx to preserve the original Host headers and set
SESSION_COOKIE_SECURE=false for local HTTP access only.

Production deployments must use HTTPS and secure cookies.

### 3. Missing profile pictures

Locally stored avatars were not included in the CI-built image.
A read-only hostPath volume restored access to the existing photos
without modifying frontend code.

### 4. WSL failure

WSL failed with E_UNEXPECTED.
Restarting WSL restored the existing Kubernetes cluster.

Nginx initially failed to resolve the backend hostname during
startup but subsequently recovered.

All three database user accounts remained intact.

## Reliability Testing

| Test | Result |
|---|---|
| Application dashboard | Passed |
| Admin login | Passed |
| Invalid credentials rejection | HTTP 401 |
| Cross-origin request rejection | HTTP 403 |
| Data persistence after WSL restart | Passed |
| Backend pod replacement | Passed |
| Horizontal scaling from 1 to 2 | Passed |
| Service endpoint registration | Passed |
| Scale down from 2 to 1 | Passed |
| Backend health endpoint | OK |

## Security Assessment

- Frontend: 0 HIGH and 0 CRITICAL in previous scan.
- Backend: 0 HIGH and 0 CRITICAL in previous scan.
- Ollama: 0 HIGH and 0 CRITICAL in latest scan.
- AI service: 51 HIGH and 0 CRITICAL in latest scan.

AI deployment was deferred due to unresolved vulnerabilities
and limited available system memory.

## Limitations

- Single-node cluster, not production high availability.
- Manual scaling, not HPA-based autoscaling.
- Service endpoints verified, but traffic distribution not measured.
- Local hostPath storage requires manual preparation.
- Secrets, initialization ConfigMap and local images require setup.
- Full role-based authorization testing remains pending.
- OpenTelemetry collector integration remains pending.
- AI deployment and production security approval remain pending.

## Screenshots

Screenshots are maintained locally under:

docs/screenshots/05-kubernetes/

1. Local Kubernetes cluster
2. PostgreSQL persistent storage
3. Application deployments
4. Running application dashboard
5. Kubernetes self-healing
6. Horizontal scaling and service endpoints

## Final Result

The core DevBoard application was successfully deployed and
validated on a local Kubernetes cluster with persistent storage,
authentication, self-healing and horizontal scaling.

No additional AWS infrastructure costs were incurred.
