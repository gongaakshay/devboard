# DevBoard — Observability Implementation

## Objective

Implement lightweight infrastructure and application monitoring,
alert detection, and GitOps-based recovery in a local Kubernetes
environment without additional AWS costs.

## Architecture

DevBoard Backend
  -> OpenTelemetry Collector (OTLP gRPC)
  -> Span Metrics Connector
  -> Prometheus (Remote Write)
  -> Grafana

Kubernetes metrics
  -> kube-state-metrics and Node Exporter
  -> Prometheus
  -> Grafana and Alerting Rules

## Implementation

- Deployed Prometheus, Grafana and OpenTelemetry through Argo CD.
- Configured persistent storage for Prometheus and Grafana.
- Configured resource limits for the local environment.
- Connected backend telemetry using GitOps environment variables.
- Used OpenTelemetry Collector v0.158.0.
- Converted application traces into RED metrics.
- Created two custom Grafana dashboards.
- Implemented a critical backend availability alert.

## Kubernetes Monitoring Dashboard

- Backend replicas
- Frontend replicas
- Running pods
- CPU utilization
- Memory utilization
- Pod restarts

## Application Performance Dashboard

- Request rate
- HTTP 5xx errors per second
- P95 request latency

## Observed Test Results

- Prometheus returned 40 span metric series.
- Request rate: approximately 0.309 requests/second.
- HTTP 5xx error query returned zero.
- P95 backend latency: approximately 1.9 milliseconds.

These are local test observations, including health-check
traffic, and are not production performance benchmarks.

The error query uses a zero fallback and cannot independently
verify telemetry availability.

## Challenges and Solutions

### Telemetry connectivity

Configured the backend OTLP endpoint through GitOps instead
of modifying application source code or rebuilding images.

### Alert rule discovery

Initially, Prometheus displayed "No rules found".
Verified the PrometheusRule resource and rule selector.
The rule subsequently loaded successfully.
The exact initial cause was not confirmed.

### Local resource constraints

Used a lightweight observability stack with resource limits
instead of deploying additional logging and tracing systems.

## Controlled Failure and Recovery Testing

Alert: DevBoardBackendUnavailable
Severity: Critical
Condition: Available backend replicas below one
Duration: One minute

Test workflow:

1. Verified the initial Inactive alert state.
2. Changed backend replicas from one to zero through Git.
3. Argo CD synchronized the configuration.
4. Prometheus detected the outage and displayed Firing.
5. Reverted the outage commit.
6. Argo CD restored the backend to one available replica.
7. Verified alert recovery and healthy workloads.

GitOps commits:

- 83e3746: Backend telemetry integration
- 95db8ed: Controlled backend outage
- c31cb1a: GitOps recovery

## Final Verification

- All four Argo CD applications Healthy and Synced.
- All DevBoard and observability pods Ready.
- Both Grafana dashboard exports passed JSON validation.
- Nine implementation screenshots captured.
- Available memory: 889 MiB at final verification.

## Reproducibility

Argo CD application manifests:
- gitops/argocd/prometheus-local.yaml
- gitops/argocd/grafana-local.yaml
- gitops/argocd/otel-collector-local.yaml

Alerting rule:
- gitops/observability/local/alert-rules.yaml

Dashboard exports:
- gitops/observability/local/dashboards/

Screenshots:
- docs/screenshots/07-observability/

## Scope and Limitations

- Local Kubernetes environment only.
- Alert rule applied separately using kubectl.
- Prometheus alert detection without external notifications.
- No dedicated distributed trace or centralized log storage.
- Dashboard JSON validated; fresh import not yet tested.
- No frontend source changes during this phase.

## Outcome

Successfully demonstrated infrastructure monitoring,
application telemetry, automated failure detection and
GitOps-based service recovery.
