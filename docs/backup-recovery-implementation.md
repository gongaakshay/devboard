# DevBoard — Backup and Disaster Recovery

## Objective

Implement PostgreSQL backup, logical database recovery,
data integrity verification and scheduled backup automation
in a local Kubernetes environment.

## Manual Backup

- PostgreSQL version: 16.16
- Backup utility: pg_dump
- Format: Custom archive with gzip compression
- Backup size: Approximately 20 KB
- Archive entries: 56
- File permissions: 600
- SHA-256 checksum: Verified

## Database Recovery

Restored the backup into a separate database named
devboard_recovery without modifying the original database.

## Data Integrity Results

| Table | Original | Recovered |
|---|---:|---:|
| Users | 3 | 3 |
| Projects | 3 | 3 |
| Tasks | 11 | 11 |
| Sessions | 2 | 2 |
| Notifications | 4 | 4 |
| Total | 23 | 23 |

Task data fingerprints matched successfully.

## Automated Backup

- Kubernetes CronJob: postgres-backup
- Schedule: Daily at 2 AM IST
- Storage: Separate 1 GiB backup PVC
- Retention configured: 7 days
- Credentials: Existing Kubernetes Secret
- Concurrent scheduled jobs: Forbidden
- Incomplete backups: Temporary files

## Automated Backup Test

- Job: postgres-backup-test
- Status: Complete
- Duration: 10 seconds
- Backup size: 19.5 KB
- Backup PVC: Bound
- Original database PVC: Bound

## Security

- No hardcoded database credentials.
- Backup files restricted to owner access.
- Manual backup archives stored outside the Git repository.
- Backup container runs as a non-root user.

## Implementation Files

- k8s/backup/local/postgres-backup.yaml

## Screenshots

docs/screenshots/08-backup-recovery/

## Limitations

- Recovery tested within the same PostgreSQL instance.
- No destructive test against the original database.
- Scheduled execution and retention cleanup not yet tested.
- Restore tested using the manual backup archive.
- Local PVC storage is not an off-site disaster recovery solution.
- Backup CronJob is deployed directly using kubectl.

## Outcome

Successfully demonstrated PostgreSQL backup, logical recovery,
data integrity verification and automated backup execution
without additional AWS costs.
