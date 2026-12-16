# DevBoard — AWS and Terraform Implementation

## Objective

Extend the local PostgreSQL backup implementation with
secure, cost-effective AWS S3 backup storage.

## Architecture Decision

- Preserve the original EKS Terraform configuration.
- Avoid repeating the EasyShop EKS implementation.
- Use a separate Terraform configuration for S3 storage.
- Avoid EC2, NAT Gateway and load balancer costs.

## Terraform Configuration

- Terraform version: 1.17.3
- AWS provider version: 6.75.0
- AWS region: ap-south-1

Planned resources:

- S3 backup bucket
- Public access block
- Bucket versioning
- AES-256 server-side encryption

## Validation Results

- AWS authentication: Successful
- Terraform initialization: Successful
- Terraform validation: Successful
- Terraform plan: 4 to add, 0 to change, 0 to destroy

## Deployment Challenge

AWS rejected the S3 CreateBucket operation with
HTTP 403 AccessDenied due to an explicit deny in
an AWS Organizations Service Control Policy.

## Root Cause

Organization-level permission restrictions prevented
the authenticated IAM user from creating an S3 bucket.

Successful authentication does not guarantee authorization.

## Resolution and Cost Control

- Respected organization security restrictions.
- Did not attempt to bypass the policy.
- Verified that Terraform state contained no managed resources.
- No database backups uploaded to AWS.
- Cloud deployment requires administrator authorization.

## Implementation Files

terraform/backup-lab/main.tf
terraform/backup-lab/.terraform.lock.hcl

## Screenshots

docs/screenshots/09-aws-terraform/

## Outcome

Successfully designed and validated secure S3 infrastructure
using Terraform. Live deployment and cloud recovery testing
remain blocked by organization-level access restrictions.
