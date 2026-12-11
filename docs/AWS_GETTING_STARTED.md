# AWS Getting Started Checklist (Day 1 — Zero to Safe Setup)

Follow this checklist once you're back online before deploying any resources. The goal is to set up a **professional, secure, cost-protected** AWS foundation from minute one.

---

## 1. Create Your Personal AWS Account
- Use a **personal email address** (not a work email).
- Enable **MFA (Multi-Factor Authentication)** on the **root user** immediately after signup (Authenticator app like Google Authenticator, Authy, or 1Password).
- Never create access keys for the root user—root is only for billing/account-level settings.

## 2. Set Up Cost Guardrails First (Takes 3 Minutes)
Before launching a single service:
1. Open **AWS Billing and Cost Management** → **Budgets** → **Create budget**.
2. Choose **Zero spend budget** (alerts you the moment you exceed $0.01) **OR** a **Monthly cost budget** of **$25** with email alerts at:
   - 20% ($5)
   - 60% ($15)
   - 100% ($25)
3. Enable **Free Tier usage alerts** under Billing Preferences.

## 3. Create a Non-Root Admin Identity (Best Practice)
Option A *(Recommended — modern AWS standard)*:
- Enable **IAM Identity Center (AWS SSO)** in your chosen home region (e.g., `us-east-1` or `us-east-2`).
- Create one personal user with `AdministratorAccess` permission set so you log in with temporary credentials (`aws sso login`) instead of permanent keys.

Option B *(Simpler alternative)*:
- Create an **IAM User** (`zach-admin`) with MFA enabled and `AdministratorAccess` for local CLI setup.

## 4. Install Local Tools
- **AWS CLI v2:** https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html
- Verify in terminal:
  ```powershell
  aws --version
  aws sts get-caller-identity
  ```

## 5. Pick Your Primary AWS Region
- Recommended: **`us-east-1`** (N. Virginia).
  - CloudFront SSL certificates (ACM) must be created in `us-east-1`, so deploying your main stack in `us-east-1` keeps Phase 1 super clean and simple.

## 6. Domain & Cloudflare DNS Plan
- Keep DNS hosted on **Cloudflare** (free, fast, and avoids Route 53 hosted zone fees).
- **`bowspirittech.com` (Primary):**
  - Add the AWS ACM validation CNAME record when CDK creates the certificate.
  - Point `@` (root, via Cloudflare CNAME flattening) and `www` to the CloudFront domain using **DNS Only (grey cloud)** so CloudFront handles TLS and caching cleanly without double-CDN conflicts.
- **`bowspiritconsulting.com` (Redirect):**
  - Add a free Cloudflare **Redirect Rule** to 301-redirect all traffic to `https://bowspirittech.com`.

## 7. Next Step (When Ready for Phase 1)
Once steps 1–5 are done, we will:
1. Scaffold `apps/web` (React + Vite + TypeScript) and build your Bio page locally.
2. Scaffold `infra/` with AWS CDK (`cdk bootstrap`) and deploy S3 + CloudFront + ACM.
3. Wire up Cloudflare DNS and GitHub Actions (AWS OIDC) for automatic deploys on push.
